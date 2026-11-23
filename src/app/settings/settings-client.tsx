"use client";
// S20 Settings — client half. Read-only for everyone except Super Admin (canEdit), who gets
// the editable controls; non-admins still see current values (per the founders/Accounts
// visibility note in CLAUDE.md).
import { useState, useTransition } from "react";
import Link from "next/link";
import {
  saveStudioIdentity, saveEmailConfig, setDiscountDefault, recordExportTaken,
  saveSeriesStart, createSet, renameSet, setSetActive,
  updateRateCardOvertime, updateRateCardTier, createRateCardVersion, type TierInput,
  createAddOn, updateAddOn, setAddOnActive,
  createDiscountTemplate, updateDiscountTemplate, setDiscountTemplateActive,
} from "./actions";
import { formatINR } from "@/lib/money";

type Series = { doc_type: string; fy: string; prefix: string; next_number: number; first_issued: boolean };
type SetRow = { id: number; name: string; active: boolean; sort_order: number };
type RateCard = { id: number; title: string; effective_from: string; overtime_rate_stills_paise: number; overtime_rate_video_paise: number; notes: string[] } | null;
type Tier = { id: number; hours: number; rate_stills_paise: number; rate_video_paise: number; sort_order: number };
type AddOn = { id: number; name: string; unit: string; rate_paise: number; at_actuals: boolean; active: boolean; sort_order: number };
type DiscountTemplate = { id: number; name: string; percent: number; threshold: string; active: boolean; sort_order: number };

const UNIT_LABEL: Record<string, string> = {
  per_person: "per person", per_hour: "per hour", per_item: "per item", flat: "flat",
};

const DOC_LABELS: Record<string, string> = {
  proforma: "Proforma (advance request)", receipt_voucher: "Receipt voucher",
  tax_invoice: "Final tax invoice", credit_note: "Credit note", refund_voucher: "Refund voucher",
};

