"use server";
// M5 Payments (PRD §14, PY-01..PY-05). The cash limit, the future-date refusal, and the
// booking<->Payment Completed flip all live inside record_payment/set_cheque_status/
// reverse_payment (supabase/migrations/20261121000001_payments_accounts.sql) — this file is
// just a thin, typed wrapper that turns a FormData into the RPC call and surfaces the server's
// special CASH_LIMIT_CONFIRM_REQUIRED error as a distinct UI state rather than a plain failure.
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
import { rupees } from "@/lib/money";

export type PaymentFormState = { error?: string; ok?: boolean; needsCashLimitConfirm?: boolean; paymentId?: number };

export async function recordPayment(documentId: number, bookingId: number, formData: FormData): Promise<PaymentFormState> {
  const supabase = await supabaseServer();
  const amountRupees = Number(formData.get("amount_rupees") ?? 0);
  const tdsRupees = Number(formData.get("tds_rupees") ?? 0);
  const paymentDate = String(formData.get("payment_date") ?? "");
  const mode = String(formData.get("mode") ?? "");
  const reference = String(formData.get("reference") ?? "").trim() || null;
  const proofNote = String(formData.get("proof_note") ?? "").trim() || null;
  const overrideCashLimit = formData.get("override_cash_limit") === "on";

  if (!paymentDate) return { error: "Pick a date" };
  if (!amountRupees || amountRupees <= 0) return { error: "Enter an amount received" };

  const { data, error } = await supabase.rpc("record_payment", {
    p_document_id: documentId, p_amount_paise: rupees(amountRupees), p_payment_date: paymentDate, p_mode: mode,
    p_tds_paise: rupees(tdsRupees || 0), p_reference: reference ?? undefined, p_proof_note: proofNote ?? undefined,
    p_override_cash_limit: overrideCashLimit,
  });
  if (error) {
    if (error.message.includes("CASH_LIMIT_CONFIRM_REQUIRED")) return { needsCashLimitConfirm: true, error: "This would cross the ₹2,00,000 cash limit for this client. Confirm to override and proceed." };
    return { error: error.message };
  }
  revalidatePath(`/invoices/${documentId}`);
  revalidatePath(`/bookings/${bookingId}`);
  revalidatePath("/payments");
  revalidatePath("/invoices");
  return { ok: true, paymentId: data ?? undefined };
}

export async function setChequeStatus(paymentId: number, status: "deposited" | "cleared" | "bounced"): Promise<PaymentFormState> {
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("set_cheque_status", { p_payment_id: paymentId, p_status: status });
  if (error) return { error: error.message };
  revalidatePath("/payments");
  revalidatePath("/invoices");
  return { ok: true };
}

export async function reversePayment(paymentId: number, reason: string): Promise<PaymentFormState> {
  if (!reason.trim()) return { error: "A reason is required to reverse a payment" };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("reverse_payment", { p_payment_id: paymentId, p_reason: reason.trim() });
  if (error) return { error: error.message };
  revalidatePath("/payments");
  revalidatePath("/invoices");
  return { ok: true };
}
