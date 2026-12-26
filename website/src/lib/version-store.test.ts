import { describe, expect, it } from "vitest";
import type { Version } from "./version-store";
import { thinned } from "./version-store";

const MINUTE = 60_000;
const NOW = Date.UTC(2026, 11, 26, 12, 0);

/** States saved some minutes ago. */
function saved(...ages: number[]): Version[] {
  return ages.map((age) => ({
    file: "a.abc",
    savedAt: NOW - age * MINUTE,
    text: String(age),
  }));
}

const ages = (versions: Version[]): number[] =>
  versions.map(({ text }) => Number(text));

describe("thinned", () => {
  it("keeps every state of the last hour", () => {
    expect(ages(thinned(saved(0, 1, 2, 59), NOW))).toEqual([0, 1, 2, 59]);
  });

  it("keeps the last state of every hour, then of every day", () => {
    const day = 24 * 60;
    const versions = saved(5, 61, 70, 119, 121, day + 1, day + 9, 2 * day + 1);
    expect(ages(thinned(versions, NOW))).toEqual([
      5,
      61,
      121,
      day + 1,
      2 * day + 1,
    ]);
  });

  it("stops at a hundred", () => {
    const many = saved(
      ...Array.from({ length: 150 }, (_none, day) => day * 1440),
    );
    expect(thinned(many, NOW)).toHaveLength(100);
  });
});