const TABS = ["configuration", "ratecard", "addons", "discounts", "sets"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = {
  configuration: "Configuration", ratecard: "Rate Card", addons: "Add-ons",
  discounts: "Discount templates", sets: "Sets and facilities",
};

export function SettingsClient({
  canEdit, settings, series, sets, rateCard, rateCardTiers, rateCardVersionCount, addOns, discountTemplates,
}: {
  canEdit: boolean;
  settings: Record<string, Record<string, unknown>>;
  series: Series[];
  sets: SetRow[];
  rateCard: RateCard;
  rateCardTiers: Tier[];
  rateCardVersionCount: number;
  addOns: AddOn[];
  discountTemplates: DiscountTemplate[];
}) {
  const [tab, setTab] = useState<Tab>("configuration");
  return (
    <main style={{ padding: 16, maxWidth: 920, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Settings</h1>
      <div style={{ display: "flex", gap: 4, borderBottom: "1px solid #DDD9D0", marginBottom: 18, flexWrap: "wrap" }}>
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            style={{
              padding: "10px 14px", border: "none", background: "none", cursor: "pointer",
              font: tab === t ? "600 13px Inter" : "500 13px Inter",
              color: tab === t ? "#684D32" : "#635B55",
              borderBottom: tab === t ? "2px solid #836536" : "2px solid transparent",
            }}>
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>
      {!canEdit ? (
        <p style={{ font: "400 12px Inter", color: "#635B55", marginBottom: 14 }}>
          Read-only — only Super Admin can change these.
        </p>
      ) : null}
      {tab === "configuration" ? (
        <ConfigurationTab canEdit={canEdit} settings={settings} series={series} />
      ) : tab === "ratecard" ? (
        <RateCardTab canEdit={canEdit} rateCard={rateCard} tiers={rateCardTiers} versionCount={rateCardVersionCount} />
      ) : tab === "addons" ? (
        <AddOnsTab canEdit={canEdit} addOns={addOns} />
      ) : tab === "discounts" ? (
        <DiscountsTab canEdit={canEdit} templates={discountTemplates} />
      ) : (
        <SetsTab canEdit={canEdit} sets={sets} />
      )}
    </main>
  );
}

function ConfigurationTab({ canEdit, settings, series }: {
  canEdit: boolean; settings: Record<string, Record<string, unknown>>; series: Series[];
}) {
  const identity = settings.studio_identity ?? {};
  const email = settings.email ?? {};
  const documents = settings.documents ?? {};
  const backup = settings.backup ?? {};
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [discountDefault, setDiscountDefaultState] = useState(Boolean(documents.show_discount_on_pdf_default));
  const [lastExport, setLastExport] = useState(backup.last_export_at as string | null);

  function run<T extends unknown[]>(fn: (...a: T) => Promise<{ error?: string; ok?: boolean }>, ...args: T) {
    startTransition(async () => {
      const r = await fn(...args);
      setMsg(r.error ? { text: r.error, ok: false } : { text: "Saved", ok: true });
    });
  }

  const isPlaceholder = Boolean(identity.placeholders);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {isPlaceholder ? (
        <Banner tone="danger">
          Studio identity still holds placeholders — billing (Approve and send) stays disabled
          until these are filled in [D15/D26].
        </Banner>
      ) : null}

      <Card title="Studio identity" subtitle="Flows onto every contract and invoice">
        <form action={(fd) => run(saveStudioIdentity, fd)} style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {[
            ["legal_name", "Legal name"], ["gstin", "GSTIN"], ["pan", "PAN"],
            ["address", "Registered address"], ["state_code", "State code"], ["signatory", "Authorised signatory"],
            ["bank_account", "Bank account"], ["ifsc", "IFSC"],
          ].map(([key, label]) => (
            <Field key={key} label={label} name={key} defaultValue={String(identity[key] ?? "")} disabled={!canEdit} />
          ))}
          {canEdit ? <div style={{ gridColumn: "1 / -1" }}><button type="submit" disabled={pending} style={btnPrimary}>Save</button></div> : null}
        </form>
      </Card>

      <Card title="Document series" subtitle="Starts at — editable per series until it issues its first document (D27)">
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ textAlign: "left", background: "#EFEDE8" }}>
            {["Document", "Series", "Starts at / next", "Status"].map((h) => <th key={h} style={thStyle}>{h}</th>)}
          </tr></thead>
          <tbody>
            {series.map((s) => (
              <SeriesRow key={`${s.doc_type}-${s.fy}`} s={s} canEdit={canEdit} onSave={(n) => run(saveSeriesStart, s.doc_type, s.fy, n)} />
            ))}
          </tbody>
        </table>
      </Card>

      <Card title="Email and notifications" subtitle="Provider plugs in later — fields reserved (D25/D30)">
        <form action={(fd) => run(saveEmailConfig, fd)} style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 12 }}>
          <Field label="Provider" name="provider" defaultValue={String(email.provider ?? "")} placeholder="Not configured" disabled={!canEdit} />
          <Field label="From address" name="from_address" defaultValue={String(email.from_address ?? "")} placeholder="billing@undrctrlstudios.com" disabled={!canEdit} />
          <Field label="OAuth ID / API key" name="oauth_id" defaultValue={String(email.oauth_id ?? "")} placeholder="Enter when provider is chosen" disabled={!canEdit} />
          <Field label="Founder digest time (IST)" name="digest_time_ist" defaultValue={String(email.digest_time_ist ?? "07:30")} disabled={!canEdit} />
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Client-facing emails (NT-08)" name="client_facing_emails" defaultValue={String(email.client_facing_emails ?? "")} placeholder="To be confirmed by founders" disabled={!canEdit} />
          </div>
          {canEdit ? <div style={{ gridColumn: "1 / -1" }}><button type="submit" disabled={pending} style={btnPrimary}>Save</button></div> : null}
        </form>
      </Card>

      <Card title="Invoice display">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <div style={{ font: "500 13px Inter", color: "#2A2120" }}>Show discount line on the client PDF</div>
            <div style={{ font: "400 11.5px Inter", color: "#635B55" }}>Default for new bookings — each booking can override it (D29)</div>
          </div>
          <button disabled={!canEdit || pending} onClick={() => { setDiscountDefaultState((v) => !v); run(setDiscountDefault, !discountDefault); }}
            style={{ ...pillToggle, background: discountDefault ? "#D6ECDF" : "#EFEDE8", color: discountDefault ? "#1B5E3B" : "#635B55", cursor: canEdit ? "pointer" : "default" }}>
            {discountDefault ? "Shown by default" : "Hidden by default"}
          </button>
        </div>
      </Card>

      <Card title="Backup and export" subtitle="Manual export instead of an automated pipeline (D16)">
        <Banner tone={lastExport ? "warn" : "danger"}>
          {lastExport
            ? `Last full export: ${new Date(lastExport).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.`
            : "No export has been recorded yet."}{" "}
          {canEdit ? (
            <button disabled={pending} onClick={() => { setLastExport(new Date().toISOString()); run(recordExportTaken); }} style={linkBtn}>
              Mark export taken
            </button>
          ) : null}
        </Banner>
      </Card>

      {msg ? <Msg ok={msg.ok}>{msg.text}</Msg> : null}
    </div>
  );
}

