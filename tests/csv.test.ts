import { describe, it, expect } from "vitest";
import { toCsv } from "../src/lib/csv";

describe("toCsv", () => {
  it("joins plain cells with commas and rows with CRLF", () => {
    expect(toCsv([["a", "b"], ["c", "d"]])).toBe("a,b\r\nc,d");
  });
  it("quotes a cell containing a comma", () => {
    expect(toCsv([["Studio, Hire", "1"]])).toBe('"Studio, Hire",1');
  });
  it("quotes and escapes embedded double quotes", () => {
    expect(toCsv([['Say "hi"', "1"]])).toBe('"Say ""hi""",1');
  });
  it("quotes a cell containing a newline", () => {
    expect(toCsv([["line1\nline2", "1"]])).toBe('"line1\nline2",1');
  });
  it("stringifies numbers without quoting", () => {
    expect(toCsv([[42, 3.5]])).toBe("42,3.5");
  });
});
