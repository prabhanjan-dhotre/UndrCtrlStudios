// M2 pricing wizard (PRD §6 "Pricing" section, ST-02 snapshot). Pure functions — safe to import
// both client-side (live preview as staff pick options) and server-side (the authoritative
// compute-and-save, which never trusts amounts the client sent, only its SELECTIONS).
import { Paise, rupees } from "./money";
import { pricingBreakdown, PricingBreakdown } from "./pricing";
import type { SplitRule } from "./gst";

export type RateTier = { hours: number; rate_stills_paise: number; rate_video_paise: number };
export type AddOnCatalogueItem = { id: number; name: string; unit: string; rate_paise: number; at_actuals: boolean };
export type SelectedAddOn = { addOnId: number; quantity: number };
export type DiscountTemplate = { id: number; name: string; percent: number } | null;

export interface BookingPricingInput {
  shootType: string; // 'still' | 'video' | 'video_stills' | 'podcast' | 'other'
  tier: RateTier | null;            // null -> use customPackageRupees instead
  customPackageRupees: number | null;
  addOnCatalogue: AddOnCatalogueItem[];
  selectedAddOns: SelectedAddOn[];
  discountTemplate: DiscountTemplate;
  manualDiscountPercent: number | null; // used only when discountTemplate is null
  manualDiscountReason: string | null;
  clientGstin?: string | null;
  taxRule: SplitRule;
  studioState: string;
  gstPercent: number;
  advancePercent: number;
}

export interface AddOnLine { addOnId: number; name: string; unit: string; quantity: number; ratePaise: Paise; amountPaise: Paise; atActuals: boolean }

export interface BookingPricingResult {
  packageChargePaise: Paise;
  tierHours: number | null;
  addOnLines: AddOnLine[];
  addOnsTotalPaise: Paise;
  discountPaise: Paise;
  discountLabel: string | null;
  breakdown: PricingBreakdown;
}

function rateForShootType(tier: RateTier, shootType: string): Paise {
  return shootType === "still" ? tier.rate_stills_paise : tier.rate_video_paise;
}

export function computeBookingPricing(i: BookingPricingInput): BookingPricingResult {
  const packageChargePaise = i.tier ? rateForShootType(i.tier, i.shootType) : rupees(i.customPackageRupees ?? 0);

  const addOnLines: AddOnLine[] = i.selectedAddOns
    .map((sel) => {
      const item = i.addOnCatalogue.find((a) => a.id === sel.addOnId);
      if (!item) return null;
      const amountPaise = item.at_actuals ? 0 : item.rate_paise * sel.quantity;
      return { addOnId: item.id, name: item.name, unit: item.unit, quantity: sel.quantity, ratePaise: item.rate_paise, amountPaise, atActuals: item.at_actuals };
    })
    .filter((x): x is AddOnLine => x !== null);
  const addOnsTotalPaise = addOnLines.reduce((sum, l) => sum + l.amountPaise, 0);

  const discountPercent = i.discountTemplate ? i.discountTemplate.percent : i.manualDiscountPercent ?? 0;
  const discountPaise = discountPercent > 0 ? Math.round((packageChargePaise * discountPercent) / 100) : 0;
  const discountLabel = i.discountTemplate ? i.discountTemplate.name : discountPercent > 0 ? `Manual — ${i.manualDiscountReason ?? "no reason given"}` : null;

  const breakdown = pricingBreakdown({
    packageCharge: packageChargePaise,
    addons: addOnsTotalPaise,
    discount: discountPaise,
    overtime: 0, // filled in later by the M4 timer
    clientGstin: i.clientGstin,
    rule: i.taxRule,
    studioState: i.studioState,
    gstPercent: i.gstPercent,
    advancePercent: i.advancePercent,
  });

  return {
    packageChargePaise, tierHours: i.tier?.hours ?? null, addOnLines, addOnsTotalPaise, discountPaise, discountLabel, breakdown,
  };
}
