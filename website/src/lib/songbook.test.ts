/**
 * Tests for the songbook and its table of contents.
 *
 * @module
 */
import { jsPDF } from "jspdf";
import { describe, expect, it } from "vitest";
import { addContents, contentsPages, writeContents } from "./pdf-contents";
import { movedSong, songbookFile, songsOf, voiceNames } from "./songbook";
import type { Tune } from "./tune-library";

const LABELS = {
  score: "Partitur",
  unnamed: (number: number): string => `${number}. Stimme`,
  inTuning: (name: string, tuning: string): string => `${name} in ${tuning}`,
};

/** A file as the list of the program has it. */
function file(fileName: string, abc: string): Tune {
  return {
    id: `r:${fileName}`,
    fileName,
    index: 0,
    title: "",
    composer: "",
    abc,
  };
}

const DUET = `X:1\nT:Duett\nC:Meier\nL:1/4\nV:1 name="Oben"\nV:2\nK:C\nV:1\nc4 |]\nV:2\nE4 |]\n`;
const SOLO = "X:1\nT:Solo\nL:1/4\nK:C\nG4 |]\n";
const [duet, solo] = songsOf([file("a.abc", DUET), file("b.abc", SOLO)]);

const CHOICE = {
  title: "Advent: 2026 ",
  songs: [solo, duet],
  voice: null,
  tuning: "c",
  valves: "off",
} as const;

describe("songsOf", () => {
  it("takes files with several tunes apart, each tune once", () => {
    const both = file("x/both.abc", `${DUET}\n${SOLO}`);
    expect(songsOf([both, both]).map((song) => [song.id, song.title])).toEqual([
      ["x/both.abc#0", "Duett"],
      ["x/both.abc#1", "Solo"],
    ]);
  });
});

describe("movedSong", () => {
  it("changes places and stays at the ends", () => {
    expect(movedSong(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
    expect(movedSong(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(movedSong(["a", "b"], "a", -1)).toEqual(["a", "b"]);
    expect(movedSong(["a", "b"], "x", 1)).toEqual(["a", "b"]);
  });
});

describe("songbookFile", () => {
  it("knows the voices of all tunes", () => {
    expect(voiceNames([solo, duet, duet], LABELS.unnamed)).toEqual([
      "Oben",
      "2. Stimme",
    ]);
  });

  it("keeps the order and names the file after the title", () => {
    const book = songbookFile(CHOICE, LABELS);
    expect(book.name).toBe("Advent- 2026");
    expect(book.parts).toEqual([SOLO, DUET]);
    expect(book.contents).toEqual({
      title: "Advent: 2026",
      songs: [
        { title: "Solo", composer: "" },
        { title: "Duett", composer: "Meier" },
      ],
    });
  });

  it("prints one voice, and the score where there is no such voice", () => {
    const { parts } = songbookFile({ ...CHOICE, voice: "Oben" }, LABELS);
    expect(parts[0]).toBe(SOLO);
    expect(parts[1]).toContain("c4");
    expect(parts[1]).not.toContain("E4");
  });

  it("writes for the chosen instrument", () => {
    const { parts } = songbookFile({ ...CHOICE, tuning: "b" }, LABELS);
    expect(parts[0]).toContain("K:D");
    expect(parts[0]).toContain("A4");
  });
});

describe("table of contents", () => {
  it("needs as many pages as the tunes fill", () => {
    expect(contentsPages(1)).toBe(1);
    expect(contentsPages(30)).toBe(1);
    expect(contentsPages(31)).toBe(2);
  });

  it("links every tune with its page", () => {
    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const songs = Array.from({ length: 31 }, (_song, index) => ({
      title: `Lied ${index}`,
      composer: index === 0 ? "Meier" : "",
    }));
    addContents(pdf, songs.length);
    songs.forEach(() => pdf.addPage());
    writeContents(
      pdf,
      { title: "Mappe", songs },
      songs.map((_song, index) => index + 3),
    );
    const text = pdf.output();
    expect(pdf.getNumberOfPages()).toBe(33);
    expect(text.match(/\/Subtype \/Link/g)).toHaveLength(31);
    expect(text).toContain("(Mappe) Tj");
    expect(text).toContain("(Lied 30) Tj");
    expect(text).toContain("(Meier) Tj");
    expect(text).toContain("(33) Tj");
    expect(text).toContain("/Outlines");
  });
});