function SeriesRow({ s, canEdit, onSave }: { s: Series; canEdit: boolean; onSave: (n: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(s.next_number));
  return (
    <tr style={{ borderTop: "1px solid #DDD9D0" }}>
      <td style={tdStyle}>{DOC_LABELS[s.doc_type] ?? s.doc_type}</td>
      <td style={tdStyle}><code>{s.prefix}/{s.fy}</code></td>
      <td style={tdStyle}>
        {editing ? (
          <span style={{ display: "flex", gap: 6 }}>
            <input value={value} onChange={(e) => setValue(e.target.value)} style={{ width: 80, height: 28, padding: "0 6px", border: "1px solid #756A63", borderRadius: 4, fontSize: 13 }} />
            <button onClick={() => { onSave(Number(value)); setEditing(false); }} style={btnSecondary}>Save</button>
            <button onClick={() => setEditing(false)} style={btnSecondary}>Cancel</button>
          </span>
        ) : (
          <code>{String(s.next_number).padStart(4, "0")}</code>
        )}
      </td>
      <td style={tdStyle}>
        {s.first_issued ? (
          <span style={{ color: "#8A4B12", font: "500 12px Inter" }}>Frozen — in use</span>
        ) : canEdit ? (
          <button onClick={() => setEditing(true)} style={btnSecondary}>Edit start</button>
        ) : (
          <span style={{ color: "#635B55", font: "400 12px Inter" }}>Not yet issued</span>
        )}
      </td>
    </tr>
  );
}

function RateCardTab({ canEdit, rateCard, tiers, versionCount }: {
  canEdit: boolean; rateCard: RateCard; tiers: Tier[]; versionCount: number;
}) {
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [newVersion, setNewVersion] = useState(false);

  function run(fn: () => Promise<{ error?: string; ok?: boolean }>) {
    startTransition(async () => {
      const r = await fn();
      setMsg(r.error ? { text: r.error, ok: false } : { text: "Saved", ok: true });
    });
  }

  if (!rateCard) return <Card title="Rate Card"><p>No rate card yet.</p></Card>;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <Card title={rateCard.title} subtitle={`Effective from ${new Date(rateCard.effective_from).toLocaleDateString("en-IN", { dateStyle: "medium" })} · ${versionCount} version${versionCount === 1 ? "" : "s"} in history · ST-02: a booking will snapshot the tier it was quoted`}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginBottom: 14 }}>
          <thead><tr style={{ textAlign: "left", background: "#EFEDE8" }}>
            {["Hours", "Stills", "Video / Video + Stills", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}
          </tr></thead>
          <tbody>
            {tiers.map((t) => (
              <TierRow key={t.id} t={t} canEdit={canEdit} onSave={(s, v) => run(() => updateRateCardTier(t.id, rateCard.id, s, v))} />
            ))}
          </tbody>
        </table>
        <OvertimeRow canEdit={canEdit} rateCard={rateCard} onSave={(s, v) => run(() => updateRateCardOvertime(rateCard.id, s, v))} />
        {rateCard.notes.length ? (
          <ul style={{ marginTop: 14, paddingLeft: 18, font: "400 12px Inter", color: "#635B55" }}>
            {rateCard.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        ) : null}
      </Card>

      {canEdit ? (
        <Card title="Rate change" subtitle="Changing a rate creates a new version — the old one, and anything already quoted against it, stays exactly as it was">
          {newVersion ? (
            <NewVersionForm current={rateCard} currentTiers={tiers} onDone={() => { setNewVersion(false); setMsg({ text: "New version created", ok: true }); }} />
          ) : (
            <button onClick={() => setNewVersion(true)} style={btnPrimary}>Start a new version</button>
          )}
        </Card>
      ) : null}
      {msg ? <Msg ok={msg.ok}>{msg.text}</Msg> : null}
      {pending ? <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>Saving…</span> : null}
    </div>
  );
}

