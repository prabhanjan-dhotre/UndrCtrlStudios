// Pricing breakdown and overtime (PRD §5, §7, §13; GOLDEN-TESTS G1/G2; D7).
import { Paise, assertPaise, percentOf, roundToRupee } from "./money";
import { gstOn, GstSplit, SplitRule } from "./gst";

export interface OvertimeRule {
  graceMinutes: number;   // 10 (D7)
  blockMinutes: number;   // 30
  hourlyRate: Paise;      // overtime rate per hour for the shoot type; a block costs half of it
}

/** D7: <= grace is free; beyond grace ALL minutes bill, rounded up to whole blocks. */
export function overtimeBlocks(minutes: number, rule: OvertimeRule): number {
  if (minutes <= rule.graceMinutes) return 0;
  return Math.ceil(minutes / rule.blockMinutes);
}

export function overtimeCharge(minutes: number, rule: OvertimeRule): Paise {
  const blocks = overtimeBlocks(minutes, rule);
  const blockRate = rule.hourlyRate / 2;
  assertPaise(blockRate);
  return blocks * blockRate;
}

export interface PricingInput {
  packageCharge: Paise;
  addons: Paise;
  discount: Paise;        // positive number; subtracted (applies to package only — validated upstream)
  overtime: Paise;
  clientGstin?: string | null;
  rule: SplitRule;
  studioState: string;
  gstPercent?: number;
  advancePercent?: number; // 50 by default
}

export interface PricingBreakdown {
  packageCharge: Paise;
  addons: Paise;
  discount: Paise;
  overtime: Paise;
  taxable: Paise;
  gst: GstSplit;
  /** Invoice total, rounded to the nearest rupee only here (BL-09). */
  total: Paise;
  roundOff: Paise;
  /** 50% of the estimate: taxable share + its GST (G1). */
  advance: { total: Paise; taxable: Paise; gst: Paise };
}

export function pricingBreakdown(i: PricingInput): PricingBreakdown {
  [i.packageCharge, i.addons, i.discount, i.overtime].forEach(assertPaise);
  const taxable = i.packageCharge + i.addons - i.discount + i.overtime;
  const gst = gstOn(taxable, i);
  const raw = taxable + gst.total;
  const total = roundToRupee(raw);
  const advPct = i.advancePercent ?? 50;
  const advTaxable = percentOf(taxable, advPct);
  const advGst = percentOf(gst.total, advPct);
  return {
    packageCharge: i.packageCharge,
    addons: i.addons,
    discount: i.discount,
    overtime: i.overtime,
    taxable,
    gst,
    total,
    roundOff: total - raw,
    advance: { total: advTaxable + advGst, taxable: advTaxable, gst: advGst },
  };
}

/** Document number shape check (BL-02, G5): PREFIX/YY-YY/NNNN, max 16 chars. */
export function isValidDocNumber(n: string): boolean {
  return /^[A-Z]{1,6}\/\d{2}-\d{2}\/\d{4}$/.test(n) && n.length <= 16;
}
