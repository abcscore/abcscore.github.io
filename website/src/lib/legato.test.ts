/**
 * Tests for notes under a slur.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { attackOf, legatoName, withSlurs } from "./legato";

/** Notes of one trumpet: pitch, start and end, a slurred one reaches on. */
function notes(
  ...rows: [number, number, number][]
): Parameters<typeof withSlurs>[0] {
  return rows.map(([pitch, start, end]) => ({
    pitch,
    start,
    end,
    instrument: "trumpet",
    volume: 90,
  }));
}

const names = (list: ReturnType<typeof withSlurs>): string[] =>
  list.map(({ instrument }) => instrument);

describe("withSlurs", () => {
  it("starts only the first note of a slur anew", () => {
    const slur = notes([60, 0, 0.251], [62, 0.25, 0.501], [64, 0.5, 0.75]);
    const legato = legatoName("trumpet");
    expect(names(withSlurs(slur, 2))).toEqual(["trumpet", legato, legato]);
  });

  it("lets a note go a little earlier where the next one comes in", () => {
    const [first, second] = withSlurs(
      notes([60, 0, 0.251], [62, 0.25, 0.5]),
      2,
    );
    expect(first.end).toBeCloseTo(0.231);
    expect(second.end).toBe(0.5);
  });

  it("leaves notes without a slur alone", () => {
    const plain = notes([60, 0, 0.25], [62, 0.25, 0.5], [62, 0.5, 0.75]);
    expect(withSlurs(plain, 2)).toEqual(plain);
  });

  it("holds two equal notes under a slur of their own like a tie", () => {
    const [held, next, ...rest] = withSlurs(
      notes([60, 0, 0.501], [60, 0.5, 1], [62, 1, 1.25]),
      2,
    );
    expect(held).toMatchObject({ pitch: 60, start: 0, end: 1 });
    expect(next).toMatchObject({ pitch: 62, instrument: "trumpet" });
    expect(rest).toEqual([]);
  });

  it("strikes a repeated note within a longer slur again", () => {
    const slur = notes([60, 0, 0.251], [62, 0.25, 0.501], [62, 0.5, 0.75]);
    expect(names(withSlurs(slur, 2))).toEqual([
      "trumpet",
      legatoName("trumpet"),
      "trumpet",
    ]);
  });

  it("strikes every note of instruments that cannot hold a tone", () => {
    const slur = notes([60, 0, 0.251], [62, 0.25, 0.5]).map((note) => ({
      ...note,
      instrument: "acoustic_grand_piano",
    }));
    expect(withSlurs(slur, 2)).toEqual(slur);
  });

  it("connects chords under a slur", () => {
    const slur = notes(
      [60, 0, 0.501],
      [64, 0, 0.501],
      [62, 0.5, 1],
      [65, 0.5, 1],
    );
    const legato = legatoName("trumpet");
    expect(names(withSlurs(slur, 2))).toEqual([
      "trumpet",
      "trumpet",
      legato,
      legato,
    ]);
  });
});

describe("attackOf", () => {
  it("finds where a tone has reached its loudness", () => {
    const rate = 10_000;
    const samples = Float32Array.from({ length: rate }, (_value, index) => {
      const loudness = Math.min(1, Math.max(0, index / rate - 0.03) / 0.1);
      return loudness * Math.sin(index);
    });
    const seconds = attackOf(samples, rate) / rate;
    expect(seconds).toBeGreaterThan(0.09);
    expect(seconds).toBeLessThan(0.14);
  });

  it("is none for silence", () => {
    expect(attackOf(new Float32Array(1000), 10_000)).toBe(0);
  });
});
