// Billing documents (CLAUDE.md rule 8: tests before code for money). Checks advanceInvoiceLines/
// finalInvoiceLines against the PRD §13 worked example verbatim, and amountInWords against the
// Rule 46 "amount in words" requirement.
import { describe, it, expect } from "vitest";
import { advanceInvoiceLines, finalInvoiceLines, amountInWords, type PricingSnapshot } from "../src/lib/invoice";
import { rupees } from "../src/lib/money";

// PRD §13 table: package 40,000 + add-ons 5,000 − 10% discount (4,000) = taxable 41,000;
// GST 18% intra = 7,380 (CGST 3,690 + SGST 3,690); total 48,380; advance 50% = 24,190
// (taxable 20,500 + GST 3,690). Final stage adds overtime 6,000 -> taxable 47,000, GST 8,460
// (CGST 4,230 + SGST 4,230), total 55,460; less advance 24,190 -> balance due 31,270.
const snapshot: PricingSnapshot = {
  package_charge_paise: rupees(40000),
  addons_total_paise: rupees(5000),
  discount_paise: rupees(4000),
  discount_label: "Repeat client",
  taxable_paise: rupees(41000),
  gst: { mode: "intra", cgst: rupees(3690), sgst: rupees(3690), igst: 0, total: rupees(7380) },
  total_paise: rupees(48380),
  advance_percent: 50,
  advance_paise: rupees(24190),
  overtime_rate_stills_paise: rupees(2000),
  overtime_rate_video_paise: rupees(3000),
};

describe("advanceInvoiceLines — PRD §13 worked example", () => {
  it("is 50% of the estimate: taxable 20,500 + GST 3,690 = 24,190", () => {
    const r = advanceInvoiceLines(snapshot);
    expect(r.taxablePaise).toBe(rupees(20500));
    expect(r.gst.cgst).toBe(rupees(1845));
    expect(r.gst.sgst).toBe(rupees(1845));
    expect(r.gst.total).toBe(rupees(3690));
    expect(r.totalPaise).toBe(rupees(24190));
  });
});

describe("finalInvoiceLines — PRD §13 worked example", () => {
  it("adds overtime, recomputes GST, deducts the issued advance -> balance due 31,270", () => {
    const r = finalInvoiceLines({
      snapshot, overtimePaise: rupees(6000), lessAdvancePaise: rupees(24190),
      clientGstin: null, taxRule: "always_studio_state", studioState: "27", gstPercent: 18,
    });
    expect(r.taxablePaise).toBe(rupees(47000));
    expect(r.gst.total).toBe(rupees(8460));
    expect(r.gst.cgst).toBe(rupees(4230));
    expect(r.totalPaise).toBe(rupees(31270));
  });
  it("falls back cleanly when overtime is zero (shoot ended on time, or timer never ran)", () => {
    const r = finalInvoiceLines({
      snapshot, overtimePaise: 0, lessAdvancePaise: rupees(24190),
      clientGstin: null, taxRule: "always_studio_state", studioState: "27", gstPercent: 18,
    });
    expect(r.taxablePaise).toBe(rupees(41000));
    expect(r.totalPaise).toBe(rupees(48380) - rupees(24190));
  });
});

describe("amountInWords", () => {
  it("zero", () => expect(amountInWords(0)).toBe("Zero Rupees only"));
  it("under a hundred", () => expect(amountInWords(rupees(42))).toBe("Rupees Forty Two only"));
  it("thousands", () => expect(amountInWords(rupees(48380))).toBe("Rupees Forty Eight Thousand Three Hundred Eighty only"));
  it("lakhs", () => expect(amountInWords(rupees(305000))).toBe("Rupees Three Lakh Five Thousand only"));
  it("crores", () => expect(amountInWords(rupees(12345678))).toBe("Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight only"));
  it("rounds paise to the nearest rupee", () => expect(amountInWords(rupees(100) + 50)).toBe("Rupees One Hundred One only"));
});
