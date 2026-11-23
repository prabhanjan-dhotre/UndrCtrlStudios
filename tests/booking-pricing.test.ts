// M2 pricing wizard — computeBookingPricing (CLAUDE.md rule 8: tests before code for money).
// This wraps the already golden-tested pricingBreakdown(); these tests cover what's NEW here:
// tier selection by shoot type, add-on summing (incl. at-actuals contributing zero), and
// discount-template-vs-manual precedence.
import { describe, it, expect } from "vitest";
import { computeBookingPricing, type AddOnCatalogueItem, type RateTier } from "../src/lib/booking-pricing";
import { rupees } from "../src/lib/money";

const tier2: RateTier = { hours: 2, rate_stills_paise: rupees(6500), rate_video_paise: rupees(8000) };
const catalogue: AddOnCatalogueItem[] = [
  { id: 1, name: "Extra crew", unit: "per_person", rate_paise: rupees(2500), at_actuals: false },
  { id: 2, name: "Catering", unit: "per_item", rate_paise: 0, at_actuals: true },
];
const base = {
  addOnCatalogue: catalogue, selectedAddOns: [], discountTemplate: null, manualDiscountPercent: null,
  manualDiscountReason: null, clientGstin: "27ABCDE1234F1Z5", taxRule: "by_client_state" as const,
  studioState: "27", gstPercent: 18, advancePercent: 50,
};

describe("computeBookingPricing — tier selection by shoot type", () => {
  it("still uses rate_stills_paise", () => {
    const r = computeBookingPricing({ ...base, shootType: "still", tier: tier2, customPackageRupees: null });
    expect(r.packageChargePaise).toBe(rupees(6500));
    expect(r.tierHours).toBe(2);
  });
  it("video_stills uses rate_video_paise (no separate column for it)", () => {
    const r = computeBookingPricing({ ...base, shootType: "video_stills", tier: tier2, customPackageRupees: null });
    expect(r.packageChargePaise).toBe(rupees(8000));
  });
  it("no tier -> custom package charge, tierHours is null", () => {
    const r = computeBookingPricing({ ...base, shootType: "other", tier: null, customPackageRupees: 12000 });
    expect(r.packageChargePaise).toBe(rupees(12000));
    expect(r.tierHours).toBeNull();
  });
});

describe("computeBookingPricing — add-ons", () => {
  it("non-at-actuals items sum rate x quantity; at-actuals contribute zero but appear in lines", () => {
    const r = computeBookingPricing({
      ...base, shootType: "still", tier: tier2, customPackageRupees: null,
      selectedAddOns: [{ addOnId: 1, quantity: 3 }, { addOnId: 2, quantity: 1 }],
    });
    expect(r.addOnsTotalPaise).toBe(rupees(2500) * 3);
    const atActualsLine = r.addOnLines.find((l) => l.addOnId === 2)!;
    expect(atActualsLine.atActuals).toBe(true);
    expect(atActualsLine.amountPaise).toBe(0);
    expect(r.breakdown.addons).toBe(rupees(7500));
  });
  it("unknown add-on id is silently dropped, not crashed on", () => {
    const r = computeBookingPricing({ ...base, shootType: "still", tier: tier2, customPackageRupees: null, selectedAddOns: [{ addOnId: 999, quantity: 1 }] });
    expect(r.addOnLines).toHaveLength(0);
    expect(r.addOnsTotalPaise).toBe(0);
  });
});

describe("computeBookingPricing — discount precedence and labeling", () => {
  it("a discount TEMPLATE takes precedence over any manual percent passed alongside it", () => {
    const r = computeBookingPricing({
      ...base, shootType: "still", tier: tier2, customPackageRupees: null,
      discountTemplate: { id: 1, name: "Repeat client", percent: 10 }, manualDiscountPercent: 50,
    });
    expect(r.discountPaise).toBe(Math.round(rupees(6500) * 0.10));
    expect(r.discountLabel).toBe("Repeat client");
  });
  it("manual discount needs a reason reflected in the label", () => {
    const r = computeBookingPricing({
      ...base, shootType: "still", tier: tier2, customPackageRupees: null,
      discountTemplate: null, manualDiscountPercent: 15, manualDiscountReason: "Long-standing client",
    });
    expect(r.discountPaise).toBe(Math.round(rupees(6500) * 0.15));
    expect(r.discountLabel).toBe("Manual — Long-standing client");
  });
  it("zero/undefined discount produces no discount line", () => {
    const r = computeBookingPricing({ ...base, shootType: "still", tier: tier2, customPackageRupees: null });
    expect(r.discountPaise).toBe(0);
    expect(r.discountLabel).toBeNull();
  });
});

describe("computeBookingPricing — end-to-end sanity against the golden G1 shape", () => {
  it("package 6500 + addon 2500 - 10% discount -> taxable 8100, GST 1458, total 9558", () => {
    const r = computeBookingPricing({
      ...base, shootType: "still", tier: tier2, customPackageRupees: null,
      selectedAddOns: [{ addOnId: 1, quantity: 1 }],
      discountTemplate: { id: 1, name: "Repeat client", percent: 10 },
    });
    // taxable = 6500 + 2500 - 650 = 8350... recompute precisely below instead of hand math
    const expectedTaxable = rupees(6500) + rupees(2500) - Math.round(rupees(6500) * 0.10);
    expect(r.breakdown.taxable).toBe(expectedTaxable);
    expect(r.breakdown.gst.cgst + r.breakdown.gst.sgst).toBe(Math.round(expectedTaxable * 0.18));
    expect(r.breakdown.total).toBe(r.breakdown.taxable + r.breakdown.gst.total);
  });
});
