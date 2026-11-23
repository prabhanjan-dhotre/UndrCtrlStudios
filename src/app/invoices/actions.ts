"use server";
// M4 Billing documents (PRD §13, BL-01..BL-12). Numbering and founder-only approval live in the
// SECURITY DEFINER RPCs (issue_document, insert_invoice_draft) from
// supabase/migrations/20261120000001_invoices.sql — those are the atomicity/authorization
// boundary, same architectural pattern as every booking RPC. Everything here either prepares
// the inputs to those RPCs (reusing the golden-tested pricing/invoice lib, never re-deriving
// tax math inline) or does a plain RLS-gated read/update that doesn't need that boundary.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { advanceInvoiceLines, finalInvoiceLines, type PricingSnapshot } from "@/lib/invoice";
import { overtimeCharge, pricingBreakdown } from "@/lib/pricing";
import type { SplitRule } from "@/lib/gst";
import type { Json } from "@/lib/database.types";

export type DocFormState = { error?: string; ok?: boolean; documentId?: number };

type ClientSnapshot = { contact_name: string; company_name: string | null; gstin: string | null; pan: string | null; address: string | null };

async function loadClientSnapshot(clientId: number): Promise<ClientSnapshot> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from("clients").select("contact_name, company_name, gstin, pan, address").eq("id", clientId).maybeSingle();
  return data ?? { contact_name: "—", company_name: null, gstin: null, pan: null, address: null };
}

/** BL-04: auto-called right after a booking is confirmed (see bookings/actions.ts setBookingStatus).
 * Idempotent — insert_invoice_draft returns the existing id if one's already there, so calling
 * this again is always safe. Failure here must never block the status change itself, so the
 * caller wraps this in try/catch; it's also callable directly as a manual fallback. */
export async function ensureAdvanceInvoiceDraft(bookingId: number): Promise<DocFormState> {
  const supabase = await supabaseServer();
  const { data: booking } = await supabase.from("bookings").select("client_id, pricing_snapshot").eq("id", bookingId).maybeSingle();
  if (!booking?.pricing_snapshot) return { error: "This booking has no pricing yet — nothing to invoice." };

  const snapshot = booking.pricing_snapshot as unknown as PricingSnapshot;
  const client = await loadClientSnapshot(booking.client_id);
  const result = advanceInvoiceLines(snapshot);

  const { data: id, error } = await supabase.rpc("insert_invoice_draft", {
    p_doc_type: "proforma", p_booking_id: bookingId, p_client_id: booking.client_id,
    p_client_snapshot: client as unknown as Json, p_lines: result.lines as Json,
    p_taxable_paise: result.taxablePaise, p_gst: result.gst as unknown as Json,
    p_total_paise: result.totalPaise, p_round_off_paise: result.roundOffPaise, p_notes: "",
  });
  if (error) return { error: error.message };
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/invoices");
  return { ok: true, documentId: id ?? undefined };
}

/** BL-06: auto-called right after a booking is marked Shoot Completed — including by
 * record_timer_stop's End Shoot flow (bookings/actions.ts), which populates timer_ended_at just
 * before this reads it. Overtime comes from the booking's own timer_started_at/timer_ended_at
 * (M4 Live Shoot screen); it's 0 whenever the shoot ended on time or the timer never ran (e.g.
 * Shoot Completed set directly, bypassing the timer). "less advance" is the ALREADY-ISSUED
 * proforma's own total when one exists, falling back to the snapshot's estimate otherwise.
 * Add-ons/overtime can be corrected afterwards on the draft (with a reason) to cover extras —
 * see updateFinalInvoiceDraft below. */
