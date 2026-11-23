import { describe, it, expect } from "vitest";
import { renderMergeFields } from "../src/lib/contract";

describe("renderMergeFields", () => {
  it("substitutes every known token", () => {
    const out = renderMergeFields("Hello {{client_name}}, booking {{booking_no}}.", { client_name: "Asha", booking_no: "UCS-2026-0012" });
    expect(out).toBe("Hello Asha, booking UCS-2026-0012.");
  });
  it("leaves an unknown token untouched rather than erroring", () => {
    expect(renderMergeFields("{{known}} {{unknown}}", { known: "X" })).toBe("X {{unknown}}");
  });
  it("substitutes the same token repeated multiple times", () => {
    expect(renderMergeFields("{{a}}-{{a}}", { a: "Y" })).toBe("Y-Y");
  });
  it("is a no-op on text with no tokens", () => {
    expect(renderMergeFields("plain text", {})).toBe("plain text");
  });
});
