// Money lives as integer paise everywhere (CLAUDE.md rule 1, BL-09).
// Only the invoice TOTAL rounds to the rupee, at display/issue time.

export type Paise = number; // integers only; far below Number.MAX_SAFE_INTEGER for this studio

export function assertPaise(p: Paise): void {
  if (!Number.isInteger(p)) throw new Error(`not integer paise: ${p}`);
}

export const rupees = (r: number): Paise => Math.round(r * 100);

/** Percent of an amount, in paise, exact integer result required by the golden table. */
export function percentOf(p: Paise, percent: number): Paise {
  assertPaise(p);
  const v = (p * percent) / 100;
  // GST and advance percentages in the golden table always divide exactly;
  // when they don't (odd paise), round half-up to the paisa.
  return Math.round(v);
}

/** Round a paise amount to the nearest whole rupee (half-up — G4, CA to confirm half-even). */
export function roundToRupee(p: Paise): Paise {
  assertPaise(p);
  return Math.round(p / 100) * 100;
}

/** Indian lakh/crore grouping: 12834000 paise -> "1,28,340.00" (NFR "Indian formats"). */
export function formatINR(p: Paise, withSymbol = true): string {
  assertPaise(p);
  const neg = p < 0;
  const abs = Math.abs(p);
  const rupeesPart = Math.floor(abs / 100).toString();
  const paisePart = (abs % 100).toString().padStart(2, "0");
  const last3 = rupeesPart.slice(-3);
  const rest = rupeesPart.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3 : last3;
  return `${neg ? "−" : ""}${withSymbol ? "₹" : ""}${grouped}.${paisePart}`;
}
