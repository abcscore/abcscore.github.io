/**
 * Tests for the texts that are printed.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { printFiles, printParts } from "./print-parts";

/** A tune with three voices. */
const TUNE = [
  "X:1",
  "T:Test",
  "M:4/4",
  "L:1/4",
  "%%score [ 1 2 ] 3",
  'V:1 name="Oben"',
  'V:2 name="Mitte"',
  'V:3 clef=bass name="Bass"',
  "K:C",
  "V:1",
  "c4 |]",
  "V:2",
  "e4 |]",
  "V:3",
  "C4 |]",
  "",
].join("\n");

/** The words for the names of separate files. */
const LABELS = {
  score: "Partitur",
  unnamed: (number: number): string => `Stimme ${number}`,
  inTuning: (name: string, tuning: string): string =>
    `${name} in ${tuning.toUpperCase()}`,
};

/** How many voices the notation library draws for a text. */
function voiceCount(abc: string): number {
  const [tune] = abcjs.parseOnly(abc);
  return (tune.lines[0].staff ?? []).reduce(
    (sum, staff) => sum + (staff.voices ?? []).length,
    0,
  );
}

describe("printParts", () => {
  it("gives the score as it is", () => {
    expect(
      printParts(
        TUNE,
        {
          score: true,
          voiceIds: [],
          separate: false,
          notations: {},
        },
        LABELS,
      ),
    ).toEqual([TUNE]);
  });

  it("gives every chosen voice alone, in the order of the tune", () => {
    const parts = printParts(
      TUNE,
      {
        score: false,
        voiceIds: ["3", "1"],
        separate: false,
        notations: {},
      },
      LABELS,
    );
    expect(parts).toHaveLength(2);
    expect(parts.map(voiceCount)).toEqual([1, 1]);
    expect(parts[0]).toContain("c4 |]");
    expect(parts[0]).not.toContain("C4 |]");
    expect(parts[1]).toContain("C4 |]");
  });

  it("names a single voice once, not on every line", () => {
    const tune = TUNE.replace('name="Oben"', 'name="Oben" snm="O."');
    const choice = {
      score: true,
      voiceIds: ["1"],
      separate: false,
      notations: {},
    };
    const [score, part] = printParts(tune, choice, LABELS);
    expect(score).toContain('snm="O."');
    expect(part).toContain('name="Oben"');
    expect(part).not.toContain("snm=");
  });

  it("puts the score in front of the voices", () => {
    const parts = printParts(
      TUNE,
      {
        score: true,
        voiceIds: ["2"],
        separate: false,
        notations: {},
      },
      LABELS,
    );
    expect(parts.map(voiceCount)).toEqual([3, 1]);
  });

  it("leaves out voices the tune does not have", () => {
    expect(
      printParts(
        TUNE,
        {
          score: false,
          voiceIds: ["9"],
          separate: false,
          notations: {},
        },
        LABELS,
      ),
    ).toEqual([]);
  });

  it("gives nothing if nothing is chosen", () => {
    expect(
      printParts(
        TUNE,
        {
          score: false,
          voiceIds: [],
          separate: false,
          notations: {},
        },
        LABELS,
      ),
    ).toEqual([]);
  });
});

describe("printFiles", () => {
  it("puts everything into one file", () => {
    const files = printFiles(
      TUNE,
      { score: true, voiceIds: ["1", "3"], separate: false, notations: {} },
      "test",
      LABELS,
    );
    expect(files).toHaveLength(1);
    expect(files[0].name).toBe("test");
    expect(files[0].parts.map(voiceCount)).toEqual([3, 1, 1]);
  });

  it("gives the score and every voice a file with its name", () => {
    const files = printFiles(
      TUNE,
      { score: true, voiceIds: ["3", "1"], separate: true, notations: {} },
      "test",
      LABELS,
    );
    expect(files.map((file) => file.name)).toEqual([
      "test - Partitur",
      "test - Oben",
      "test - Bass",
    ]);
    expect(files.map((file) => file.parts.map(voiceCount))).toEqual([
      [3],
      [1],
      [1],
    ]);
  });

  it("keeps the plain name for a single file", () => {
    const files = printFiles(
      TUNE,
      { score: false, voiceIds: ["2"], separate: true, notations: {} },
      "test",
      LABELS,
    );
    expect(files.map((file) => file.name)).toEqual(["test"]);
  });

  it("numbers voices without a name and drops what file names forbid", () => {
    const tune = TUNE.replace('V:2 name="Mitte"', "V:2").replace(
      'name="Oben"',
      'name="1. Stimme: A/B."',
    );
    const files = printFiles(
      tune,
      { score: false, voiceIds: ["1", "2"], separate: true, notations: {} },
      "test",
      LABELS,
    );
    expect(files.map((file) => file.name)).toEqual([
      "test - 1. Stimme- A-B",
      "test - Stimme 2",
    ]);
  });

  it("gives no file if nothing is chosen", () => {
    expect(
      printFiles(
        TUNE,
        { score: false, voiceIds: [], separate: true, notations: {} },
        "test",
        LABELS,
      ),
    ).toEqual([]);
  });
});

describe("tunings", () => {
  const choice = {
    score: true,
    voiceIds: ["1"],
    separate: true,
    notations: { 1: { tuning: "b" as const, clef: null } },
  };

  it("writes a voice for its instrument and tells so in its name", () => {
    const [score, part] = printParts(TUNE, choice, LABELS);
    expect(score).toContain('V:1 name="Oben in B"');
    expect(score).toContain("[K:D]d4 |]");
    expect(score).toContain("e4 |]");
    expect(part).toContain("K:D");
    expect(part).toContain("d4 |]");
  });

  it("tells the tuning in the names of the files", () => {
    const files = printFiles(TUNE, choice, "Lied", LABELS);
    expect(files.map((file) => file.name)).toEqual([
      "Lied - Partitur",
      "Lied - Oben in B",
    ]);
  });
});
