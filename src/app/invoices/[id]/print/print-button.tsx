"use client";

export function PrintButton() {
  return (
    <div className="no-print" style={{ marginBottom: 20, display: "flex", justifyContent: "flex-end" }}>
      <button onClick={() => window.print()} style={{ height: 36, padding: "0 16px", border: "1px solid #756A63", borderRadius: 6, background: "#fff", font: "600 13px Inter, sans-serif", cursor: "pointer" }}>
        Print / Save as PDF
      </button>
    </div>
  );
}
