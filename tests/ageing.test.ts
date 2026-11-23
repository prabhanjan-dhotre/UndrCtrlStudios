// AC-04 ageing buckets (CLAUDE.md rule 8: tests before code — this feeds the outstanding-invoice
// report, so the boundaries need to be exactly right).
import { describe, it, expect } from "vitest";
import { ageingBucket, daysSince } from "../src/lib/ageing";

describe("ageingBucket", () => {
  it("0 and 7 days are in 0-7", () => {
    expect(ageingBucket(0)).toBe("0-7");
    expect(ageingBucket(7)).toBe("0-7");
  });
  it("8 and 30 days are in 8-30", () => {
    expect(ageingBucket(8)).toBe("8-30");
    expect(ageingBucket(30)).toBe("8-30");
  });
  it("31 and 60 days are in 31-60", () => {
    expect(ageingBucket(31)).toBe("31-60");
    expect(ageingBucket(60)).toBe("31-60");
  });
  it("61+ days are in 60+", () => {
    expect(ageingBucket(61)).toBe("60+");
    expect(ageingBucket(400)).toBe("60+");
  });
});

describe("daysSince", () => {
  it("whole days elapsed, floored", () => {
    const now = new Date("2026-11-20T10:00:00Z");
    expect(daysSince("2026-11-10T10:00:00Z", now)).toBe(10);
    expect(daysSince("2026-11-10T09:00:00Z", now)).toBe(10);
    expect(daysSince("2026-11-20T09:00:00Z", now)).toBe(0);
  });
});