export async function ensureFinalInvoiceDraft(bookingId: number): Promise<DocFormState> {
  const supabase = await supabaseServer();
  const { data: booking } = await supabase
    .from("bookings")
    .select("client_id, shoot_type, ends_at, timer_started_at, timer_ended_at, pricing_snapshot, clients(gstin)")
    .eq("id", bookingId).maybeSingle();
  if (!booking?.pricing_snapshot) return { error: "This booking has no pricing yet — nothing to invoice." };

  const snapshot = booking.pricing_snapshot as unknown as PricingSnapshot;
  const client = await loadClientSnapshot(booking.client_id);

  const { data: taxRow } = await supabase.from("settings").select("value").eq("key", "tax").maybeSingle();
  const { data: overtimeRow } = await supabase.from("settings").select("value").eq("key", "overtime").maybeSingle();
  const tax = (taxRow?.value as Record<string, unknown>) ?? {};
  const ot = (overtimeRow?.value as Record<string, unknown>) ?? {};

  let overtimePaise = 0;
  if (booking.timer_ended_at) {
    const scheduledEnd = new Date(booking.ends_at).getTime();
    const actualEnd = new Date(booking.timer_ended_at).getTime();
    const overMinutes = Math.max(0, Math.round((actualEnd - scheduledEnd) / 60000));
    const hourlyRate = booking.shoot_type === "still" ? snapshot.overtime_rate_stills_paise : snapshot.overtime_rate_video_paise;
    if (hourlyRate) {
      overtimePaise = overtimeCharge(overMinutes, {
        graceMinutes: Number(ot.grace_minutes ?? 10), blockMinutes: Number(ot.block_minutes ?? 30), hourlyRate,
      });
    }
  }

  const { data: proforma } = await supabase.from("documents").select("total_paise")
    .eq("booking_id", bookingId).eq("doc_type", "proforma").eq("status", "issued").maybeSingle();
  const lessAdvancePaise = proforma?.total_paise ?? snapshot.advance_paise;

  const result = finalInvoiceLines({
    snapshot, overtimePaise, lessAdvancePaise,
    clientGstin: (booking.clients as { gstin: string | null } | null)?.gstin,
    taxRule: (tax.split_rule as SplitRule) ?? "by_client_state",
    studioState: String(tax.studio_state_code ?? "27"),
    gstPercent: Number(tax.gst_percent ?? 18),
  });

  const { data: id, error } = await supabase.rpc("insert_invoice_draft", {
    p_doc_type: "tax_invoice", p_booking_id: bookingId, p_client_id: booking.client_id,
    p_client_snapshot: client as unknown as Json, p_lines: result.lines as Json,
    p_taxable_paise: result.taxablePaise, p_gst: result.gst as unknown as Json,
    p_total_paise: result.totalPaise, p_round_off_paise: result.roundOffPaise, p_notes: "",
  });
  if (error) return { error: error.message };
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/invoices");
  return { ok: true, documentId: id ?? undefined };
}

/** Studio Manager/Accounts correcting a final invoice draft before approval (PRD: "may edit its
 * lines... every changed line needs a reason"). Scoped to the final tax invoice only — the
 * advance invoice is a pure 50%-of-estimate derivation with nothing sensible to hand-edit. */
