// Golden test table — asserts the exact numbers in docs/GOLDEN-TESTS.md (G1-G5, G7 partial).
// Every amount is integer paise. If the CA corrects a number, change GOLDEN-TESTS.md and these
// fixtures together — never the pricing code ad-hoc. (CLAUDE.md rule 8)
import { describe, it, expect } from "vitest";
import { rupees, formatINR, roundToRupee } from "../src/lib/money";
import { pricingBreakdown, overtimeBlocks, overtimeCharge, isValidDocNumber } from "../src/lib/pricing";
import { gstOn, placeOfSupplyState } from "../src/lib/gst";
import { isValidGstin, isValidPan, panFromGstin, panMatchesGstin, maskPan } from "../src/lib/gstin";

const MAHARASHTRA = "27";
const base = { rule: "by_client_state" as const, studioState: MAHARASHTRA };
const mhGstin = "27ABCDE1234F1Z5";

describe("G1 — pricing breakdown (PRD §13 worked example)", () => {
  const caseA = pricingBreakdown({
    packageCharge: rupees(40000), addons: rupees(5000), discount: rupees(4000),
    overtime: 0, clientGstin: mhGstin, ...base,
  });
  it("case A taxable / GST / total", () => {
    expect(caseA.taxable).toBe(rupees(41000));
    expect(caseA.gst.cgst).toBe(rupees(3690));
    expect(caseA.gst.sgst).toBe(rupees(3690));
    expect(caseA.gst.igst).toBe(0);
    expect(caseA.total).toBe(rupees(48380));
  });
  it("case A advance = 50% (taxable 20,500 + GST 3,690)", () => {
    expect(caseA.advance.taxable).toBe(rupees(20500));
    expect(caseA.advance.gst).toBe(rupees(3690));
    expect(caseA.advance.total).toBe(rupees(24190));
  });
  it("case B with 80-min overtime: taxable 47,000, total 55,460, balance 31,270", () => {
    const b = pricingBreakdown({
      packageCharge: rupees(40000), addons: rupees(5000), discount: rupees(4000),
      overtime: rupees(6000), clientGstin: mhGstin, ...base,
    });
    expect(b.taxable).toBe(rupees(47000));
    expect(b.gst.total).toBe(rupees(8460));
    expect(b.total).toBe(rupees(55460));
    expect(b.total - caseA.advance.total).toBe(rupees(31270));
  });
});

describe("G2 — overtime rounding (must produce exactly ₹7,080)", () => {
  const rule = { graceMinutes: 10, blockMinutes: 30, hourlyRate: rupees(4000) }; // V+S
  it("80 min -> 3 blocks -> 6,000 + GST 1,080 = 7,080", () => {
    expect(overtimeBlocks(80, rule)).toBe(3);
    const charge = overtimeCharge(80, rule);
    expect(charge).toBe(rupees(6000));
    const gst = gstOn(charge, { clientGstin: mhGstin, ...base });
    expect(charge + gst.total).toBe(rupees(7080));
  });
  it("edges: 10 min free; 11 min -> 1 block; 41 min -> 2 blocks", () => {
    expect(overtimeCharge(10, rule)).toBe(0);
    expect(overtimeCharge(11, rule)).toBe(rupees(2000));
    expect(overtimeCharge(41, rule)).toBe(rupees(4000));
  });
});

describe("G3 — GST split by place of supply (rule is a setting)", () => {
  it("Maharashtra GSTIN -> CGST+SGST", () => {
    const s = gstOn(rupees(41000), { clientGstin: mhGstin, ...base });
    expect(s.mode).toBe("intra");
    expect(s.cgst + s.sgst).toBe(rupees(7380));
  });
  it("Karnataka GSTIN -> IGST 18%", () => {
    const s = gstOn(rupees(41000), { clientGstin: "29ABCDE1234F1Z5", ...base });
    expect(s.mode).toBe("inter");
    expect(s.igst).toBe(rupees(7380));
    expect(s.cgst).toBe(0);
  });
  it("no GSTIN -> defaults to studio state (intra)", () => {
    expect(placeOfSupplyState({ clientGstin: null, rule: "by_client_state", studioState: MAHARASHTRA })).toBe(MAHARASHTRA);
  });
  it("'always studio state' setting forces intra regardless of client", () => {
    const s = gstOn(rupees(10000), { clientGstin: "29ABCDE1234F1Z5", rule: "always_studio_state", studioState: MAHARASHTRA });
    expect(s.mode).toBe("intra");
  });
});

describe("G4 — rounding and Indian formats", () => {
  it("lakh/crore grouping", () => {
    expect(formatINR(12834000)).toBe("₹1,28,340.00");
    expect(formatINR(rupees(55460))).toBe("₹55,460.00");
    expect(formatINR(rupees(12345678.9))).toBe("₹1,23,45,678.90");
  });
  it("total rounds to the nearest rupee, half-up (CA to confirm)", () => {
    expect(roundToRupee(4838049)).toBe(4838000);
    expect(roundToRupee(4838050)).toBe(4838100);
  });
});

describe("G5 — document numbering shape", () => {
  it("valid shapes", () => {
    for (const n of ["UCS/26-27/0001", "PF/26-27/0012", "RV/26-27/0008", "CN/26-27/0001", "RF/26-27/0001"]) {
      expect(isValidDocNumber(n)).toBe(true);
      expect(n.length).toBeLessThanOrEqual(16);
    }
  });
  it("invalid shapes", () => {
    for (const n of ["UCS/2026-27/0001", "ucs/26-27/0001", "UCS/26-27/1", "UCS-26-27-0001"]) {
      expect(isValidDocNumber(n)).toBe(false);
    }
  });
});

describe("GSTIN / PAN (BK-10, AU-06)", () => {
  it("validates and embeds", () => {
    expect(isValidGstin(mhGstin)).toBe(true);
    expect(isValidPan("ABCDE1234F")).toBe(true);
    expect(panFromGstin(mhGstin)).toBe("ABCDE1234F");
    expect(panMatchesGstin("ABCDE1234F", mhGstin)).toBe(true);
    expect(panMatchesGstin("ABCDE1234G", mhGstin)).toBe(false);
  });
  it("masks for 'masked' visibility", () => {
    expect(maskPan("ABCDE1234F")).toBe("ABCDE****F");
  });
});
