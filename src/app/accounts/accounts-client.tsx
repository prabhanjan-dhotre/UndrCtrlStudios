"use client";
// Accounts dashboard: P&L overview with a lightweight CSS bar chart (no charting library exists
// in this app), expenses, ageing, and CSV exports for the CA (AC-05).
import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { createExpense, updateExpense, confirmExpense, deactivateExpense, type ExpenseFormState } from "./actions";
import { formatINR } from "@/lib/money";
import { fmtDateIST } from "@/lib/booking-ui";

type MonthRow = { month: string; invoicedPaise: number; receivedPaise: number; expensePaise: number };
type AgeingRow = { id: number; doc_number: string | null; bookingNo: string | null; clientLabel: string; ageDays: number; bucket: string; balance: number };
type ExpenseRow = {
  id: number; expense_date: string; category: string; payee: string; amount_paise: number; gst_paise: number;
  payment_mode: string; is_capital: boolean; confirmed: boolean; bill_note: string | null;
};
const MODE_LABEL: Record<string, string> = { cash: "Cash", upi: "UPI", bank_transfer: "Bank transfer", card: "Card", cheque: "Cheque" };

export function AccountsClient({ monthly, gstCollectedPaise, gstPaidPaise, ageing, expenses, categories, canCreate, canUpdate }: {
  monthly: MonthRow[]; gstCollectedPaise: number; gstPaidPaise: number; ageing: AgeingRow[];
  expenses: ExpenseRow[]; categories: string[]; canCreate: boolean; canUpdate: boolean;
}) {
  const [tab, setTab] = useState<"overview" | "expenses" | "ageing" | "exports">("overview");
  const totalInvoiced = monthly.reduce((s, m) => s + m.invoicedPaise, 0);
  const totalReceived = monthly.reduce((s, m) => s + m.receivedPaise, 0);
  const totalExpenses = monthly.reduce((s, m) => s + m.expensePaise, 0);

  return (
    <main style={{ padding: 16, maxWidth: 1000, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/home" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Home</Link>
      <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: "10px 0 16px" }}>Accounts</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <TabButton active={tab === "overview"} onClick={() => setTab("overview")}>Overview</TabButton>
        <TabButton active={tab === "expenses"} onClick={() => setTab("expenses")}>Expenses ({expenses.length})</TabButton>
        <TabButton active={tab === "ageing"} onClick={() => setTab("ageing")}>Ageing ({ageing.length})</TabButton>
        <TabButton active={tab === "exports"} onClick={() => setTab("exports")}>Exports</TabButton>
      </div>

      {tab === "overview" ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
            <StatCard label="Invoiced (12mo)" value={formatINR(totalInvoiced)} hint="taxable value, excl. GST" />
            <StatCard label="Received (12mo)" value={formatINR(totalReceived)} hint="cash + TDS, cleared" accent />
            <StatCard label="Expenses (12mo)" value={formatINR(totalExpenses)} hint="excludes capital purchases" />
          </div>
          <Section title="Monthly P&L — invoiced vs received vs expenses">
            <BarChart monthly={monthly} />
          </Section>
          <Section title="GST summary (estimate for the CA)">
            <Row label="GST collected (on issued invoices)" value={formatINR(gstCollectedPaise)} />
            <Row label="GST paid (on confirmed-ish expenses)" value={formatINR(gstPaidPaise)} />
            <Row label="Net GST position" value={formatINR(gstCollectedPaise - gstPaidPaise)} strong />
          </Section>
        </>
      ) : null}

      {tab === "expenses" ? <ExpensesTab expenses={expenses} categories={categories} canCreate={canCreate} canUpdate={canUpdate} /> : null}
      {tab === "ageing" ? <AgeingTab ageing={ageing} /> : null}
      {tab === "exports" ? <ExportsTab /> : null}
    </main>
  );
}

