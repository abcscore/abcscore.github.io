/**
 * Tests for the second voice that is suggested for a melody.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { scoreItems } from "./score-items";
import { withSecondVoice } from "./second-voice";

type Sound = { cmd?: string; pitch?: number; start: number; duration: number };

/** Adds the second voice to the voice of the note at a place of the text. */
function added(abc: string, cursor: number | null = null): string | null {
  const items = scoreItems(abcjs.parseOnly(abc)[0], (position) => position);
  return withSecondVoice(abc, items, cursor);
}

/** The lines of the last voice. */
function lastVoice(abc: string | null): string {
  return (abc ?? "").split(/^V:\w+\n/m).at(-1) ?? "";
}

/** What every voice plays: pitch, start and length. */
function played(abc: string | null): Sound[][] {
  const tracks =
    abcjs.parseOnly(abc ?? "")[0]?.setUpAudio({}).tracks ?? ([] as unknown[]);
  return tracks.map((track) =>
    (track as Sound[]).filter(({ cmd }) => cmd === "note"),
  );
}

const HEAD = "X:1\nL:1/4\nM:4/4\n";

describe("withSecondVoice", () => {
  it("stays in the chord with chord notes, a third below the others", () => {
    const next = added(`${HEAD}K:C\nCDEF | G2 E2 |]\n`);
    expect(lastVoice(next)).toBe("G,B,CD | E2 C2 |]\n");
    expect(next).toContain('V:2 name="2. Stimme"');
  });

  it("follows the chords that are written and does not repeat them", () => {
    const next = added(`${HEAD}K:C\n"F"C2 "Am"C2 | "G7"B4 | "C/E"c4 |]\n`);
    expect(lastVoice(next)).toBe("A,2 A,2 | G4 | G4 |]\n");
  });

  it("does not take other words above the notes for chords", () => {
    const next = added(`${HEAD}K:C\n"Fine"G4 | "^F"c4 |]\n`);
    expect(lastVoice(next)).toBe("E4 | G4 |]\n");
  });

  it("raises the leading note in a minor key", () => {
    const next = added(`${HEAD}K:Dm\nD4 | E2 A2 | D4 |]\n`);
    expect(lastVoice(next)).toBe("A,4 | ^C2 E2 | A,4 |]\n");
  });

  it("holds a tie on one note, even where the chord changes", () => {
    const next = added(`${HEAD}K:C\n"C"C4- | "F"C4 |]\n`);
    expect(lastVoice(next)).toBe("G,4- | G,4 |]\n");
  });

  it("goes below the upper note of a chord", () => {
    expect(lastVoice(added(`${HEAD}K:C\n"C"[EG]4 |]\n`))).toBe("E4 |]\n");
  });

  it("has the rhythm of the melody, with repeats, triplets and rests", () => {
    const abc =
      `${HEAD}K:G\n|: G>A (3(BAG) z | {c}d2 !f!!trill!B2 |1 A/B/c d2 :|2 G4 |\n` +
      `w: la la la\nM:3/4\nK:D\n[K:G] G2 (A | B3) |]\n`;
    const next = added(abc);
    const [melody, second] = played(next);
    const times = (notes: Sound[]): string[] =>
      notes.map(({ start, duration }) => `${start} ${duration}`);
    const plain = played(abc.replace("{c}", ""))[0];
    expect(times(second)).toEqual(times(plain));
    expect(melody.length).toBeGreaterThan(second.length);
    expect(lastVoice(next)).not.toMatch(/w:|\{/);
  });

  it("keeps changes of tempo and what stands between two notes", () => {
    const next = added(
      `${HEAD}K:C\n"C"C4 |\n[M:3/4][Q:"Fast" 1/4=200]!mf!(3uC2E2G2 z2 |]\n`,
    );
    const [melody, second] = played(next);
    expect(second.map(({ start }) => start)).toEqual(
      melody.map(({ start }) => start),
    );
    expect(lastVoice(next)).toContain("!mf!(3uG,2C2E2");
  });

  it("stays below the melody all the time", () => {
    const next = added(
      `${HEAD}K:Eb\nE=ABc | d_dcB | A^FGB | e4 |\nK:C\nc_BAG | C4 |]\n`,
    );
    const [melody, second] = played(next);
    second.forEach(({ pitch = 0 }, index) => {
      const gap = (melody[index].pitch ?? 0) - pitch;
      expect(gap).toBeGreaterThanOrEqual(3);
      expect(gap).toBeLessThanOrEqual(9);
    });
  });

  it("takes the voice of the selected note with its clef", () => {
    const abc =
      `${HEAD}%%score 1 2\nV:1\nV:2 name="Tuba" clef=bass\nK:C\n` +
      `V:1\nG4 |\nV:2\nC,4 |\nV:1\nc4 |]\nV:2\nE,4 |]\n`;
    const next = added(abc, abc.indexOf("E,4"));
    expect(next).toContain("%%score 1 2 3\n");
    expect(next).toContain('V:3 name="3. Stimme" clef=bass\n');
    expect(lastVoice(next)).toBe("G,,4 |\nC,4 |]\n");
    expect(lastVoice(added(abc))).toBe("E4 |\nG4 |]\n");
  });

  it("has nothing to suggest where no note is", () => {
    expect(added(`${HEAD}K:C\nz4 | z4 |]\n`)).toBeNull();
  });
});
