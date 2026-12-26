import { describe, expect, it } from "vitest";
import { parseAbcHeader } from "../abc-header";
import { resolveVoices } from "../abc-voices";
import { findRangeProblems } from "./instrument-range";

const HEAD = "X:1\nM:4/4\nL:1/4\n";

/** The places that do not fit, with an instrument for all voices. */
function misses(abc: string, program: number, shift = 0): string[] {
  const voices = resolveVoices(parseAbcHeader(abc).voices, {}, program);
  return findRangeProblems(abc, voices, shift).map(
    ({ kind, start, end, line, column }) =>
      `${kind} ${line}:${column} ${abc.slice(start, end).trim()}`,
  );
}

describe("findRangeProblems", () => {
  it("finds what a trumpet cannot reach, and takes neighbours together", () => {
    const abc = `${HEAD}K:C\nC c' d' e' | C E, D, C |]\n`;
    expect(misses(abc, 56)).toEqual(["tooHigh 5:6 d' e'", "tooLow 5:19 D,"]);
  });

  it("knows no limit for a piano, and none for drums", () => {
    expect(misses(`${HEAD}K:C\nC,,, c''' |]\n`, 0)).toEqual([]);
    expect(
      misses(`${HEAD}V:1 clef=perc\nK:C\nV:1\nC,,, c''' |]\n`, 56),
    ).toEqual([]);
  });

  it("goes by the sound, and tells a repeated note once", () => {
    const abc = `${HEAD}K:C\n|: d' :|\n`;
    expect(misses(abc, 56)).toHaveLength(1);
    expect(misses(abc, 56, -2)).toEqual([]);
  });

  it("looks at every voice", () => {
    const abc = `${HEAD}V:1\nV:2\nK:C\nV:1\nC4 |]\nV:2\nC,,4 |]\n`;
    expect(misses(abc, 57)).toEqual(["tooLow 10:1 C,,4"]);
  });
});
