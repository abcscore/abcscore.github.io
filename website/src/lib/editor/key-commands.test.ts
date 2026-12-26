/**
 * Tests for the keyboard of the note editor.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { commandForKey } from "./key-commands";

describe("commandForKey", () => {
  it("writes notes with letters, the German H included", () => {
    expect(commandForKey("c", false, false)).toEqual({
      kind: "letter",
      letter: "C",
      chord: false,
      near: null,
    });
    expect(commandForKey("H", false, true)).toMatchObject({
      letter: "B",
      chord: true,
    });
  });

  it("moves by steps and by octaves", () => {
    expect(commandForKey("ArrowUp", false, false)).toEqual({
      kind: "pitch",
      steps: 1,
    });
    expect(commandForKey("ArrowDown", true, false)).toEqual({
      kind: "pitch",
      steps: -7,
    });
  });

  it("sets note values with the digits", () => {
    expect(commandForKey("5", false, false)).toEqual({
      kind: "length",
      value: { numerator: 1, denominator: 4 },
    });
  });

  it("leaves shortcuts of the browser alone", () => {
    expect(commandForKey("c", true, false)).toBeNull();
    expect(commandForKey("F5", false, false)).toBeNull();
    expect(commandForKey("ArrowLeft", false, false)).toBeNull();
  });

  it("knows delete, rest and bar line", () => {
    expect(commandForKey("Delete", false, false)).toEqual({ kind: "delete" });
    expect(commandForKey("0", false, false)).toEqual({ kind: "rest" });
    expect(commandForKey("|", false, false)).toEqual({ kind: "bar" });
  });
});
