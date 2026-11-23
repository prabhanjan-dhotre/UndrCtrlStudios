"use client";
// New booking — client, slot, shoot brief, pricing (live preview), review (PRD §6).
// The pricing preview reuses the exact same golden-tested computeBookingPricing() the server
// uses to save the snapshot — what staff see here is what gets saved, not a separate estimate.
import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import { createBooking, type BookingFormState } from "../actions";
import { computeBookingPricing, type AddOnCatalogueItem, type DiscountTemplate, type RateTier } from "@/lib/booking-pricing";
import { formatINR } from "@/lib/money";
import type { SplitRule } from "@/lib/gst";

const initial: BookingFormState = {};

export function NewBookingClient({
  clients, sets, canConfirm, defaultCallMinutes, minimumSlotMinutes, tiers, addOns, discountTemplates,
  taxRule, studioState, gstPercent, showDiscountDefault,
}: {
  clients: { id: number; label: string; gstin: string | null }[];
  sets: { id: number; name: string }[];
  canConfirm: boolean;
  defaultCallMinutes: number;
  minimumSlotMinutes: number;
  tiers: RateTier[];
  addOns: AddOnCatalogueItem[];
  discountTemplates: { id: number; name: string; percent: number; threshold: string }[];
  taxRule: SplitRule;
  studioState: string;
  gstPercent: number;
  showDiscountDefault: boolean;
}) {
  const [state, formAction, pending] = useActionState(createBooking, initial);

  const [clientId, setClientId] = useState("");
  const [shootType, setShootType] = useState("still");
  const [tierHours, setTierHours] = useState<string>(tiers[0] ? String(tiers[0].hours) : "");
  const [useCustom, setUseCustom] = useState(tiers.length === 0);
  const [customRupees, setCustomRupees] = useState("0");
  const [addonQty, setAddonQty] = useState<Record<number, number>>({});
  const [discountChoice, setDiscountChoice] = useState<string>("none"); // "none" | "manual" | template id
  const [manualPct, setManualPct] = useState("10");
  const [manualReason, setManualReason] = useState("");
  const [showDiscountOverride, setShowDiscountOverride] = useState<"default" | "on" | "off">("default");

  const client = clients.find((c) => String(c.id) === clientId);
  const selectedTier = useCustom ? null : tiers.find((t) => String(t.hours) === tierHours) ?? null;
  const selectedAddOns = Object.entries(addonQty).filter(([, q]) => q > 0).map(([id, q]) => ({ addOnId: Number(id), quantity: q }));
  const discountTemplate: DiscountTemplate = discountChoice !== "none" && discountChoice !== "manual"
    ? discountTemplates.find((d) => String(d.id) === discountChoice) ?? null
    : null;

  const preview = useMemo(() => computeBookingPricing({
    shootType,
    tier: selectedTier,
    customPackageRupees: useCustom ? Number(customRupees || 0) : null,
    addOnCatalogue: addOns,
    selectedAddOns,
    discountTemplate,
    manualDiscountPercent: discountChoice === "manual" ? Number(manualPct || 0) : null,
    manualDiscountReason: manualReason,
    clientGstin: client?.gstin,
    taxRule, studioState, gstPercent, advancePercent: 50,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [shootType, selectedTier, useCustom, customRupees, JSON.stringify(selectedAddOns), discountTemplate, discountChoice, manualPct, manualReason, client]);

  return (
    <main style={{ padding: 16, maxWidth: 720, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/bookings" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Bookings</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>New booking</h1>

      <form action={formAction} style={{ display: "grid", gap: 18 }}>
        <Section title="1. Client">
          <select name="client_id" required value={clientId} onChange={(e) => setClientId(e.target.value)} style={inputStyle}>
            <option value="">Select…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Section>

        <Section title="2. Slot">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
            <Field label="Date"><input type="date" name="date" required style={inputStyle} /></Field>
            <Field label="Start"><input type="time" name="start_time" required style={inputStyle} /></Field>
            <Field label="End"><input type="time" name="end_time" required style={inputStyle} /></Field>
          </div>
          <Field label={`Call time before start (minutes) — counts toward the ${minimumSlotMinutes}-minute minimum (D5)`}>
            <input type="number" name="call_minutes" defaultValue={defaultCallMinutes} min={0} step={5} style={inputStyle} />
          </Field>
          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>Sets</legend>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              {sets.map((s) => (
                <label key={s.id} style={checkLabel}><input type="checkbox" name="set_ids" value={s.id} /> {s.name}</label>
              ))}
            </div>
          </fieldset>
          {canConfirm ? (
            <label style={checkLabel}><input type="checkbox" name="block_remaining_sets" /> Block the remaining sets for this slot (whole studio exclusive, D23)</label>
          ) : null}
        </Section>

        <Section title="3. Shoot brief">
          <select name="shoot_type" required value={shootType} onChange={(e) => setShootType(e.target.value)} style={inputStyle}>
            <option value="still">Still</option>
            <option value="video">Video</option>
            <option value="video_stills">Video + Stills</option>
            <option value="podcast">Podcast</option>
            <option value="other">Other</option>
          </select>
          <label style={checkLabel}><input type="checkbox" name="green_room" /> Green room needed</label>
          <Field label="Lights and equipment (free-text note)"><textarea name="equipment_notes" rows={2} style={textareaStyle} /></Field>
          <label style={checkLabel}><input type="checkbox" name="electricity_needed" /> Extra electricity load</label>
          <Field label="Electricity note (e.g. heavy lighting, kitchen shoot)"><input name="electricity_notes" style={inputStyle} /></Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Field label="Crew size"><input type="number" name="crew_size" min={0} style={inputStyle} /></Field>
            <Field label="People on set"><input type="number" name="people_on_set" min={0} style={inputStyle} /></Field>
          </div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <label style={checkLabel}><input type="checkbox" name="food_on_set" /> Food on set</label>
            <label style={checkLabel}><input type="checkbox" name="smoke_haze" /> Smoke or haze</label>
            <label style={checkLabel}><input type="checkbox" name="live_animals" /> Live animals</label>
            <label style={checkLabel}><input type="checkbox" name="alcohol" /> Alcohol</label>
          </div>
        </Section>

        <Section title="4. Pricing">
          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>Package</legend>
            {tiers.length > 0 ? (
              <div style={{ display: "grid", gap: 6 }}>
                {tiers.map((t) => (
                  <label key={t.hours} style={checkLabel}>
                    <input type="radio" name="tier_hours" value={t.hours} checked={!useCustom && tierHours === String(t.hours)}
                      onChange={() => { setUseCustom(false); setTierHours(String(t.hours)); }} />
                    {t.hours} hours — {shootType === "still" ? formatINR(t.rate_stills_paise) : formatINR(t.rate_video_paise)}
                  </label>
                ))}
                <label style={checkLabel}>
                  <input type="radio" checked={useCustom} onChange={() => setUseCustom(true)} /> Custom package charge
                </label>
              </div>
            ) : null}
            {useCustom ? (
              <Field label="Package charge (₹)">
                <input name="custom_package_rupees" type="number" min={0} value={customRupees} onChange={(e) => setCustomRupees(e.target.value)} style={inputStyle} />
              </Field>
            ) : null}
          </fieldset>

          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>Add-ons</legend>
            <div style={{ display: "grid", gap: 6 }}>
              {addOns.map((a) => (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <input type="checkbox" checked={Boolean(addonQty[a.id])} onChange={(e) => setAddonQty((q) => ({ ...q, [a.id]: e.target.checked ? 1 : 0 }))} />
                  <input type="hidden" name="addon_id" value={addonQty[a.id] ? a.id : ""} />
                  <span style={{ flex: 1, font: "400 13px Inter" }}>{a.name} {a.at_actuals ? <em style={{ color: "#8A4B12", fontStyle: "normal" }}>(priced after the shoot)</em> : `— ${formatINR(a.rate_paise)} ${a.unit}`}</span>
                  {addonQty[a.id] ? (
                    <input type="number" name="addon_qty" min={1} value={addonQty[a.id]} onChange={(e) => setAddonQty((q) => ({ ...q, [a.id]: Number(e.target.value) }))}
                      style={{ ...inputStyle, width: 60, height: 30 }} />
                  ) : <input type="hidden" name="addon_qty" value={0} />}
                </div>
              ))}
            </div>
          </fieldset>

          <fieldset style={fieldsetStyle}>
            <legend style={legendStyle}>Discount</legend>
            <select value={discountChoice} onChange={(e) => setDiscountChoice(e.target.value)} style={inputStyle}>
              <option value="none">None</option>
              {discountTemplates.map((d) => <option key={d.id} value={d.id}>{d.name} — {d.percent}% ({d.threshold})</option>)}
              <option value="manual">Manual…</option>
            </select>
            <input type="hidden" name="discount_template_id" value={discountChoice !== "none" && discountChoice !== "manual" ? discountChoice : ""} />
            {discountChoice === "manual" ? (
              <div style={{ display: "grid", gridTemplateColumns: "100px 1fr", gap: 10, marginTop: 8 }}>
                <input name="manual_discount_percent" type="number" min={0} max={100} value={manualPct} onChange={(e) => setManualPct(e.target.value)} style={inputStyle} />
                <input name="manual_discount_reason" placeholder="Reason (required)" value={manualReason} onChange={(e) => setManualReason(e.target.value)} style={inputStyle} />
              </div>
            ) : null}
          </fieldset>

          <label style={checkLabel}>
            <input type="radio" name="show_discount_on_pdf" value="default" checked={showDiscountOverride === "default"} onChange={() => setShowDiscountOverride("default")} />
            Discount line on invoice: use Configuration default ({showDiscountDefault ? "shown" : "hidden"})
          </label>
          <label style={checkLabel}>
            <input type="radio" name="show_discount_on_pdf" value="on" checked={showDiscountOverride === "on"} onChange={() => setShowDiscountOverride("on")} /> Always show for this booking
          </label>
          <label style={checkLabel}>
            <input type="radio" name="show_discount_on_pdf" value="off" checked={showDiscountOverride === "off"} onChange={() => setShowDiscountOverride("off")} /> Always hide for this booking
          </label>

          <PricingPreview preview={preview} />
        </Section>

        <Section title="5. Review and save">
          <select name="status" required style={inputStyle}>
            <option value="enquiry">Enquiry — nothing held yet</option>
            <option value="tentative">Tentative — holds the slot 48 hours</option>
            {canConfirm ? <option value="confirmed">Confirmed</option> : null}
          </select>
          {!canConfirm ? <p style={{ font: "400 11.5px Inter", color: "#635B55", margin: "6px 0 0" }}>Front Desk can create up to Tentative — a Studio Manager confirms bookings.</p> : null}
          <Field label="Notes (optional)"><textarea name="notes" rows={2} style={textareaStyle} /></Field>

          {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
          <button type="submit" disabled={pending}
            style={{ height: 44, border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 14px Inter", opacity: pending ? 0.7 : 1 }}>
            {pending ? "Checking availability…" : "Create booking"}
          </button>
        </Section>
      </form>
    </main>
  );
}

function PricingPreview({ preview }: { preview: ReturnType<typeof computeBookingPricing> }) {
  const b = preview.breakdown;
  return (
    <div style={{ border: "1px solid #DDD9D0", borderRadius: 8, padding: 12, background: "#F7F6F3", marginTop: 10 }}>
      <Row label="Package charge" value={formatINR(preview.packageChargePaise)} />
      {preview.addOnLines.filter((l) => !l.atActuals).map((l) => (
        <Row key={l.addOnId} label={`${l.name} × ${l.quantity}`} value={formatINR(l.amountPaise)} />
      ))}
      {preview.discountPaise > 0 ? <Row label={`Discount — ${preview.discountLabel}`} value={`−${formatINR(preview.discountPaise)}`} /> : null}
      <Row label="Taxable value" value={formatINR(b.taxable)} strong />
      {b.gst.mode === "intra" ? (
        <>
          <Row label={`CGST ${Math.round((b.gst.cgst / b.taxable) * 1000) / 10 || ""}%`} value={formatINR(b.gst.cgst)} />
          <Row label="SGST" value={formatINR(b.gst.sgst)} />
        </>
      ) : (
        <Row label="IGST" value={formatINR(b.gst.igst)} />
      )}
      <Row label="Total (overtime added later)" value={formatINR(b.total)} strong />
      <Row label="Advance to collect (50%)" value={formatINR(b.advance.total)} strong accent />
    </div>
  );
}
function Row({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", font: `${strong ? 600 : 400} 12.5px Inter`, color: accent ? "#836536" : "#2A2120" }}>
      <span>{label}</span><span>{value}</span>
    </div>
  );
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", display: "grid", gap: 10 }}>
      <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: 0 }}>{title}</h2>
      {children}
    </section>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>{label}{children}</label>;
}

const inputStyle: React.CSSProperties = { height: 38, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const textareaStyle: React.CSSProperties = { fontSize: 14, padding: 8, border: "1px solid #756A63", borderRadius: 6, background: "#fff", resize: "vertical" };
const fieldsetStyle: React.CSSProperties = { border: "1px solid #DDD9D0", borderRadius: 8, padding: 12 };
const legendStyle: React.CSSProperties = { font: "600 12px Inter", padding: "0 6px" };
const checkLabel: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, font: "400 13px Inter" };