function BarChart({ monthly }: { monthly: MonthRow[] }) {
  const max = Math.max(1, ...monthly.map((m) => Math.max(m.invoicedPaise, m.receivedPaise, m.expensePaise)));
  return (
    <div>
      <div style={{ display: "flex", gap: 10, marginBottom: 8, font: "500 11px Inter" }}>
        <LegendDot color="#836536" label="Invoiced" />
        <LegendDot color="#1B5E3B" label="Received" />
        <LegendDot color="#8A2A20" label="Expenses" />
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "flex-end", height: 160, overflowX: "auto", paddingBottom: 4 }}>
        {monthly.map((m) => (
          <div key={m.month} style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 54 }}>
            <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: 130 }}>
              <Bar heightPx={130 * (m.invoicedPaise / max)} color="#836536" title={formatINR(m.invoicedPaise)} />
              <Bar heightPx={130 * (m.receivedPaise / max)} color="#1B5E3B" title={formatINR(m.receivedPaise)} />
              <Bar heightPx={130 * (m.expensePaise / max)} color="#8A2A20" title={formatINR(m.expensePaise)} />
            </div>
            <div style={{ font: "500 10px Inter", color: "#635B55", marginTop: 4 }}>{m.month.slice(5)}/{m.month.slice(2, 4)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
function Bar({ heightPx, color, title }: { heightPx: number; color: string; title: string }) {
  return <div title={title} style={{ width: 12, height: Math.max(2, heightPx), background: color, borderRadius: "2px 2px 0 0" }} />;
}
function LegendDot({ color, label }: { color: string; label: string }) {
  return <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#635B55" }}><span style={{ width: 8, height: 8, borderRadius: 4, background: color, display: "inline-block" }} />{label}</span>;
}

function AgeingTab({ ageing }: { ageing: AgeingRow[] }) {
  const buckets = ["0-7", "8-30", "31-60", "60+"];
  return (
    <Section title="Outstanding invoices by age">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 14 }}>
        {buckets.map((b) => {
          const sum = ageing.filter((a) => a.bucket === b).reduce((s, a) => s + a.balance, 0);
          return <StatCard key={b} label={`${b} days`} value={formatINR(sum)} hint={`${ageing.filter((a) => a.bucket === b).length} invoice(s)`} />;
        })}
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {ageing.map((a) => (
          <Link key={a.id} href={`/invoices/${a.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", font: "400 13px Inter" }}>
            <code style={{ minWidth: 100 }}>{a.doc_number}</code>
            <span style={{ flex: 1 }}>{a.clientLabel}</span>
            <span style={{ color: "#635B55" }}>{a.ageDays}d ({a.bucket})</span>
            <span style={{ fontWeight: 600, minWidth: 90, textAlign: "right" }}>{formatINR(a.balance)}</span>
          </Link>
        ))}
        {ageing.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>Nothing outstanding.</p> : null}
      </div>
    </Section>
  );
}

function ExportsTab() {
  return (
    <Section title="Exports for the CA (CSV)">
      <div style={{ display: "grid", gap: 8 }}>
        <a href="/accounts/export/gst-register" style={btnSecondary as React.CSSProperties}>GST sales register</a>
        <a href="/accounts/export/ageing" style={btnSecondary as React.CSSProperties}>Ageing list of unpaid invoices</a>
        <a href="/accounts/export/expenses" style={btnSecondary as React.CSSProperties}>Expense register</a>
      </div>
      <p style={{ font: "400 11.5px Inter", color: "#635B55", marginTop: 10 }}>CSV opens directly in Excel. No PDF export exists yet — these cover AC-05.</p>
    </Section>
  );
}

const initialExpenseState: ExpenseFormState = {};

function ExpensesTab({ expenses, categories, canCreate, canUpdate }: { expenses: ExpenseRow[]; categories: string[]; canCreate: boolean; canUpdate: boolean }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function doConfirm(id: number) {
    const r = await confirmExpense(id);
    if (r.error) setMsg(r.error);
  }
  async function doDeactivate(id: number) {
    const r = await deactivateExpense(id);
    if (r.error) setMsg(r.error);
  }

  return (
    <Section title="Expenses" right={canCreate ? <button onClick={() => setShowForm((v) => !v)} style={btnSecondary}>{showForm ? "Close" : "New expense"}</button> : null}>
      {msg ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20" }}>{msg}</p> : null}
      {showForm ? <ExpenseForm categories={categories} onSaved={() => setShowForm(false)} /> : null}

      <div style={{ display: "grid", gap: 6, marginTop: 10 }}>
        {expenses.map((e) => (
          <div key={e.id} style={{ border: "1px solid #DDD9D0", borderRadius: 8, padding: "8px 10px" }}>
            {editing === e.id ? (
              <ExpenseForm categories={categories} expense={e} onSaved={() => setEditing(null)} onCancel={() => setEditing(null)} />
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, font: "400 13px Inter" }}>
                <span style={{ minWidth: 90 }}>{fmtDateIST(e.expense_date)}</span>
                <span style={{ minWidth: 140 }}>{e.category}</span>
                <span style={{ flex: 1 }}>{e.payee}</span>
                <span style={{ fontWeight: 600 }}>{formatINR(e.amount_paise)}</span>
                {e.is_capital ? <Badge color="#4A3A86" bg="#E4DEF5">Capital</Badge> : null}
                <Badge color={e.confirmed ? "#1B5E3B" : "#8A4B12"} bg={e.confirmed ? "#D6ECDF" : "#F7E3C9"}>{e.confirmed ? "Confirmed" : "Unconfirmed"}</Badge>
                {canUpdate && !e.confirmed ? <button onClick={() => doConfirm(e.id)} style={linkBtn}>Confirm</button> : null}
                {canUpdate && !e.confirmed ? <button onClick={() => setEditing(e.id)} style={linkBtn}>Edit</button> : null}
                {canUpdate ? <button onClick={() => doDeactivate(e.id)} style={{ ...linkBtn, color: "#8A2A20" }}>Deactivate</button> : null}
              </div>
            )}
          </div>
        ))}
        {expenses.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No expenses recorded yet.</p> : null}
      </div>
    </Section>
  );
}

function ExpenseForm({ categories, expense, onSaved, onCancel }: {
  categories: string[]; expense?: ExpenseRow; onSaved: () => void; onCancel?: () => void;
}) {
  const bound = expense
    ? async (_prev: ExpenseFormState, formData: FormData) => updateExpense(expense.id, formData)
    : createExpense;
  const [state, formAction, pending] = useActionState(bound, initialExpenseState);

  useEffect(() => { if (state.ok) onSaved(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state.ok]);

  return (
    <form action={formAction} style={{ display: "grid", gap: 8, border: "1px solid #DDD9D0", borderRadius: 8, padding: 12, marginTop: 10, background: "#F7F6F3" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        <Field label="Date" name="expense_date" type="date" defaultValue={expense?.expense_date ?? new Date().toISOString().slice(0, 10)} required />
        <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Category
          <select name="category" defaultValue={expense?.category ?? categories[0] ?? ""} style={inputStyle}>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <Field label="Payee" name="payee" defaultValue={expense?.payee ?? ""} required />
        <Field label="Amount (₹)" name="amount_rupees" type="number" defaultValue={expense ? String(expense.amount_paise / 100) : ""} required />
        <Field label="GST (₹, optional)" name="gst_rupees" type="number" defaultValue={expense ? String(expense.gst_paise / 100) : ""} />
        <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>Payment mode
          <select name="payment_mode" defaultValue={expense?.payment_mode ?? "cash"} style={inputStyle}>
            {Object.entries(MODE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <label style={{ display: "flex", alignItems: "center", gap: 8, font: "400 13px Inter" }}>
        <input type="checkbox" name="is_capital" defaultChecked={expense?.is_capital} /> Capital purchase (kept out of the monthly P&L)
      </label>
      <input name="bill_note" placeholder="Bill note (optional — no file upload yet)" defaultValue={expense?.bill_note ?? ""} style={inputStyle} />
      {state.error ? <p role="alert" style={{ font: "500 12.5px Inter", color: "#8A2A20", margin: 0 }}>{state.error}</p> : null}
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={pending} style={btnPrimary}>{pending ? "Saving…" : expense ? "Save changes" : "Create expense"}</button>
        {onCancel ? <button type="button" onClick={onCancel} style={btnSecondary}>Cancel</button> : null}
      </div>
    </form>
  );
}

function Field({ label, name, type = "text", defaultValue, required }: { label: string; name: string; type?: string; defaultValue?: string; required?: boolean }) {
  return <label style={{ display: "grid", gap: 4, font: "600 11.5px Inter" }}>{label}<input name={name} type={type} defaultValue={defaultValue} required={required} style={inputStyle} /></label>;
}
function Badge({ color, bg, children }: { color: string; bg: string; children: React.ReactNode }) {
  return <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: bg, color, font: "600 11px Inter" }}>{children}</span>;
}
function StatCard({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 14, background: "#fff" }}>
      <div style={{ font: "600 11px Inter", color: "#635B55", textTransform: "uppercase" }}>{label}</div>
      <div style={{ font: "700 20px Inter", color: accent ? "#1B5E3B" : "#2A2120", marginTop: 2 }}>{value}</div>
      {hint ? <div style={{ font: "400 11px Inter", color: "#8A8378", marginTop: 2 }}>{hint}</div> : null}
    </div>
  );
}
function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div style={{ display: "flex", justifyContent: "space-between", font: strong ? "600 13px Inter" : "400 13px Inter", padding: "3px 0" }}><span>{label}</span><span>{value}</span></div>;
}
function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} style={{
      height: 34, padding: "0 14px", border: "1px solid " + (active ? "#F8D04A" : "#DDD9D0"), borderRadius: 999,
      background: active ? "#F8D04A" : "#fff", color: active ? "#442C2C" : "#2A2120", font: "600 12.5px Inter", cursor: "pointer",
    }}>{children}</button>
  );
}
function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: 0 }}>{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const inputStyle: React.CSSProperties = { height: 34, fontSize: 13, padding: "0 8px", border: "1px solid #756A63", borderRadius: 6, background: "#fff" };
const btnPrimary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #F8D04A", borderRadius: 6, background: "#F8D04A", color: "#442C2C", font: "600 12.5px Inter", cursor: "pointer" };
const btnSecondary: React.CSSProperties = { height: 34, padding: "0 14px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", color: "#2A2120", font: "600 12.5px Inter", cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center" };
const linkBtn: React.CSSProperties = { background: "none", border: "none", padding: 0, font: "600 12px Inter", color: "#836536", textDecoration: "underline", cursor: "pointer" };
