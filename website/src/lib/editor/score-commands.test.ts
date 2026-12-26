/**
 * Tests for the commands of the note editor.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import {
  measureRest,
  readField,
  unitLength,
  withNewVoice,
  writeField,
} from "./abc-fields";
import type { Command, TextRange } from "./score-commands";
import { pitchAt, runCommand } from "./score-commands";

const HEADER = "X:1\nT:Test\nM:3/4\nL:1/8\nK:D\n";
const MUSIC = "F2 G2 z2 | A6 |]\n";
const TUNE = `${HEADER}${MUSIC}`;

/** The range of a piece of the music, the way abcjs reports elements. */
function rangeOf(piece: string, abc = TUNE): TextRange {
  const start = abc.indexOf(piece, HEADER.length);
  return { start, end: start + piece.length };
}

/** The music after a command on a piece of it. */
function after(piece: string, command: Command): string | null {
  const edit = runCommand(TUNE, rangeOf(piece), command);
  return edit ? edit.abc.slice(HEADER.length) : null;
}

describe("runCommand", () => {
  it("moves a note, but not a rest or a bar line", () => {
    expect(after("F2 ", { kind: "pitch", steps: 1 })).toBe(
      "G2 G2 z2 | A6 |]\n",
    );
    expect(after("z2 ", { kind: "pitch", steps: 1 })).toBeNull();
    expect(after("|", { kind: "pitch", steps: 1 })).toBeNull();
  });

  it("writes a letter over a rest", () => {
    expect(
      after("z2 ", { kind: "letter", letter: "a", chord: false, near: 4 }),
    ).toBe("F2 G2 A2 | A6 |]\n");
  });

  it("writes a letter behind a note, close to it", () => {
    const edit = runCommand(TUNE, rangeOf("G2 "), {
      kind: "letter",
      letter: "c",
      chord: false,
      near: null,
    });
    expect(edit?.abc.slice(HEADER.length)).toBe("F2 G2 c2 z2 | A6 |]\n");
    expect(edit?.abc[edit.cursor]).toBe("c");
  });

  it("writes a quarter note behind a bar line", () => {
    expect(
      after("|", { kind: "letter", letter: "d", chord: false, near: 8 }),
    ).toBe("F2 G2 z2 | d2 A6 |]\n");
  });

  it("adds a letter to a chord", () => {
    expect(
      after("F2 ", { kind: "letter", letter: "a", chord: true, near: null }),
    ).toBe("[FA]2 G2 z2 | A6 |]\n");
  });

  it("sets note values and dots in unit lengths", () => {
    const half = { numerator: 1, denominator: 2 };
    expect(after("F2 ", { kind: "length", value: half })).toBe(
      "F4 G2 z2 | A6 |]\n",
    );
    expect(after("z2 ", { kind: "dot" })).toBe("F2 G2 z3 | A6 |]\n");
    expect(after("A6 ", { kind: "dot" })).toBe("F2 G2 z2 | A4 |]\n");
  });

  it("sets accidentals, rests and ties", () => {
    expect(after("G2 ", { kind: "accidental", accidental: "^" })).toBe(
      "F2 ^G2 z2 | A6 |]\n",
    );
    expect(after("G2 ", { kind: "rest" })).toBe("F2 z2 z2 | A6 |]\n");
    expect(after("z2 ", { kind: "rest" })).toBe("F2 G2 z2 z2 | A6 |]\n");
    expect(after("G2 ", { kind: "tie" })).toBe("F2 G2- z2 | A6 |]\n");
  });

  it("joins and parts beams", () => {
    expect(after("F2 ", { kind: "beam" })).toBe("F2G2 z2 | A6 |]\n");
    const joined = `${HEADER}F2G2 z2 |]\n`;
    const edit = runCommand(joined, rangeOf("F2", joined), { kind: "beam" });
    expect(edit?.abc).toBe(`${HEADER}F2 G2 z2 |]\n`);
  });

  it("adds bar lines and measures", () => {
    expect(after("G2 ", { kind: "bar" })).toBe("F2 G2 | z2 | A6 |]\n");
    expect(after("|", { kind: "measure" })).toBe("F2 G2 z2 | z6 | A6 |]\n");
    expect(after("|]", { kind: "measure" })).toBe("F2 G2 z2 | A6 | z6 |]\n");
  });

  it("selects the new rest of a measure", () => {
    const edit = runCommand(TUNE, rangeOf("|]"), { kind: "measure" });
    expect(edit?.abc.slice(edit.cursor, edit.cursor + 2)).toBe("z6");
  });

  it("deletes an element and selects the next", () => {
    const edit = runCommand(TUNE, rangeOf("G2 "), { kind: "delete" });
    expect(edit?.abc.slice(HEADER.length)).toBe("F2 z2 | A6 |]\n");
    expect(edit?.abc[edit.cursor]).toBe("z");
  });
});

describe("pitchAt", () => {
  it("gives the pitch of a note only", () => {
    expect(pitchAt(TUNE, rangeOf("G2 "))).toBe(4);
    expect(pitchAt(TUNE, rangeOf("z2 "))).toBeNull();
  });
});

describe("header fields", () => {
  it("reads and writes fields", () => {
    expect(readField(TUNE, "T")).toBe("Test");
    expect(readField(TUNE, "C")).toBe("");
    expect(writeField(TUNE, "T", "Neu")).toContain("T:Neu\nM:3/4");
    expect(writeField(TUNE, "C", "Ich")).toContain("C:Ich\nK:D\n");
    expect(writeField(TUNE, "T", "")).toBe(`X:1\nM:3/4\nL:1/8\nK:D\n${MUSIC}`);
    expect(writeField(TUNE, "K", "")).toContain("\nK:\n");
  });

  it("does not take music for a field", () => {
    const tune = `${HEADER}C:2 D2 |]\n`;
    expect(readField(tune, "C")).toBe("");
  });

  it("knows unit length and measure rest", () => {
    expect(unitLength(TUNE)).toEqual({ numerator: 1, denominator: 8 });
    expect(unitLength("X:1\nM:2/4\nK:C\n")).toEqual({
      numerator: 1,
      denominator: 16,
    });
    expect(measureRest(TUNE)).toBe("z6");
    expect(measureRest("X:1\nM:C\nL:1/4\nK:C\n")).toBe("z4");
  });

  it("adds a voice to a tune without voices", () => {
    const next = withNewVoice(TUNE, 2);
    expect(next).toContain(
      'V:1 name="1. Stimme"\nV:2 name="2. Stimme"\nK:D\nV:1\n',
    );
    expect(next.endsWith("V:2\nz6 | z6 |]\n")).toBe(true);
  });

  it("adds a voice to a score", () => {
    const tune = `X:1\nM:4/4\nL:1/8\n%%score 1 2\nV:1\nV:2\nK:C\nV:1\nc8 |]\nV:2\nC8 |]\n`;
    const next = withNewVoice(tune, 1);
    expect(next).toContain("%%score 1 2 3\n");
    expect(next).toContain('V:3 name="3. Stimme"\nK:C\n');
    expect(next.endsWith("V:3\nz8 |]\n")).toBe(true);
  });
});
