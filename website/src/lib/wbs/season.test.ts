/**
 * Tests for the Christmas season.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { isChristmasSeason } from "./season";

describe("isChristmasSeason", () => {
  it.each([
    [2026, 11, 15],
    [2026, 12, 1],
    [2026, 12, 24],
    [2026, 12, 31],
    [2027, 1, 1],
    [2027, 1, 6],
  ])("holds on %i-%i-%i", (year, month, day) => {
    expect(isChristmasSeason(new Date(year, month - 1, day))).toBe(true);
  });

  it.each([
    [2026, 11, 14],
    [2027, 1, 7],
    [2027, 2, 1],
    [2027, 7, 15],
    [2027, 10, 31],
  ])("does not hold on %i-%i-%i", (year, month, day) => {
    expect(isChristmasSeason(new Date(year, month - 1, day))).toBe(false);
  });
});
