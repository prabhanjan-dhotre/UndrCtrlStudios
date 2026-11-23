// GST split (PRD §13, D6): 18% as CGST 9% + SGST 9% intra-state, IGST 18% inter-state.
// The rule itself is a setting: 'by_client_state' (default) or 'always_studio_state'.
import { Paise, percentOf } from "./money";

export type SplitRule = "by_client_state" | "always_studio_state";

export interface GstSplit {
  mode: "intra" | "inter";
  cgst: Paise;
  sgst: Paise;
  igst: Paise;
  total: Paise;
}

export function placeOfSupplyState(opts: {
  clientGstin?: string | null;
  rule: SplitRule;
  studioState: string; // '27'
}): string {
  if (opts.rule === "always_studio_state") return opts.studioState;
  const code = opts.clientGstin?.slice(0, 2);
  return code && /^\d{2}$/.test(code) ? code : opts.studioState; // no GSTIN -> default studio state
}

export function gstOn(taxable: Paise, opts: {
  clientGstin?: string | null;
  rule: SplitRule;
  studioState: string;
  gstPercent?: number;
}): GstSplit {
  const pct = opts.gstPercent ?? 18;
  const pos = placeOfSupplyState(opts);
  const intra = pos === opts.studioState;
  const total = percentOf(taxable, pct);
  if (intra) {
    const half = percentOf(taxable, pct / 2);
    return { mode: "intra", cgst: half, sgst: total - half, igst: 0, total };
  }
  return { mode: "inter", cgst: 0, sgst: 0, igst: total, total };
}