export async function updateFinalInvoiceDraft(
  documentId: number, edits: { overtimePaise?: number; addonsTotalPaise?: number; discountPaise?: number }, reason: string
): Promise<DocFormState> {
  if (!reason.trim()) return { error: "A reason is required for any line change" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: doc } = await supabase.from("documents")
    .select("id, doc_type, status, booking_id, client_id, lines, line_edits").eq("id", documentId).maybeSingle();
  if (!doc) return { error: "Document not found" };
  if (doc.doc_type !== "tax_invoice") return { error: "Only a final tax invoice draft can have its lines edited" };
  if (doc.status !== "draft") return { error: "Only a draft can be edited" };

  const current = doc.lines as Record<string, number | string | null>;
  const packageChargePaise = Number(current.package_charge_paise ?? 0);
  const addonsTotalPaise = edits.addonsTotalPaise ?? Number(current.addons_total_paise ?? 0);
  const discountPaise = edits.discountPaise ?? Number(current.discount_paise ?? 0);
  const overtimePaise = edits.overtimePaise ?? Number(current.overtime_paise ?? 0);
  const lessAdvancePaise = Number(current.less_advance_paise ?? 0);

  const { data: booking } = await supabase.from("bookings").select("clients(gstin)").eq("id", doc.booking_id).maybeSingle();
  const { data: taxRow } = await supabase.from("settings").select("value").eq("key", "tax").maybeSingle();
  const tax = (taxRow?.value as Record<string, unknown>) ?? {};

  // An edited draft recomputes directly through the same golden-tested breakdown
  // finalInvoiceLines() wraps, so the three editable lines (addons/discount/overtime) stay
  // consistent with every other final-invoice figure in the app.
  const b = pricingBreakdown({
    packageCharge: packageChargePaise, addons: addonsTotalPaise, discount: discountPaise, overtime: overtimePaise,
    clientGstin: (booking?.clients as { gstin: string | null } | null)?.gstin,
    rule: (tax.split_rule as SplitRule) ?? "by_client_state",
    studioState: String(tax.studio_state_code ?? "27"), gstPercent: Number(tax.gst_percent ?? 18),
  });

  const lineEdits = Array.isArray(doc.line_edits) ? doc.line_edits : [];
  const now = new Date().toISOString();
  const newEdits = [
    edits.overtimePaise !== undefined ? { field: "overtime_paise", old: current.overtime_paise ?? 0, new: edits.overtimePaise, reason, at: now, by: user?.id ?? null } : null,
    edits.addonsTotalPaise !== undefined ? { field: "addons_total_paise", old: current.addons_total_paise ?? 0, new: edits.addonsTotalPaise, reason, at: now, by: user?.id ?? null } : null,
    edits.discountPaise !== undefined ? { field: "discount_paise", old: current.discount_paise ?? 0, new: edits.discountPaise, reason, at: now, by: user?.id ?? null } : null,
  ].filter(Boolean);
  if (newEdits.length === 0) return { error: "No line was actually changed" };

  const { error } = await supabase.from("documents").update({
    lines: {
      ...current, package_charge_paise: packageChargePaise, addons_total_paise: addonsTotalPaise,
      discount_paise: discountPaise, overtime_paise: overtimePaise, gross_total_paise: b.total,
      less_advance_paise: lessAdvancePaise, balance_due_paise: b.total - lessAdvancePaise,
    } as unknown as Json,
    taxable_paise: b.taxable, gst: b.gst as unknown as Json, total_paise: b.total - lessAdvancePaise,
    round_off_paise: b.roundOff, line_edits: [...lineEdits, ...newEdits] as unknown as Json,
  }).eq("id", documentId);
  if (error) return { error: error.message };

  revalidatePath(`/invoices/${documentId}`);
  revalidatePath(`/bookings/${doc.booking_id}`);
  return { ok: true, documentId };
}

/** BL-02/BL-07: the only place a number is assigned — founder-only (Super Admin), refuses while
 * studio_identity still has placeholder values (D15/D26). "Approve and Send" then genuinely
 * emails the client (CC founders) when RESEND_API_KEY is configured (a Netlify/hosting env var,
 * never this repo or Claude's environment per CLAUDE.md rule 10) — same graceful fallback as
 * before otherwise: approval still succeeds, it just stops at Approve. No PDF is attached; the
 * email links to the existing printable view (/invoices/[id]/print) instead of generating a
 * binary, which this app has no PDF library for and settings.documents.pdf_strategy already
 * frames as "render on demand" rather than a stored file. */
export async function approveDocument(documentId: number): Promise<DocFormState> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc("issue_document", { p_document_id: documentId });
  if (error) return { error: error.message };
  void data;

  try {
    await sendApprovedDocumentEmail(documentId);
  } catch (e) {
    console.error("approve-and-send email failed", e);
  }

  revalidatePath(`/invoices/${documentId}`);
  revalidatePath("/invoices");
  return { ok: true, documentId };
}

const DOC_TYPE_EMAIL_LABEL: Record<string, string> = {
  proforma: "Advance Invoice", tax_invoice: "Tax Invoice", receipt_voucher: "Receipt",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};

