/**
 * Tests for the times the player shows.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { durationSeconds, formatClock } from "./playback-time";

describe("durationSeconds", () => {
  it("takes one second per beat at 60 bpm", () => {
    expect(durationSeconds(32, 60)).toBe(32);
  });

  it("halves the time at double tempo", () => {
    expect(durationSeconds(32, 120)).toBe(16);
  });

  it("gives 0 instead of dividing by zero", () => {
    expect(durationSeconds(32, 0)).toBe(0);
  });
});

describe("formatClock", () => {
  it("pads the seconds", () => {
    expect(formatClock(65.9)).toBe("1:05");
  });

  it("shows short times with a zero minute", () => {
    expect(formatClock(16)).toBe("0:16");
  });

  it("never goes below zero", () => {
    expect(formatClock(-3)).toBe("0:00");
  });
});
