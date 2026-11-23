// GSTIN / PAN validation (BK-10): GSTIN is 15 chars, embeds the PAN at positions 3-12
// (0-indexed 2..11), first two digits are the state code (Maharashtra 27).
// Mismatch between a typed PAN and the GSTIN-embedded PAN warns, never blocks (prototype behavior).

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

export const isValidPan = (pan: string): boolean => PAN_RE.test(pan);
export const isValidGstin = (g: string): boolean => g.length === 15 && GSTIN_RE.test(g);

export const panFromGstin = (g: string): string | null =>
  isValidGstin(g) ? g.slice(2, 12) : null;

export const stateFromGstin = (g: string): string | null =>
  isValidGstin(g) ? g.slice(0, 2) : null;

export function panMatchesGstin(pan: string, gstin: string): boolean {
  const embedded = panFromGstin(gstin);
  return embedded !== null && embedded === pan;
}

/** Display masking per field-visibility 'masked' (AU-06): ABCDE1234F -> ABCDE****F */
export function maskPan(pan: string): string {
  if (!isValidPan(pan)) return "****";
  return pan.slice(0, 5) + "****" + pan.slice(9);
}