async function sendApprovedDocumentEmail(documentId: number): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return; // no provider configured — Approve and Send stays Approve-only.

  const supabase = await supabaseServer();
  const { data: doc } = await supabase.from("documents")
    .select("doc_type, doc_number, total_paise, client_snapshot").eq("id", documentId).maybeSingle();
  if (!doc?.doc_number) return;

  const client = doc.client_snapshot as { email?: string | null; contact_name?: string | null } | null;
  const clientEmail = client?.email;
  if (!clientEmail) return; // nothing on file to send to — tracked as a gap, not an error.

  const { data: founders } = await supabase.from("app_users").select("email, user_profiles(profile_id, profiles(name))").eq("active", true);
  const founderEmails = (founders ?? [])
    .filter((u) => (u.user_profiles as { profiles: { name: string } | null }[] | null)?.some((p) => p.profiles?.name === "Super Admin"))
    .map((u) => u.email).filter(Boolean);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const link = siteUrl ? `${siteUrl.replace(/\/$/, "")}/invoices/${documentId}/print` : null;
  const fromAddress = process.env.RESEND_FROM_ADDRESS || "UndrCtrl Studios <onboarding@resend.dev>";
  const label = DOC_TYPE_EMAIL_LABEL[doc.doc_type] ?? doc.doc_type;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: fromAddress,
      to: [clientEmail],
      cc: founderEmails,
      subject: `${label} ${doc.doc_number} — UndrCtrl Studios`,
      html: `<p>Dear ${client?.contact_name ?? "Client"},</p>
        <p>Please find your ${label.toLowerCase()} <strong>${doc.doc_number}</strong> for ${formatINRForEmail(doc.total_paise)}.</p>
        ${link ? `<p><a href="${link}">View and print this document</a></p>` : ""}
        <p>UndrCtrl Studios</p>`,
    }),
  });

  if (res.ok) {
    await markDocumentSent(documentId, "email");
  } else {
    console.error("Resend send failed", await res.text());
  }
}

