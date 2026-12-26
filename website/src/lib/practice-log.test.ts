/**
 * Tests for the remembered tries of playing along.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { PracticeLog, PracticeResult } from "./practice-log";
import { parseLog, withResult } from "./practice-log";

function result(at: number, right = 5): PracticeResult {
  return { at, right, all: 10, tempo: 100, measures: null };
}

describe("withResult", () => {
  it("puts the newest try first", () => {
    const log = withResult({ a: [result(1)] }, "a", result(2));
    expect(log.a.map(({ at }) => at)).toEqual([2, 1]);
  });

  it("only takes over the notes of a try it knows", () => {
    const before = { ...result(1), tempo: 80 };
    const log = withResult({ a: [before] }, "a", result(1, 9));
    expect(log.a).toEqual([{ ...before, right: 9 }]);
  });

  it("forgets old tries and the tunes not played for longest", () => {
    let log: PracticeLog = {};
    for (let at = 1; at <= 25; at++) {
      log = withResult(log, "a", result(at));
    }
    expect(log.a).toHaveLength(20);
    expect(log.a[0].at).toBe(25);
    for (let at = 26; at <= 225; at++) {
      log = withResult(log, `tune ${at}`, result(at));
    }
    expect(Object.keys(log)).toHaveLength(200);
    expect(log.a).toBeUndefined();
  });
});

describe("parseLog", () => {
  it("reads what was written", () => {
    const passage = { ...result(2), measures: { first: 3, last: 4 } };
    const log = { a: [passage, result(1)] };
    expect(parseLog(JSON.stringify(log))).toEqual(log);
  });

  it("leaves out what is broken", () => {
    expect(parseLog(null)).toEqual({});
    expect(parseLog("{no json")).toEqual({});
    const text = JSON.stringify({ a: [{ at: "x" }, result(1)], b: 3, c: [] });
    expect(parseLog(text)).toEqual({ a: [result(1)] });
  });
});
