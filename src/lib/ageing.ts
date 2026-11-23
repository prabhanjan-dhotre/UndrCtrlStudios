// AC-04 ageing buckets (0-7 / 8-30 / 31-60 / 60+ days), matching the PRD's own breakpoints.
export type AgeingBucket = "0-7" | "8-30" | "31-60" | "60+";

export function daysSince(iso: string, now: Date = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86400000);
}

export function ageingBucket(ageDays: number): AgeingBucket {
  if (ageDays <= 7) return "0-7";
  if (ageDays <= 30) return "8-30";
  if (ageDays <= 60) return "31-60";
  return "60+";
}
