/**
 * Tests for the remembered choices of the simulator.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_CONDITIONS } from "./performance";
import { DEFAULT_PREFERENCES, parsePreferences } from "./preferences";

describe("parsePreferences", () => {
  it("starts with the defaults when nothing is stored", () => {
    expect(parsePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("not json")).toEqual(DEFAULT_PREFERENCES);
    expect(parsePreferences("[1, 2]")).toEqual(DEFAULT_PREFERENCES);
  });

  it("reads back what was stored", () => {
    const stored = {
      tuneId: "carols/stille-nacht.abc",
      instruments: [null, 60, -1],
      tempo: 85,
      conditions: {
        ...DEFAULT_CONDITIONS,
        alcohol: 1.5,
        wind: 0.4,
        intonation: [1, 0.6],
      },
    };
    expect(parsePreferences(JSON.stringify(stored))).toEqual(stored);
  });

  it("replaces whatever is missing or broken by the default", () => {
    const text = JSON.stringify({
      tuneId: 7,
      instruments: [56, "horn", null],
      tempo: "fast",
      conditions: { wind: 0.8, alcohol: null, intonation: [1, "x", 0.2] },
    });
    expect(parsePreferences(text)).toEqual({
      ...DEFAULT_PREFERENCES,
      instruments: [56, null, null],
      conditions: { ...DEFAULT_CONDITIONS, wind: 0.8, intonation: [1, 0.2] },
    });
  });
});