function TierRow({ t, canEdit, onSave }: { t: Tier; canEdit: boolean; onSave: (s: number, v: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [stills, setStills] = useState(String(t.rate_stills_paise / 100));
  const [video, setVideo] = useState(String(t.rate_video_paise / 100));
  return (
    <tr style={{ borderTop: "1px solid #DDD9D0" }}>
      <td style={tdStyle}>{t.hours} hrs</td>
      <td style={tdStyle}>{editing ? <MoneyInput value={stills} onChange={setStills} /> : formatINR(t.rate_stills_paise)}</td>
      <td style={tdStyle}>{editing ? <MoneyInput value={video} onChange={setVideo} /> : formatINR(t.rate_video_paise)}</td>
      <td style={tdStyle}>
        {!canEdit ? null : editing ? (
          <span style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { onSave(Number(stills), Number(video)); setEditing(false); }} style={btnSecondary}>Save</button>
            <button onClick={() => setEditing(false)} style={btnSecondary}>Cancel</button>
          </span>
        ) : (
          <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button>
        )}
      </td>
    </tr>
  );
}

function OvertimeRow({ canEdit, rateCard, onSave }: { canEdit: boolean; rateCard: NonNullable<RateCard>; onSave: (s: number, v: number) => void }) {
  const [editing, setEditing] = useState(false);
  const [stills, setStills] = useState(String(rateCard.overtime_rate_stills_paise / 100));
  const [video, setVideo] = useState(String(rateCard.overtime_rate_video_paise / 100));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 0", borderTop: "1px solid #DDD9D0" }}>
      <span style={{ font: "500 13px Inter", color: "#2A2120", minWidth: 160 }}>Overtime (per hour)</span>
      {editing ? (
        <>
          <MoneyInput value={stills} onChange={setStills} label="Stills" />
          <MoneyInput value={video} onChange={setVideo} label="Video" />
          <button onClick={() => { onSave(Number(stills), Number(video)); setEditing(false); }} style={btnSecondary}>Save</button>
          <button onClick={() => setEditing(false)} style={btnSecondary}>Cancel</button>
        </>
      ) : (
        <>
          <span style={{ font: "400 12.5px Inter", color: "#635B55" }}>Stills {formatINR(rateCard.overtime_rate_stills_paise)}/hr · Video {formatINR(rateCard.overtime_rate_video_paise)}/hr</span>
          {canEdit ? <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button> : null}
        </>
      )}
    </div>
  );
}

function MoneyInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
      {label ? <span style={{ font: "400 11px Inter", color: "#635B55" }}>{label}</span> : null}
      ₹<input value={value} onChange={(e) => onChange(e.target.value)} inputMode="decimal"
        style={{ width: 90, height: 28, padding: "0 6px", border: "1px solid #756A63", borderRadius: 4, fontSize: 13 }} />
    </span>
  );
}

function NewVersionForm({ current, currentTiers, onDone }: {
  current: NonNullable<RateCard>; currentTiers: Tier[]; onDone: () => void;
}) {
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [overtimeStills, setOvertimeStills] = useState(String(current.overtime_rate_stills_paise / 100));
  const [overtimeVideo, setOvertimeVideo] = useState(String(current.overtime_rate_video_paise / 100));
  const [rows, setRows] = useState(currentTiers.map((t) => ({ hours: t.hours, stills: String(t.rate_stills_paise / 100), video: String(t.rate_video_paise / 100) })));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateRow(i: number, patch: Partial<{ hours: string; stills: string; video: string }>) {
    setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...(patch.hours !== undefined ? { hours: Number(patch.hours) } : {}), ...(patch.stills !== undefined ? { stills: patch.stills } : {}), ...(patch.video !== undefined ? { video: patch.video } : {}) } : r)));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!effectiveFrom) return setError("Pick an effective date");
    setPending(true);
    const tiers: TierInput[] = rows.map((r) => ({ hours: r.hours, stillsRupees: Number(r.stills), videoRupees: Number(r.video) }));
    const r = await createRateCardVersion(effectiveFrom, Number(overtimeStills), Number(overtimeVideo), tiers, current.notes);
    setPending(false);
    if (r.error) return setError(r.error);
    onDone();
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
      <label style={{ display: "grid", gap: 6, font: "600 12px Inter", maxWidth: 220 }}>
        Effective from
        <input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} required
          style={{ height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14 }} />
      </label>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ textAlign: "left", background: "#EFEDE8" }}>
          {["Hours", "Stills (₹)", "Video (₹)"].map((h) => <th key={h} style={thStyle}>{h}</th>)}
        </tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} style={{ borderTop: "1px solid #DDD9D0" }}>
              <td style={tdStyle}>{r.hours} hrs</td>
              <td style={tdStyle}><MoneyInput value={r.stills} onChange={(v) => updateRow(i, { stills: v })} /></td>
              <td style={tdStyle}><MoneyInput value={r.video} onChange={(v) => updateRow(i, { video: v })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <MoneyInput label="Overtime — Stills/hr" value={overtimeStills} onChange={setOvertimeStills} />
        <MoneyInput label="Overtime — Video/hr" value={overtimeVideo} onChange={setOvertimeVideo} />
      </div>
      {error ? <Msg ok={false}>{error}</Msg> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : "Create new version"}</button>
      </div>
    </form>
  );
}

