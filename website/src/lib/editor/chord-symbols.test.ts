/**
 * Tests for the chord symbols above the notes.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import {
  chordSymbolAt,
  typedSymbol,
  withChordSymbol,
  withSuggestedChords,
} from "./chord-symbols";
import { chordsOfKey } from "./harmony";
import { runCommand } from "./score-commands";
import { scoreItems } from "./score-items";

const HEAD = "X:1\nL:1/4\nM:4/4\n";

function suggested(abc: string): string {
  const items = scoreItems(abcjs.parseOnly(abc)[0], (position) => position);
  return withSuggestedChords(abc, items, null);
}

/** The text with a chord symbol above its only note. */
function written(note: string, symbol: string): string | undefined {
  return withChordSymbol(note, { start: 0, end: note.length }, symbol)?.abc;
}

describe("withChordSymbol", () => {
  it("writes, replaces and removes a symbol", () => {
    expect(written(" !f!C2", "Am")).toBe(' "Am"!f!C2');
    expect(written('"Am"!f!C2', "F7")).toBe('"F7"!f!C2');
    expect(written('!f!"Am"C2', "")).toBe("!f!C2");
  });

  it("leaves other words above the note alone", () => {
    expect(written('"^ruhig""Fine"C', "G")).toBe('"G""^ruhig""Fine"C');
    const note = '"^ruhig""Fine"C';
    expect(chordSymbolAt(note, { start: 0, end: note.length })).toBe("");
  });

  it("goes above a rest, but not to a bar line", () => {
    expect(written("z4", "C")).toBe('"C"z4');
    expect(written("|", "C")).toBeUndefined();
  });

  it("is taken away by the same command again", () => {
    const command = { kind: "chordSymbol", symbol: "C" } as const;
    const range = { start: 0, end: 1 };
    const once = runCommand("G", range, command)?.abc ?? "";
    expect(once).toBe('"C"G');
    expect(runCommand(once, { start: 0, end: 4 }, command)?.abc).toBe("G");
  });
});

describe("typedSymbol", () => {
  it.each([
    ["am", "Am"],
    [" bb7 ", "Bb7"],
    ["Hm", "Bm"],
    ["G/h", "G/B"],
    ["f#dim", "F#dim"],
    ["N.C.", "N.C."],
    ['^"solo"', "solo"],
    ["", ""],
  ])("reads %s", (typed, symbol) => {
    expect(typedSymbol(typed)).toBe(symbol);
  });
});

describe("withSuggestedChords", () => {
  it("writes a chord where another one fits better", () => {
    expect(suggested(`${HEAD}K:C\nCEGE | E2 G2 | F2 A2 | GBdB | c4 |]\n`)).toBe(
      `${HEAD}K:C\n"C"CEGE | E2 G2 | "F"F2 A2 | "G"GBdB | "C"c4 |]\n`,
    );
  });

  it("keeps the chords there are and goes on from them", () => {
    expect(suggested(`${HEAD}K:C\n"Am"c4 | "C"c4 | c4 |]\n`)).toBe(
      `${HEAD}K:C\n"Am"c4 | "C"c4 | c4 |]\n`,
    );
  });

  it("starts behind a pickup and leaves silent measures alone", () => {
    expect(suggested(`${HEAD}K:G\nD | G2 B2 | z4 | A2 d2 | G4 |]\n`)).toBe(
      `${HEAD}K:G\nD | "G"G2 B2 | z4 | "D"A2 d2 | "G"G4 |]\n`,
    );
  });

  it("knows the chords of a minor key", () => {
    expect(suggested(`${HEAD}K:Dm\nD2 F2 | ^C2 E2 | D4 |]\n`)).toBe(
      `${HEAD}K:Dm\n"Dm"D2 F2 | "A"^C2 E2 | "Dm"D4 |]\n`,
    );
  });

  it("does nothing to a tune without notes", () => {
    const silent = `${HEAD}K:C\nz4 |]\n`;
    expect(suggested(silent)).toBe(silent);
  });
});

describe("chordsOfKey", () => {
  it.each([
    ["K:C", "C Dm Em F G G7 Am"],
    ["K:Eb", "Eb Fm Gm Ab Bb Bb7 Cm"],
    ["K:Am", "Am C Dm E E7 F G"],
    ["K:F#", "F# G#m A#m B C# C#7 D#m"],
    ["K:none", "C Dm Em F G G7 Am"],
  ])("offers those of %s", (key, chords) => {
    expect(chordsOfKey(`X:1\n${key}\n`).join(" ")).toBe(chords);
  });
});
