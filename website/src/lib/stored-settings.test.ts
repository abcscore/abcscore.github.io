/**
 * Tests for reading the remembered settings.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { EMPTY_SETTINGS, parseSettings } from "./stored-settings";

describe("parseSettings", () => {
  it("starts empty without stored text", () => {
    expect(parseSettings(null)).toEqual(EMPTY_SETTINGS);
  });

  it("starts empty with broken text", () => {
    expect(parseSettings("{not json")).toEqual(EMPTY_SETTINGS);
    expect(parseSettings("[1,2]")).toEqual(EMPTY_SETTINGS);
  });

  it("reads voices and tempos", () => {
    const text = JSON.stringify({
      voices: {
        Bass: { hidden: true, muted: false, program: 58, volume: 40 },
      },
      tempos: { "a.abc#0": 80 },
      defaultProgram: 56,
    });
    expect(parseSettings(text)).toEqual({
      voices: {
        Bass: { hidden: true, muted: false, program: 58, volume: 40 },
      },
      tempos: { "a.abc#0": 80 },
      defaultProgram: 56,
    });
  });

  it("repairs incomplete voices and drops unusable tempos", () => {
    const text = JSON.stringify({
      voices: {
        Bass: { hidden: "yes", program: "tuba", volume: 400 },
        Other: 5,
      },
      tempos: { a: "fast", b: -3, c: 90 },
    });
    expect(parseSettings(text)).toEqual({
      voices: {
        Bass: { hidden: false, muted: false, program: 0, volume: 100 },
      },
      tempos: { c: 90 },
      defaultProgram: 0,
    });
  });
});
