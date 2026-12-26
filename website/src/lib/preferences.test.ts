/**
 * Tests for the preferences of the settings window.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import {
  AUTO_SAVE_MINUTES,
  DEFAULT_PREFERENCES,
  limitedMinutes,
  parsePreferences,
} from "./preferences";

describe("parsePreferences", () => {
  it("starts with the defaults when nothing is stored", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
  });

  it("reads what was stored", () => {
    const stored = {
      language: "fr",
      startup: "empty",
      accent: "blue",
      lineNumbers: false,
      wrapLines: false,
      syntaxColors: false,
      autoSave: true,
      autoSaveMinutes: 2,
      followPlayback: false,
      metronome: true,
      countIn: true,
      viewTuning: "b",
      valves: "es",
    };
    expect(parsePreferences(JSON.stringify(stored))).toEqual(stored);
  });

  it("keeps the default for what is missing or unusable", () => {
    const text = JSON.stringify({
      language: "klingon",
      startup: "later",
      accent: "neon",
      lineNumbers: "no",
      autoSaveMinutes: "often",
    });
    expect(parsePreferences(text)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences('{"followPlayback":false}')).toEqual({
      ...DEFAULT_PREFERENCES,
      followPlayback: false,
    });
  });

  it("survives broken text", () => {
    expect(parsePreferences("{oops")).toEqual(DEFAULT_PREFERENCES);
  });
});

describe("limitedMinutes", () => {
  it("keeps whole minutes within the limits", () => {
    expect(limitedMinutes(10)).toBe(10);
    expect(limitedMinutes(2.6)).toBe(3);
  });

  it("stops at the limits", () => {
    expect(limitedMinutes(0)).toBe(AUTO_SAVE_MINUTES.least);
    expect(limitedMinutes(1000)).toBe(AUTO_SAVE_MINUTES.most);
  });

  it("takes the default for no number", () => {
    expect(limitedMinutes(Number.NaN)).toBe(AUTO_SAVE_MINUTES.initial);
    expect(limitedMinutes("5")).toBe(AUTO_SAVE_MINUTES.initial);
  });
});
