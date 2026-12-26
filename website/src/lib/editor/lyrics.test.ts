/**
 * Tests for the words below the notes.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import type { Syllable } from "./lyrics";
import { sungNote, syllableAt, withSyllable } from "./lyrics";
import type { ScoreItem } from "./score-items";
import { scoreItems } from "./score-items";

const HEAD = "X:1\nM:4/4\nL:1/4\nK:C\n";

const itemsOf = (abc: string): ScoreItem[] =>
  scoreItems(abcjs.parseOnly(abc)[0], (position) => position);

/** The notes of a tune by their place in it, rests and bars left out. */
function notesOf(abc: string): ScoreItem[] {
  const items = itemsOf(abc);
  return items.filter((item) => sungNote(abc, items, item, 0) === item);
}

/** Writes a syllable below a note, given by its number. */
function sing(
  abc: string,
  note: number,
  syllable: Partial<Syllable>,
  verse = 0,
): string {
  const full = { text: "", joined: false, ...syllable };
  return withSyllable(abc, itemsOf(abc), notesOf(abc)[note], verse, full).abc;
}

/** What the editor reads below the notes. */
function read(abc: string, verse = 0): string[] {
  const items = itemsOf(abc);
  return notesOf(abc).map((note) => {
    const { text, joined } = syllableAt(abc, items, note, verse);
    return text + (joined ? "-" : "");
  });
}

/** What abcjs draws below the notes. */
function drawn(abc: string, verse = 0): string[] {
  const [tune] = abcjs.parseOnly(abc);
  return tune.lines
    .flatMap((line) => line.staff?.[0].voices?.[0] ?? [])
    .filter((element) => "pitches" in element && element.pitches)
    .map((element) => {
      const { lyric = [] } = element as {
        lyric?: { syllable: string; divider: string }[];
      };
      const own = lyric[verse];
      return own ? own.syllable.trim() + (own.divider.trim() || "") : "";
    });
}

describe("syllableAt", () => {
  it("reads words, hyphens, signs and blanks", () => {
    const abc = `${HEAD}CDEF|GABc|]\nw:Stil-le Nacht_ * ei~li\\-ge | gibt es\n`;
    const plain = abc.replace("Nacht_ *", "Nacht _");
    expect(read(plain)).toEqual([
      "Stil-",
      "le",
      "Nacht",
      "_",
      "ei li-ge",
      "",
      "",
      "",
    ]);
    expect(read(`${HEAD}CDEF|GABc|]\nw:a | b - - c`)).toEqual([
      "a",
      "",
      "",
      "",
      "b",
      "-",
      "-",
      "c",
    ]);
  });

  it("reads the verses of its own voice and line", () => {
    const abc =
      "X:1\nL:1/4\nV:1\nV:2\nK:C\nV:1\nCD\nw:a b\nw:c d\nEF|]\nw:e f\n" +
      "V:2\nCD\nw:x y\nEF|]\n";
    expect(read(abc)).toEqual(["a", "b", "e", "f", "x", "y", "", ""]);
    expect(read(abc, 1)).toEqual(["c", "d", "", "", "", "", "", ""]);
  });
});

describe("withSyllable", () => {
  it("starts a line of words, note by note", () => {
    let abc = `${HEAD}CDEF|\nGABc|]\n`;
    abc = sing(abc, 0, { text: "Stil", joined: true });
    abc = sing(abc, 1, { text: "le" });
    abc = sing(abc, 3, { text: "Nacht" });
    abc = sing(abc, 5, { text: "hei" });
    expect(abc).toBe(`${HEAD}CDEF|\nw: Stil-le * Nacht\nGABc|]\nw: * hei\n`);
    expect(drawn(abc)).toEqual(["Stil-", "le", "", "Nacht", "", "hei", "", ""]);
  });

  it("agrees with the sheet about rests and signs", () => {
    let abc = `${HEAD}zCzDEz|FGA2|]\n`;
    abc = sing(abc, 2, { text: "la" });
    abc = sing(abc, 3, { text: "_" });
    abc = sing(abc, 5, { text: "lu - lu" });
    expect(read(abc)).toEqual(["", "", "la", "", "", "lu - lu"]);
    expect(drawn(abc)[2]).toBe("la");
    expect(drawn(abc)[5]).toMatch(/^lu.-.lu$/);
    abc = sing(abc, 4, { text: "_" });
    expect(drawn(abc)[5]).toMatch(/^lu.-.lu$/);
  });

  it("keeps the other verses and adds missing ones", () => {
    const abc = `${HEAD}CD|]\nw: a b\n`;
    const third = sing(abc, 1, { text: "z" }, 2);
    expect(third).toBe(`${HEAD}CD|]\nw: a b\nw:\nw: * z\n`);
    expect(drawn(third)).toEqual(["a", "b"]);
    expect(sing(third, 1, {}, 2)).toBe(abc);
  });

  it("changes nothing if the syllable is the same", () => {
    const abc = `${HEAD}CD|]\nw:a   b\n`;
    expect(sing(abc, 1, { text: "b" })).toBe(abc);
  });

  it("says where a place went", () => {
    const abc = `${HEAD}CD|\nEF|]`;
    const items = itemsOf(abc);
    const [first, , third] = notesOf(abc);
    const edit = withSyllable(abc, items, first, 0, {
      text: "la",
      joined: false,
    });
    expect(edit.abc.slice(edit.placeOf(third.start)).trim()).toBe("EF|]");
    expect(edit.placeOf(first.start)).toBe(first.start);
  });
});