function AddOnsTab({ canEdit, addOns }: { canEdit: boolean; addOns: AddOn[] }) {
  const [list, setList] = useState(addOns);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function save(id: number, name: string, unit: string, rate: number, atActuals: boolean) {
    startTransition(async () => {
      const r = await updateAddOn(id, name, unit, rate, atActuals);
      if (r.error) return setMsg({ text: r.error, ok: false });
      setList((l) => l.map((a) => (a.id === id ? { ...a, name, unit, rate_paise: atActuals ? 0 : Math.round(rate * 100), at_actuals: atActuals } : a)));
    });
  }
  function toggle(id: number, active: boolean) {
    startTransition(async () => {
      const r = await setAddOnActive(id, active);
      if (r.error) setMsg({ text: r.error, ok: false });
      else setList((l) => l.map((a) => (a.id === id ? { ...a, active } : a)));
    });
  }
  function add(name: string, unit: string, rate: number, atActuals: boolean) {
    startTransition(async () => {
      const r = await createAddOn(name, unit, rate, atActuals);
      if (r.error) return setMsg({ text: r.error, ok: false });
      setList((l) => [...l, { id: -Date.now(), name, unit, rate_paise: atActuals ? 0 : Math.round(rate * 100), at_actuals: atActuals, active: true, sort_order: 999 }]);
      setAdding(false);
    });
  }

  return (
    <Card title="Add-on catalogue" subtitle="Extra crew, electricity, backdrops, props — each has a unit, rate and an “at actuals” option for items priced after the shoot (D8)">
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ textAlign: "left", background: "#EFEDE8" }}>
          {["Name", "Unit", "Rate", "Status", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}
        </tr></thead>
        <tbody>
          {list.map((a) => (
            <AddOnRow key={a.id} a={a} canEdit={canEdit} onSave={save} onToggle={toggle} />
          ))}
        </tbody>
      </table>
      {canEdit ? (
        adding ? (
          <AddOnForm onSave={add} onCancel={() => setAdding(false)} />
        ) : (
          <div style={{ marginTop: 12 }}><button onClick={() => setAdding(true)} style={btnPrimary}>Add item</button></div>
        )
      ) : null}
      {msg ? <div style={{ marginTop: 10 }}><Msg ok={msg.ok}>{msg.text}</Msg></div> : null}
      {pending ? <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>Saving…</span> : null}
    </Card>
  );
}

