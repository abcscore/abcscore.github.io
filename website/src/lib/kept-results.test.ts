/**
 * Tests for results that are kept.
 *
 * @module
 */
import { describe, expect, it, vi } from "vitest";
import { keepingResults } from "./kept-results";

describe("keepingResults", () => {
  it("works a result out once as long as it is kept", () => {
    const compute = vi.fn((text: string, count: number) => text.repeat(count));
    const kept = keepingResults(compute, 2);
    expect([kept("a", 2), kept("a", 3), kept("a", 2)]).toEqual([
      "aa",
      "aaa",
      "aa",
    ]);
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it("forgets what was not asked for the longest time", () => {
    const compute = vi.fn((text: string) => text);
    const kept = keepingResults(compute, 2);
    ["a", "b", "a", "c", "a"].forEach((text) => kept(text));
    expect(compute).toHaveBeenCalledTimes(3);
    kept("b");
    expect(compute).toHaveBeenCalledTimes(4);
  });
});
