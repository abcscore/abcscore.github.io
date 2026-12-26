/**
 * Tests for taking ABC notes apart and changing them.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import {
  asNote,
  asRest,
  dotToggled,
  formatLength,
  formatNote,
  nearestStep,
  parseLength,
  parseNote,
  shifted,
  withAccidental,
  withPitch,
  withTieToggled,
} from "./abc-note";

/** Parses a text that is known to hold a note. */
function note(text: string): NonNullable<ReturnType<typeof parseNote>> {
  const token = parseNote(text);
  if (!token) {
    throw new Error(`no note in ${text}`);
  }
  return token;
}

describe("parseNote", () => {
  it("reads pitch, octave and length", () => {
    expect(note("C").pitches).toEqual([{ accidental: "", step: 0 }]);
    expect(note("c'2").pitches[0].step).toBe(14);
    expect(note("B,,3/2").pitches[0].step).toBe(-8);
    expect(note("B,,3/2").length).toEqual({ numerator: 3, denominator: 2 });
    expect(note("^F/").pitches[0].accidental).toBe("^");
    expect(note("^F/").length).toEqual({ numerator: 1, denominator: 2 });
  });

  it("keeps what stands around the note", () => {
    const token = note('!p!"D"(F3- ');
    expect(token.prefix).toBe('!p!"D"(');
    expect(token.suffix).toBe("- ");
    expect(token.length.numerator).toBe(3);
  });

  it("skips grace notes, tuplets and inline fields", () => {
    expect(note("{g}a2 ").pitches[0].step).toBe(12);
    expect(note("(3a").prefix).toBe("(3");
    expect(note("[K:G] d2").pitches[0].step).toBe(8);
  });

  it("reads rests and chords", () => {
    expect(note("z2 ").kind).toBe("rest");
    const chord = note(" [FD]4 ");
    expect(chord.kind).toBe("chord");
    expect(chord.pitches.map((pitch) => pitch.step)).toEqual([1, 3]);
    expect(chord.length.numerator).toBe(4);
    expect(note("[C2E2]").length.numerator).toBe(2);
  });

  it("finds no note in a bar line", () => {
    expect(parseNote(" |")).toBeNull();
    expect(parseNote("|]")).toBeNull();
    expect(parseNote(":|")).toBeNull();
  });
});

describe("formatNote", () => {
  it("writes back what it read", () => {
    for (const text of [
      '!p!"D"(F3- ',
      "z2 ",
      " [DF]4 ",
      "c'/ ",
      "B,,3/2",
      "_e/4",
      "(3a",
    ]) {
      expect(formatNote(note(text))).toBe(text);
    }
  });
});

describe("changing a note", () => {
  it("moves it along the staff and drops the accidental", () => {
    expect(formatNote(shifted(note("^B2"), 1))).toBe("c2");
    expect(formatNote(shifted(note("C2"), -1))).toBe("B,2");
    expect(formatNote(shifted(note("[CE]"), 7))).toBe("[ce]");
  });

  it("sets and clears accidentals", () => {
    expect(formatNote(withAccidental(note("F2"), "^"))).toBe("^F2");
    expect(formatNote(withAccidental(note("^F2"), "^"))).toBe("F2");
    expect(formatNote(withAccidental(note("^F2"), "_"))).toBe("_F2");
  });

  it("turns notes into rests and back", () => {
    expect(formatNote(asRest(note("(F3- ")))).toBe("(z3 ");
    expect(formatNote(asNote(note("z3 "), 7))).toBe("c3 ");
  });

  it("builds chords", () => {
    expect(formatNote(withPitch(note("C2 "), 2))).toBe("[CE]2 ");
    expect(formatNote(withPitch(note("[CE]2"), -3))).toBe("[G,CE]2");
    expect(formatNote(withPitch(note("C2"), 0))).toBe("C2");
  });

  it("ties and unties", () => {
    expect(formatNote(withTieToggled(note("c2 ")))).toBe("c2- ");
    expect(formatNote(withTieToggled(note("c2- ")))).toBe("c2 ");
  });
});

describe("lengths", () => {
  it("reads what ABC writes", () => {
    expect(parseLength("")).toEqual({ numerator: 1, denominator: 1 });
    expect(parseLength("//")).toEqual({ numerator: 1, denominator: 4 });
    expect(parseLength("6/4")).toEqual({ numerator: 3, denominator: 2 });
  });

  it("writes the short forms", () => {
    expect(formatLength({ numerator: 1, denominator: 1 })).toBe("");
    expect(formatLength({ numerator: 1, denominator: 2 })).toBe("/");
    expect(formatLength({ numerator: 3, denominator: 2 })).toBe("3/2");
    expect(formatLength({ numerator: 1, denominator: 4 })).toBe("/4");
    expect(formatLength({ numerator: 6, denominator: 1 })).toBe("6");
  });

  it("dots and undots", () => {
    expect(dotToggled({ numerator: 2, denominator: 1 })).toEqual({
      numerator: 3,
      denominator: 1,
    });
    expect(dotToggled({ numerator: 3, denominator: 1 })).toEqual({
      numerator: 2,
      denominator: 1,
    });
    expect(dotToggled({ numerator: 1, denominator: 2 })).toEqual({
      numerator: 3,
      denominator: 4,
    });
  });
});

describe("nearestStep", () => {
  it("picks the octave closest to the note before", () => {
    expect(nearestStep("c", 6)).toBe(7);
    expect(nearestStep("C", 1)).toBe(0);
    expect(nearestStep("g", 0)).toBe(-3);
    expect(nearestStep("f", 0)).toBe(3);
    expect(nearestStep("a", 12)).toBe(12);
  });
});
