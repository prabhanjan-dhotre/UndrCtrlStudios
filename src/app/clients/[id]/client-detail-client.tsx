"use client";
// Client detail: info + booking history + invoice history tabs.
import { useState } from "react";
import Link from "next/link";
import { STATUS_LABEL, STATUS_COLOR, SHOOT_TYPE_LABEL, fmtDateIST, fmtTimeIST } from "@/lib/booking-ui";
import { formatINR } from "@/lib/money";

const TYPE_LABEL: Record<string, string> = {
  company_gst: "Company with GST", company_no_gst: "Company without GST", individual: "Individual",
};
const DOC_TYPE_LABEL: Record<string, string> = {
  proforma: "Advance Invoice", receipt_voucher: "Advance Receipt", tax_invoice: "Final Tax Invoice",
  credit_note: "Credit Note", refund_voucher: "Refund Voucher",
};

type Client = {
  id: number; client_type: string; company_name: string | null; contact_name: string; mobile: string;
  email: string | null; address: string | null; pan: string | null; gstin: string | null; active: boolean;
  panMasked: boolean; panHidden: boolean;
};
type BookingRow = { id: number; booking_no: string; status: string; shoot_type: string; starts_at: string; ends_at: string };
type DocRow = { id: number; doc_type: string; status: string; doc_number: string | null; total_paise: number; issued_at: string | null; created_at: string };

export function ClientDetailClient({ client, bookings, documents }: { client: Client; bookings: BookingRow[]; documents: DocRow[] }) {
  const [tab, setTab] = useState<"bookings" | "invoices">("bookings");
  const lifetimeBilled = documents.filter((d) => d.status === "issued" && (d.doc_type === "tax_invoice" || d.doc_type === "proforma")).reduce((s, d) => s + d.total_paise, 0);

  return (
    <main style={{ padding: 16, maxWidth: 820, margin: "0 auto", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Link href="/clients" style={{ font: "500 12.5px Inter", color: "#836536" }}>← Clients</Link>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "10px 0 16px", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ font: "600 20px Inter", color: "#2A2120", margin: 0 }}>{client.company_name ?? client.contact_name}</h1>
          <p style={{ font: "400 13px Inter", color: "#635B55", margin: "2px 0 0" }}>{client.contact_name} · {client.mobile}</p>
        </div>
        <span style={{ color: client.active ? "#1B5E3B" : "#8A2A20", fontWeight: 600, font: "600 12.5px Inter" }}>{client.active ? "Active" : "Deactivated"}</span>
      </div>

      <Section title="Details">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, font: "400 13px Inter", color: "#2A2120" }}>
          <Row label="Type" value={TYPE_LABEL[client.client_type] ?? client.client_type} />
          <Row label="Email" value={client.email ?? "—"} />
          <Row label="Address" value={client.address ?? "—"} />
          <Row label="GSTIN" value={client.gstin ?? "—"} />
          <Row label="PAN" value={client.panHidden ? "—" : client.pan ?? "—"} />
          <Row label="Lifetime billed" value={formatINR(lifetimeBilled)} />
        </div>
      </Section>

      <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
        <TabButton active={tab === "bookings"} onClick={() => setTab("bookings")}>Bookings ({bookings.length})</TabButton>
        <TabButton active={tab === "invoices"} onClick={() => setTab("invoices")}>Invoices ({documents.length})</TabButton>
      </div>

      {tab === "bookings" ? (
        <div style={{ display: "grid", gap: 8 }}>
          {bookings.map((b) => {
            const c = STATUS_COLOR[b.status] ?? STATUS_COLOR.enquiry;
            return (
              <Link key={b.id} href={`/bookings/${b.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
                <code style={{ minWidth: 110 }}>{b.booking_no}</code>
                <span style={{ font: "500 12.5px Inter", flex: 1 }}>{fmtDateIST(b.starts_at)}, {fmtTimeIST(b.starts_at)}–{fmtTimeIST(b.ends_at)}</span>
                <span style={{ font: "400 11.5px Inter", color: "#635B55" }}>{SHOOT_TYPE_LABEL[b.shoot_type] ?? b.shoot_type}</span>
                <span style={{ display: "inline-flex", alignItems: "center", height: 20, padding: "0 8px", borderRadius: 999, background: c.bg, color: c.ink, font: "600 11px Inter" }}>{STATUS_LABEL[b.status] ?? b.status}</span>
              </Link>
            );
          })}
          {bookings.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No bookings yet.</p> : null}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          {documents.map((d) => (
            <Link key={d.id} href={`/invoices/${d.id}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", border: "1px solid #DDD9D0", borderRadius: 8, textDecoration: "none", color: "inherit", background: "#fff" }}>
              <span style={{ font: "500 12.5px Inter", flex: 1 }}>{DOC_TYPE_LABEL[d.doc_type] ?? d.doc_type}</span>
              {d.doc_number ? <code>{d.doc_number}</code> : <span style={{ color: "#8A4B12", font: "500 11.5px Inter" }}>Draft</span>}
              <span style={{ fontWeight: 600, minWidth: 90, textAlign: "right" }}>{formatINR(d.total_paise)}</span>
            </Link>
          ))}
          {documents.length === 0 ? <p style={{ font: "400 13px Inter", color: "#635B55" }}>No invoices yet.</p> : null}
        </div>
      )}
    </main>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} style={{
      height: 34, padding: "0 14px", border: "1px solid " + (active ? "#F8D04A" : "#DDD9D0"), borderRadius: 999,
      background: active ? "#F8D04A" : "#fff", color: active ? "#442C2C" : "#2A2120", font: "600 12.5px Inter", cursor: "pointer",
    }}>{children}</button>
  );
}
function Row({ label, value }: { label: string; value: string }) {
  return <div><span style={{ color: "#635B55", font: "600 11px Inter", textTransform: "uppercase" }}>{label}</span><div>{value}</div></div>;
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section style={{ border: "1px solid #DDD9D0", borderRadius: 10, padding: 16, background: "#fff", marginBottom: 14 }}>
      <h2 style={{ font: "600 13px Inter", color: "#635B55", textTransform: "uppercase", letterSpacing: "0.03em", margin: "0 0 8px" }}>{title}</h2>
      {children}
    </section>
  );
}