function AddOnRow({ a, canEdit, onSave, onToggle }: {
  a: AddOn; canEdit: boolean;
  onSave: (id: number, name: string, unit: string, rate: number, atActuals: boolean) => void;
  onToggle: (id: number, active: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(a.name);
  const [unit, setUnit] = useState(a.unit);
  const [rate, setRate] = useState(String(a.rate_paise / 100));
  const [atActuals, setAtActuals] = useState(a.at_actuals);

  if (editing) {
    return (
      <tr style={{ borderTop: "1px solid #DDD9D0" }}>
        <td style={tdStyle}><input value={name} onChange={(e) => setName(e.target.value)} style={inputSm} /></td>
        <td style={tdStyle}>
          <select value={unit} onChange={(e) => setUnit(e.target.value)} style={inputSm}>
            {Object.entries(UNIT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </td>
        <td style={tdStyle}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, font: "400 12px Inter" }}>
            <input type="checkbox" checked={atActuals} onChange={(e) => setAtActuals(e.target.checked)} /> At actuals
          </label>
          {!atActuals ? <div style={{ marginTop: 4 }}><MoneyInput value={rate} onChange={setRate} /></div> : null}
        </td>
        <td style={tdStyle}>{a.active ? "Active" : "Deactivated"}</td>
        <td style={tdStyle}>
          <span style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { onSave(a.id, name, unit, Number(rate), atActuals); setEditing(false); }} style={btnSecondary}>Save</button>
            <button onClick={() => setEditing(false)} style={btnSecondary}>Cancel</button>
          </span>
        </td>
      </tr>
    );
  }
  return (
    <tr style={{ borderTop: "1px solid #DDD9D0" }}>
      <td style={{ ...tdStyle, color: a.active ? "#2A2120" : "#9A938C", textDecoration: a.active ? "none" : "line-through" }}>{a.name}</td>
      <td style={tdStyle}>{UNIT_LABEL[a.unit] ?? a.unit}</td>
      <td style={tdStyle}>{a.at_actuals ? <span style={{ color: "#8A4B12" }}>At actuals</span> : formatINR(a.rate_paise)}</td>
      <td style={tdStyle}><span style={{ color: a.active ? "#1B5E3B" : "#9A938C" }}>{a.active ? "Active" : "Deactivated"}</span></td>
      <td style={tdStyle}>
        {canEdit ? (
          <span style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button>
            <button onClick={() => onToggle(a.id, !a.active)} style={btnSecondary}>{a.active ? "Deactivate" : "Reactivate"}</button>
          </span>
        ) : null}
      </td>
    </tr>
  );
}

function AddOnForm({ onSave, onCancel }: {
  onSave: (name: string, unit: string, rate: number, atActuals: boolean) => void; onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("flat");
  const [rate, setRate] = useState("0");
  const [atActuals, setAtActuals] = useState(true);
  return (
    <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
      <label style={labelStyle}>Name<input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} /></label>
      <label style={labelStyle}>Unit
        <select value={unit} onChange={(e) => setUnit(e.target.value)} style={inputStyle}>
          {Object.entries(UNIT_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label style={{ display: "flex", alignItems: "center", gap: 6, font: "500 12.5px Inter", height: 36 }}>
        <input type="checkbox" checked={atActuals} onChange={(e) => setAtActuals(e.target.checked)} /> At actuals
      </label>
      {!atActuals ? <MoneyInput value={rate} onChange={setRate} label="Rate" /> : null}
      <button onClick={() => name.trim() && onSave(name, unit, Number(rate), atActuals)} style={btnPrimary}>Save</button>
      <button onClick={onCancel} style={btnSecondary}>Cancel</button>
    </div>
  );
}

function DiscountsTab({ canEdit, templates }: { canEdit: boolean; templates: DiscountTemplate[] }) {
  const [list, setList] = useState(templates);
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [pending, startTransition] = useTransition();

  function save(id: number, name: string, percent: number, threshold: string) {
    startTransition(async () => {
      const r = await updateDiscountTemplate(id, name, percent, threshold);
      if (r.error) return setMsg({ text: r.error, ok: false });
      setList((l) => l.map((d) => (d.id === id ? { ...d, name, percent, threshold } : d)));
    });
  }
  function toggle(id: number, active: boolean) {
    startTransition(async () => {
      const r = await setDiscountTemplateActive(id, active);
      if (r.error) setMsg({ text: r.error, ok: false });
      else setList((l) => l.map((d) => (d.id === id ? { ...d, active } : d)));
    });
  }
  function add(name: string, percent: number, threshold: string) {
    startTransition(async () => {
      const r = await createDiscountTemplate(name, percent, threshold);
      if (r.error) return setMsg({ text: r.error, ok: false });
      setList((l) => [...l, { id: -Date.now(), name, percent, threshold, active: true, sort_order: 999 }]);
      setAdding(false);
    });
  }

  return (
    <Card title="Discount templates" subtitle="Applies to the package charge only, shown as its own line on the invoice. Founders fill these in when ready (D9) — any manual, ad-hoc discount still needs a typed reason at booking time (M2).">
      {list.length === 0 ? <p style={{ font: "400 12.5px Inter", color: "#635B55" }}>No templates yet.</p> : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead><tr style={{ textAlign: "left", background: "#EFEDE8" }}>
            {["Name", "Percent", "Threshold", "Status", ""].map((h) => <th key={h} style={thStyle}>{h}</th>)}
          </tr></thead>
          <tbody>
            {list.map((d) => <DiscountRow key={d.id} d={d} canEdit={canEdit} onSave={save} onToggle={toggle} />)}
          </tbody>
        </table>
      )}
      {canEdit ? (
        adding ? (
          <DiscountForm onSave={add} onCancel={() => setAdding(false)} />
        ) : (
          <div style={{ marginTop: 12 }}><button onClick={() => setAdding(true)} style={btnPrimary}>Add template</button></div>
        )
      ) : null}
      {msg ? <div style={{ marginTop: 10 }}><Msg ok={msg.ok}>{msg.text}</Msg></div> : null}
      {pending ? <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>Saving…</span> : null}
    </Card>
  );
}

function DiscountRow({ d, canEdit, onSave, onToggle }: {
  d: DiscountTemplate; canEdit: boolean;
  onSave: (id: number, name: string, percent: number, threshold: string) => void;
  onToggle: (id: number, active: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(d.name);
  const [percent, setPercent] = useState(String(d.percent));
  const [threshold, setThreshold] = useState(d.threshold);

  if (editing) {
    return (
      <tr style={{ borderTop: "1px solid #DDD9D0" }}>
        <td style={tdStyle}><input value={name} onChange={(e) => setName(e.target.value)} style={inputSm} /></td>
        <td style={tdStyle}><input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="decimal" style={{ ...inputSm, width: 60 }} />%</td>
        <td style={tdStyle}><input value={threshold} onChange={(e) => setThreshold(e.target.value)} style={inputSm} /></td>
        <td style={tdStyle}>{d.active ? "Active" : "Deactivated"}</td>
        <td style={tdStyle}>
          <span style={{ display: "flex", gap: 6 }}>
            <button onClick={() => { onSave(d.id, name, Number(percent), threshold); setEditing(false); }} style={btnSecondary}>Save</button>
            <button onClick={() => setEditing(false)} style={btnSecondary}>Cancel</button>
          </span>
        </td>
      </tr>
    );
  }
  return (
    <tr style={{ borderTop: "1px solid #DDD9D0" }}>
      <td style={{ ...tdStyle, color: d.active ? "#2A2120" : "#9A938C", textDecoration: d.active ? "none" : "line-through" }}>{d.name}</td>
      <td style={tdStyle}>{d.percent}%</td>
      <td style={tdStyle}>{d.threshold}</td>
      <td style={tdStyle}><span style={{ color: d.active ? "#1B5E3B" : "#9A938C" }}>{d.active ? "Active" : "Deactivated"}</span></td>
      <td style={tdStyle}>
        {canEdit ? (
          <span style={{ display: "flex", gap: 6 }}>
            <button onClick={() => setEditing(true)} style={btnSecondary}>Edit</button>
            <button onClick={() => onToggle(d.id, !d.active)} style={btnSecondary}>{d.active ? "Deactivate" : "Reactivate"}</button>
          </span>
        ) : null}
      </td>
    </tr>
  );
}

function DiscountForm({ onSave, onCancel }: {
  onSave: (name: string, percent: number, threshold: string) => void; onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [percent, setPercent] = useState("10");
  const [threshold, setThreshold] = useState("");
  return (
    <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
      <label style={labelStyle}>Name<input value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} /></label>
      <label style={labelStyle}>Percent<input value={percent} onChange={(e) => setPercent(e.target.value)} inputMode="decimal" style={{ ...inputStyle, width: 70 }} /></label>
      <label style={{ ...labelStyle, flex: 1, minWidth: 180 }}>Threshold (e.g. &quot;3+ completed bookings&quot;)
        <input value={threshold} onChange={(e) => setThreshold(e.target.value)} style={inputStyle} />
      </label>
      <button onClick={() => name.trim() && threshold.trim() && onSave(name, Number(percent), threshold)} style={btnPrimary}>Save</button>
      <button onClick={onCancel} style={btnSecondary}>Cancel</button>
    </div>
  );
}

function SetsTab({ canEdit, sets }: { canEdit: boolean; sets: SetRow[] }) {
  const [list, setList] = useState(sets);
  const [newName, setNewName] = useState("");
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  function add() {
    const name = newName.trim();
    if (!name) return;
    startTransition(async () => {
      const r = await createSet(name);
      if (r.error) return setMsg({ text: r.error, ok: false });
      setNewName("");
      setList((l) => [...l, { id: Math.random(), name, active: true, sort_order: 999 }]);
    });
  }
  function rename(id: number, name: string) {
    startTransition(async () => {
      const r = await renameSet(id, name);
      if (r.error) setMsg({ text: r.error, ok: false });
      else setList((l) => l.map((s) => (s.id === id ? { ...s, name } : s)));
    });
  }
  function toggle(id: number, active: boolean) {
    startTransition(async () => {
      const r = await setSetActive(id, active);
      if (r.error) setMsg({ text: r.error, ok: false });
      else setList((l) => l.map((s) => (s.id === id ? { ...s, active } : s)));
    });
  }

  return (
    <Card title="Sets and facilities" subtitle="Editable list — renaming/deactivating never affects availability or pricing already quoted (ST-03)">
      <div style={{ display: "grid", gap: 8 }}>
        {list.map((s) => (
          <SetRowItem key={s.id} s={s} canEdit={canEdit} onRename={rename} onToggle={toggle} />
        ))}
      </div>
      {canEdit ? (
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="New set name"
            style={{ flex: 1, height: 36, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, fontSize: 14 }} />
          <button onClick={add} disabled={pending} style={btnPrimary}>Add set</button>
        </div>
      ) : null}
      {msg ? <div style={{ marginTop: 10 }}><Msg ok={msg.ok}>{msg.text}</Msg></div> : null}
    </Card>
  );
}

function SetRowItem({ s, canEdit, onRename, onToggle }: {
  s: SetRow; canEdit: boolean; onRename: (id: number, name: string) => void; onToggle: (id: number, active: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(s.name);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid #EFEDE8" }}>
      {editing ? (
        <input value={value} onChange={(e) => setValue(e.target.value)} style={{ flex: 1, height: 32, padding: "0 8px", border: "1px solid #756A63", borderRadius: 4, fontSize: 13 }} />
      ) : (
        <span style={{ flex: 1, font: "500 13px Inter", color: s.active ? "#2A2120" : "#9A938C", textDecoration: s.active ? "none" : "line-through" }}>{s.name}</span>
      )}
      {canEdit ? (
        <>
          {editing ? (
            <>
              <button onClick={() => { onRename(s.id, value); setEditing(false); }} style={btnSecondary}>Save</button>
              <button onClick={() => { setValue(s.name); setEditing(false); }} style={btnSecondary}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setEditing(true)} style={btnSecondary}>Rename</button>
          )}
          <button onClick={() => onToggle(s.id, !s.active)} style={btnSecondary}>{s.active ? "Deactivate" : "Reactivate"}</button>
        </>
      ) : (
        <span style={{ font: "400 11.5px Inter", color: s.active ? "#1B5E3B" : "#9A938C" }}>{s.active ? "Active" : "Deactivated"}</span>
      )}
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#FFFFFF" }}>
      <h2 style={{ font: "600 14px Inter", color: "#2A2120", margin: "0 0 2px" }}>{title}</h2>
      {subtitle ? <p style={{ font: "400 11.5px Inter", color: "#635B55", margin: "0 0 12px" }}>{subtitle}</p> : <div style={{ marginBottom: 10 }} />}
      {children}
    </section>
  );
}

function Field({ label, name, defaultValue, placeholder, disabled }: {
  label: string; name: string; defaultValue: string; placeholder?: string; disabled?: boolean;
}) {
  return (
    <label style={{ display: "grid", gap: 6, font: "600 12px Inter" }}>
      {label}
      <input name={name} defaultValue={defaultValue} placeholder={placeholder} disabled={disabled}
        style={{ height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: disabled ? "#F7F6F3" : "#fff" }} />
    </label>
  );
}

function Banner({ tone, children }: { tone: "warn" | "danger"; children: React.ReactNode }) {
  const colors = tone === "danger" ? { bg: "#F9E3DF", ink: "#8A2A20" } : { bg: "#FDF4D4", ink: "#8A4B12" };
  return <div style={{ padding: "10px 14px", borderRadius: 8, background: colors.bg, color: colors.ink, font: "400 12.5px Inter" }}>{children}</div>;
}

function Msg({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return <p role={ok ? undefined : "alert"} style={{ font: "500 12.5px Inter", color: ok ? "#1B5E3B" : "#8A2A20", margin: 0 }}>{children}</p>;
}

const thStyle: React.CSSProperties = { padding: "8px 10px", font: "600 11px Inter", color: "#635B55", textTransform: "uppercase" };
const tdStyle: React.CSSProperties = { padding: "8px 10px" };
const btnPrimary: React.CSSProperties = { height: 36, padding: "0 16px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 13px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 28, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 11.5px Inter", cursor: "pointer" };
const pillToggle: React.CSSProperties = { height: 28, padding: "0 12px", border: "1px solid #DDD9D0", borderRadius: 999, font: "600 12px Inter" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12.5px Inter", color: "inherit", textDecoration: "underline", cursor: "pointer" };
const labelStyle: React.CSSProperties = { display: "grid", gap: 6, font: "600 12px Inter" };
const inputStyle: React.CSSProperties = { height: 36, fontSize: 14, padding: "0 10px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const inputSm: React.CSSProperties = { height: 28, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 4, width: 140 };
