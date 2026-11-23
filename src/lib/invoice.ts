// Billing documents (PRD §13, BL-01..BL-12). Builds on the already golden-tested
// pricingBreakdown()/gstOn() — nothing here recomputes tax math, it only reshapes a booking's
// stored pricing_snapshot (and, for the final invoice, the shoot's actual overtime) into the
// line-item shape the `documents` table stores and the printable view renders.
import type { Paise } from "./money";
import { percentOf } from "./money";
import { pricingBreakdown } from "./pricing";
import type { SplitRule, GstSplit } from "./gst";

export type PricingSnapshot = {
  package_charge_paise: number;
  addons_total_paise: number;
  discount_paise: number;
  discount_label: string | null;
  taxable_paise: number;
  gst: GstSplit;
  total_paise: number;
  advance_percent: number;
  advance_paise: number;
  overtime_rate_stills_paise: number | null;
  overtime_rate_video_paise: number | null;
};

export type DocumentLines = {
  taxablePaise: Paise;
  gst: GstSplit;
  totalPaise: Paise;
  roundOffPaise: Paise;
  lines: Record<string, unknown>;
};

/** BL-04: the advance invoice IS the 50% request, not the full booking — its own total is the
 * snapshot's already golden-tested `advance` split, derived proportionally from the frozen
 * taxable/GST rather than recomputed, so it can never drift from what the booking quoted. */
export function advanceInvoiceLines(snapshot: PricingSnapshot): DocumentLines {
  const pct = snapshot.advance_percent;
  const advTaxable = percentOf(snapshot.taxable_paise, pct);
  const advCgst = percentOf(snapshot.gst.cgst, pct);
  const advSgst = percentOf(snapshot.gst.sgst, pct);
  const advIgst = percentOf(snapshot.gst.igst, pct);
  const gst: GstSplit = { mode: snapshot.gst.mode, cgst: advCgst, sgst: advSgst, igst: advIgst, total: advCgst + advSgst + advIgst };
  return {
    taxablePaise: advTaxable,
    gst,
    totalPaise: advTaxable + gst.total,
    roundOffPaise: 0,
    lines: {
      kind: "advance",
      advance_percent: pct,
      package_charge_paise: snapshot.package_charge_paise,
      addons_total_paise: snapshot.addons_total_paise,
      discount_paise: snapshot.discount_paise,
      discount_label: snapshot.discount_label,
      full_estimate_taxable_paise: snapshot.taxable_paise,
      full_estimate_total_paise: snapshot.total_paise,
    },
  };
}

/** BL-06: package/add-ons/discount come from the Rate Card snapshot frozen on the booking
 * (BL-10); overtime is computed fresh from the shoot's actual timer times, same golden-tested
 * overtimeCharge() every other overtime figure in the app uses. `lessAdvancePaise` is the
 * ALREADY-ISSUED advance invoice's own total (not a fresh 50% of this new total) — falls back
 * to the snapshot's estimated advance only when no advance invoice was ever issued. */
export function finalInvoiceLines(opts: {
  snapshot: PricingSnapshot;
  overtimePaise: Paise;
  lessAdvancePaise: Paise;
  clientGstin?: string | null;
  taxRule: SplitRule;
  studioState: string;
  gstPercent: number;
}): DocumentLines {
  const b = pricingBreakdown({
    packageCharge: opts.snapshot.package_charge_paise,
    addons: opts.snapshot.addons_total_paise,
    discount: opts.snapshot.discount_paise,
    overtime: opts.overtimePaise,
    clientGstin: opts.clientGstin,
    rule: opts.taxRule,
    studioState: opts.studioState,
    gstPercent: opts.gstPercent,
  });
  return {
    taxablePaise: b.taxable,
    gst: b.gst,
    totalPaise: b.total - opts.lessAdvancePaise,
    roundOffPaise: b.roundOff,
    lines: {
      kind: "final",
      package_charge_paise: opts.snapshot.package_charge_paise,
      addons_total_paise: opts.snapshot.addons_total_paise,
      discount_paise: opts.snapshot.discount_paise,
      discount_label: opts.snapshot.discount_label,
      overtime_paise: opts.overtimePaise,
      gross_total_paise: b.total,
      less_advance_paise: opts.lessAdvancePaise,
      balance_due_paise: b.total - opts.lessAdvancePaise,
    },
  };
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  return `${TENS[tens]}${ones ? " " + ONES[ones] : ""}`;
}
function threeDigits(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return `${hundreds ? ONES[hundreds] + " Hundred" + (rest ? " " : "") : ""}${rest ? twoDigits(rest) : ""}`;
}

/** Indian numbering (lakh/crore) rupee amount in words, for Rule 46's "amount in words" line. */
export function amountInWords(paise: Paise): string {
  const rupeesPart = Math.round(Math.abs(paise) / 100);
  if (rupeesPart === 0) return "Zero Rupees only";
  const crore = Math.floor(rupeesPart / 1_00_00_000);
  const lakh = Math.floor((rupeesPart % 1_00_00_000) / 1_00_000);
  const thousand = Math.floor((rupeesPart % 1_00_000) / 1_000);
  const hundred = rupeesPart % 1_000;
  const parts: string[] = [];
  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${threeDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${threeDigits(thousand)} Thousand`);
  if (hundred) parts.push(threeDigits(hundred));
  return `${paise < 0 ? "Minus " : ""}Rupees ${parts.join(" ")} only`;
}
