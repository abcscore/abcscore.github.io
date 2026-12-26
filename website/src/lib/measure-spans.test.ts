import { describe, expect, it } from "vitest";
import { clicksOf, measureSpans, passageOf } from "./measure-spans";

/** Eight beats of 100 ms: a pickup, two measures of three, a last beat. */
const TIMINGS = [
  { milliseconds: 0, measureNumber: 0 },
  { milliseconds: 100, measureNumber: 1, measureStart: true },
  { milliseconds: 200, measureNumber: 1 },
  { milliseconds: 400, measureNumber: 2, measureStart: true },
  { milliseconds: 700, measureNumber: 3, measureStart: true },
  { milliseconds: 800 },
];
const BEAT = 1 / 8;
const FULL = 3 / 8;

describe("measureSpans", () => {
  it("counts a pickup as 0", () => {
    expect(measureSpans(TIMINGS, 800, FULL)).toEqual([
      { number: 0, from: 0, to: 1 / 8 },
      { number: 1, from: 1 / 8, to: 4 / 8 },
      { number: 2, from: 4 / 8, to: 7 / 8 },
      { number: 3, from: 7 / 8, to: 1 },
    ]);
  });

  it("starts with 1 if the first measure is full, and knows empty tunes", () => {
    const [first] = measureSpans(TIMINGS.slice(1), 800, 1 / 8);
    expect(first.number).toBe(2);
    expect(measureSpans([], 0, 0)).toEqual([]);
  });
});

describe("passageOf", () => {
  const spans = measureSpans(TIMINGS, 800, FULL);

  it("goes from the start of the first to the end of the last measure", () => {
    expect(passageOf(spans, 1, 2)).toEqual({ from: 1 / 8, to: 7 / 8 });
    expect(passageOf(spans, 2, 2)).toEqual({ from: 4 / 8, to: 7 / 8 });
  });

  it("ends with the tune if the last measure is beyond it", () => {
    expect(passageOf(spans, 2, 99)).toEqual({ from: 4 / 8, to: 1 });
    expect(passageOf(spans, 99, 99)).toBeNull();
  });
});

describe("clicksOf", () => {
  it("stresses the start of a measure, but not a pickup", () => {
    const clicks = clicksOf(measureSpans(TIMINGS, 800, FULL), BEAT, FULL);
    expect(clicks.map(({ at }) => Math.round(at * 8))).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(clicks.map(({ accent }) => Number(accent)).join("")).toBe(
      "01001001",
    );
  });

  it("goes on counting in a measure that a repeat cuts in two", () => {
    const spans = [
      { number: 1, from: 0, to: 3 / 8 },
      { number: 2, from: 3 / 8, to: 5 / 8 },
      { number: 3, from: 5 / 8, to: 6 / 8 },
    ];
    const clicks = clicksOf(spans, BEAT, FULL);
    expect(clicks.map(({ accent }) => Number(accent)).join("")).toBe("100100");
  });
});
