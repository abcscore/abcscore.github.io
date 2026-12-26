import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  notateVoices,
  soundShift,
  toSounding,
  toWritten,
  transposed,
  TUNINGS,
} from "./transposition";

const TUNES = join(__dirname, "../../../tunes");

const TUNE = `X:1
T:Probe
M:4/4
L:1/4
K:Bb
"Bb"B,2 =e _e | "F7/A"[B,D] {c}d "^langsam"f b' |]
w: la la`;

const SCORE = `X:1
T:Probe
M:4/4
L:1/4
V:1 name="Trompete" snm="Tr."
V:2 name="Posaune" clef=bass
K:Bb
V:1
B c d e |
V:2
B,, C, D, E, |`;

describe("toWritten", () => {
  it("moves notes, key and chord symbols for a B flat instrument", () => {
    expect(toWritten(TUNE, "b")).toBe(`X:1
T:Probe
M:4/4
L:1/4
K:C
"C"C2 ^f =f | "G7/B"[CE] {d}e "^langsam"g c'' |]
w: la la`);
  });

  it("writes E flat and F instruments in their keys", () => {
    expect(toWritten("X:1\nK:Bb\nB, c", "es")).toBe("X:1\nK:G\nG a");
    expect(toWritten("X:1\nK:Bb\nB, c", "f")).toBe("X:1\nK:F\nF g");
  });

  it("keeps the mode and what follows the key", () => {
    expect(toWritten("X:1\nK:Gm clef=bass\nG,", "b")).toBe(
      "X:1\nK:Am clef=bass\nA,",
    );
    expect(toWritten("X:1\nK:D Mix\nD [K:G] G", "b")).toBe(
      "X:1\nK:E Mix\nE [K:A] A",
    );
  });

  it("leaves a tune in C alone", () => {
    expect(toWritten(TUNE, "c")).toBe(TUNE);
  });

  it("leaves a drum part alone", () => {
    const drums = "X:1\nV:1\nV:2 clef=perc\nK:C\nV:1\nC D\nV:2\nC D";
    expect(toWritten(drums, "b")).toBe(
      "X:1\nV:1\nV:2 clef=perc\nK:D\nV:1\nD E\nV:2\nC D",
    );
  });

  it("writes a key beyond seven sharps as the one that sounds the same", () => {
    expect(toWritten("X:1\nK:F#\nF ^^F", "b")).toBe("X:1\nK:Ab\nA =A");
  });
});

describe("toSounding", () => {
  it("leads back to the tune", () => {
    for (const tuning of TUNINGS) {
      expect(toSounding(toWritten(TUNE, tuning), tuning)).toBe(TUNE);
      expect(toSounding(toWritten(SCORE, tuning), tuning)).toBe(SCORE);
    }
  });

  it("leads back to every example tune", () => {
    const files = readdirSync(TUNES, { recursive: true })
      .map(String)
      .filter((name) => name.endsWith(".abc"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const abc = readFileSync(join(TUNES, file), "utf8");
      for (const tuning of TUNINGS) {
        expect(toSounding(toWritten(abc, tuning), tuning), file).toBe(abc);
      }
    }
  });
});

describe("soundShift", () => {
  it("tells how far below the written notes the sound lies", () => {
    expect(TUNINGS.map(soundShift)).toEqual([-0, -2, -9, -7]);
  });
});

describe("notateVoices", () => {
  it("changes nothing without a choice", () => {
    expect(notateVoices(SCORE, {})).toBe(SCORE);
  });

  it("gives a voice that moves alone a key of its own", () => {
    expect(notateVoices(SCORE, { 1: { tuning: "b", clef: null } })).toBe(`X:1
T:Probe
M:4/4
L:1/4
V:1 name="Trompete" snm="Tr."
V:2 name="Posaune" clef=bass
K:Bb
V:1
[K:C]c d e f |
V:2
B,, C, D, E, |`);
  });

  it("moves a voice into the middle of a new clef", () => {
    expect(
      notateVoices(SCORE, {
        1: { tuning: "b", clef: null },
        2: { tuning: "b", clef: "treble" },
      }),
    ).toBe(`X:1
T:Probe
M:4/4
L:1/4
V:1 name="Trompete" snm="Tr."
V:2 name="Posaune" clef=treble
K:C
V:1
c d e f |
V:2
c d e f |`);
  });

  it("writes the clef of a tune without voices into its key", () => {
    expect(
      notateVoices("X:1\nK:C\nc d", { 1: { tuning: "c", clef: "bass" } }),
    ).toBe("X:1\nK:C clef=bass\nC, D,");
  });
});

describe("transposed", () => {
  it("moves a tune by semitones into the key with the fewest signs", () => {
    expect(transposed("X:1\nK:C\nC =E c", 1)).toBe("X:1\nK:Db\nD =F d");
    expect(transposed("X:1\nK:C\nC =E c", -1)).toBe("X:1\nK:B\nB, ^D B");
    expect(transposed("X:1\nK:C\nC =E c", 7)).toBe("X:1\nK:G\nG =B g");
  });

  it("moves by an octave without changing the key", () => {
    expect(transposed("X:1\nK:Bb\nB, _e", 12)).toBe("X:1\nK:Bb\nB _e'");
    expect(transposed("X:1\nK:Bb\nB, _e", -12)).toBe("X:1\nK:Bb\nB,, _E");
  });

  it("comes back to the tune", () => {
    for (let semitones = 1; semitones <= 12; semitones += 1) {
      expect(transposed(transposed(TUNE, semitones), -semitones)).toBe(TUNE);
    }
  });

  it("leaves the tune alone for nothing", () => {
    expect(transposed(TUNE, 0)).toBe(TUNE);
  });
});