function formatINRForEmail(paise: number): string {
  return `₹${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Tracking only — no email provider is configured anywhere in this app (settings.email.provider
 * is null), so "Approve and Send" stops at Approve; this records that a human sent it by hand,
 * same pattern as the Leads studio-PDF tracking. */
export async function markDocumentSent(documentId: number, channel: string): Promise<DocFormState> {
  if (!channel) return { error: "Pick a channel" };
  const supabase = await supabaseServer();
  const { data: doc } = await supabase.from("documents").select("status, booking_id").eq("id", documentId).maybeSingle();
  if (doc?.status !== "issued") return { error: "Only an issued document can be marked sent" };
  const { error } = await supabase.from("documents").update({ sent_at: new Date().toISOString(), sent_channel: channel }).eq("id", documentId);
  if (error) return { error: error.message };
  revalidatePath(`/invoices/${documentId}`);
  if (doc.booking_id) revalidatePath(`/bookings/${doc.booking_id}`);
  return { ok: true };
}

/** BL-02's "discarded drafts leave no gaps" — never issued a number, so this is a genuine
 * discard; CLAUDE.md rule 2 still rules out a hard delete, so it's a soft cancel instead. */
export async function cancelDraft(documentId: number, reason: string): Promise<DocFormState> {
  if (!reason.trim()) return { error: "A reason is required" };
  const supabase = await supabaseServer();
  const { data: doc } = await supabase.from("documents").select("status, booking_id").eq("id", documentId).maybeSingle();
  if (doc?.status !== "draft") return { error: "Only a draft can be discarded" };
  const { error } = await supabase.from("documents").update({ status: "cancelled", cancelled_reason: reason.trim() }).eq("id", documentId);
  if (error) return { error: error.message };
  revalidatePath("/invoices");
  if (doc.booking_id) revalidatePath(`/bookings/${doc.booking_id}`);
  return { ok: true };
}

/** BL-11. The exact reduction amount is a human judgement call tied to the cancellation policy
 * (settings.cancellation), not a formula — Accounts/Super Admin types the taxable amount and GST
 * for the credit note or refund voucher directly rather than this guessing a proportional split. */
async function createAgainstDocument(opts: {
  docType: "credit_note" | "refund_voucher"; againstDocumentId: number; taxableRupees: number; gstRupees: number; reason: string;
}): Promise<DocFormState> {
  if (!opts.reason.trim()) return { error: "A reason is required" };
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: against } = await supabase.from("documents")
    .select("id, doc_type, status, booking_id, client_id, client_snapshot, doc_number").eq("id", opts.againstDocumentId).maybeSingle();
  if (!against || against.status !== "issued") return { error: "The document being credited/refunded must be an issued document" };

  const { rupees } = await import("@/lib/money");
  const taxablePaise = rupees(opts.taxableRupees);
  const gstPaise = rupees(opts.gstRupees);
  const totalPaise = taxablePaise + gstPaise;

  const { data, error } = await supabase.from("documents").insert({
    doc_type: opts.docType, status: "draft", booking_id: against.booking_id, client_id: against.client_id,
    client_snapshot: against.client_snapshot, supersedes_document_id: against.id,
    lines: { against_doc_number: against.doc_number, reason: opts.reason.trim() },
    taxable_paise: taxablePaise, gst: { mode: "intra", cgst: 0, sgst: 0, igst: 0, total: gstPaise }, total_paise: totalPaise,
    notes: opts.reason.trim(), created_by: user?.id ?? null,
  }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/invoices");
  revalidatePath(`/bookings/${against.booking_id}`);
  return { ok: true, documentId: data.id };
}

export async function createCreditNote(againstDocumentId: number, taxableRupees: number, gstRupees: number, reason: string): Promise<DocFormState> {
  return createAgainstDocument({ docType: "credit_note", againstDocumentId, taxableRupees, gstRupees, reason });
}
export async function createRefundVoucher(againstDocumentId: number, taxableRupees: number, gstRupees: number, reason: string): Promise<DocFormState> {
  return createAgainstDocument({ docType: "refund_voucher", againstDocumentId, taxableRupees, gstRupees, reason });
}

/** BL-05 stand-in: the Payments module that should trigger this automatically doesn't exist yet
 * (separate milestone), so Accounts/Super Admin record the advance received by hand. GST on the
 * advance mirrors the issued proforma's own split, scaled to however much actually came in. */
export async function createAdvanceReceipt(bookingId: number, amountReceivedRupees: number): Promise<DocFormState> {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: proforma } = await supabase.from("documents")
    .select("id, booking_id, client_id, client_snapshot, doc_number, taxable_paise, total_paise")
    .eq("booking_id", bookingId).eq("doc_type", "proforma").eq("status", "issued").maybeSingle();
  if (!proforma) return { error: "No issued advance invoice for this booking yet" };

  const { rupees, percentOf } = await import("@/lib/money");
  const amountPaise = rupees(amountReceivedRupees);
  if (amountPaise <= 0 || amountPaise > proforma.total_paise) return { error: "Enter an amount between 0 and the advance invoice total" };
  const pct = Math.round((amountPaise / proforma.total_paise) * 100);
  const taxablePaise = percentOf(proforma.taxable_paise, pct);
  const gstPaise = amountPaise - taxablePaise;

  const { data, error } = await supabase.from("documents").insert({
    doc_type: "receipt_voucher", status: "draft", booking_id: proforma.booking_id, client_id: proforma.client_id,
    client_snapshot: proforma.client_snapshot, supersedes_document_id: proforma.id,
    lines: { against_doc_number: proforma.doc_number, amount_received_paise: amountPaise },
    taxable_paise: taxablePaise, gst: { mode: "intra", cgst: 0, sgst: 0, igst: 0, total: gstPaise }, total_paise: amountPaise,
    created_by: user?.id ?? null,
  }).select("id").single();
  if (error) return { error: error.message };
  revalidatePath("/invoices");
  revalidatePath(`/bookings/${bookingId}`);
  return { ok: true, documentId: data.id };
}
