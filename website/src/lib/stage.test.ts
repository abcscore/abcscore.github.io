/**
 * Tests for turning the pages of a sheet.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import {
  firstZoom,
  followedPage,
  leavesSheet,
  nextZoom,
  turnedPage,
} from "./stage";

/** A title of 50 pixels, then eight lines of 100. */
const LINES = Array.from({ length: 8 }, (_line, index) => ({
  top: 50 + index * 100,
  bottom: 150 + index * 100,
}));
const HEIGHT = 380;

const seen = (top: number): { top: number; height: number } => ({
  top,
  height: HEIGHT,
});

describe("turnedPage", () => {
  it("goes on with the first line that was cut off, and back again", () => {
    expect(turnedPage(LINES, seen(0), 1)).toBe(350);
    expect(turnedPage(LINES, seen(350), 1)).toBe(650);
    expect(turnedPage(LINES, seen(650), 1)).toBe(650);
    expect(turnedPage(LINES, seen(650), -1)).toBe(350);
    expect(turnedPage(LINES, seen(350), -1)).toBe(0);
    expect(turnedPage(LINES, seen(0), -1)).toBe(0);
  });

  it("gets through a line higher than the screen", () => {
    const high = [
      { top: 0, bottom: 900 },
      { top: 900, bottom: 1000 },
    ];
    expect(turnedPage(high, seen(0), 1)).toBe(HEIGHT);
    expect(turnedPage(high, seen(900), -1)).toBe(900 - HEIGHT);
  });

  it("stays where there are no lines", () => {
    expect(turnedPage([], seen(0), 1)).toBe(0);
    expect(turnedPage([], seen(0), -1)).toBe(0);
  });
});

describe("followedPage", () => {
  it("turns when the next line is out of sight", () => {
    expect(followedPage(LINES, seen(0), 160)).toBe(0);
    expect(followedPage(LINES, seen(0), 260)).toBe(250);
    expect(followedPage(LINES, seen(550), 60)).toBe(50);
    expect(followedPage(LINES, seen(520), 760)).toBe(520);
    expect(followedPage([], seen(0), 60)).toBe(0);
  });
});

describe("leavesSheet", () => {
  const lines = [
    { top: 50, bottom: 150 },
    { top: 150, bottom: 250 },
  ];

  it("does so only when the last or the first line is seen", () => {
    expect(leavesSheet(lines, { top: 0, height: 200 }, 1)).toBe(false);
    expect(leavesSheet(lines, { top: 100, height: 200 }, 1)).toBe(true);
    expect(leavesSheet(lines, { top: 100, height: 200 }, -1)).toBe(false);
    expect(leavesSheet(lines, { top: 0, height: 200 }, -1)).toBe(true);
  });
});

describe("zoom", () => {
  it("steps through the sizes and stops at the ends", () => {
    expect(nextZoom(1, 1)).toBe(1.25);
    expect(nextZoom(1, -1)).toBe(0.8);
    expect(nextZoom(1.25 ** 4, 1)).toBe(1.25 ** 4);
    expect(nextZoom(1.25 ** -2, -1)).toBe(1.25 ** -2);
  });

  it("starts with what was chosen, larger on a phone", () => {
    expect(firstZoom("1.25", 1000)).toBe(1.25);
    expect(firstZoom("nonsense", 1000)).toBe(1);
    expect(firstZoom(null, 390)).toBe(1.5625);
  });
});
