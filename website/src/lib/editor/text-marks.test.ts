/**
 * Tests for the marks in a text.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { TextMark } from "./text-marks";
import { changeEnd, markedLines } from "./text-marks";

/** The marked pieces of every line as "text=look". */
function looksIn(text: string, marks: readonly TextMark[]): string[] {
  return markedLines(text, marks).map((line) =>
    line
      .filter((piece) => piece.look !== "")
      .map((piece) => `${piece.text}=${piece.look}`)
      .join(","),
  );
}

describe("markedLines", () => {
  it("gives one entry for every line and loses nothing", () => {
    const text = "ab\n\ncde\n";
    const lines = markedLines(text, [{ start: 5, end: 6, look: "x" }]);
    expect(lines).toHaveLength(4);
    expect(
      lines.map((line) => line.map((piece) => piece.text).join("")).join("\n"),
    ).toBe(text);
  });

  it("cuts where marks overlap", () => {
    expect(
      looksIn("ab\ncdef", [
        { start: 3, end: 6, look: "x" },
        { start: 4, end: 7, look: "y" },
      ]),
    ).toEqual(["", "c=x,de=x y,f=y"]);
  });

  it("leaves out blanks around a mark and what follows its line", () => {
    expect(looksIn("a  bc \nd", [{ start: 1, end: 8, look: "x" }])).toEqual([
      "bc=x",
      "",
    ]);
  });

  it("keeps a mark that has no letters", () => {
    expect(looksIn("ab\n", [{ start: 2, end: 3, look: "x" }])).toEqual([
      "=x",
      "",
    ]);
    expect(looksIn("a  b", [{ start: 1, end: 3, look: "x" }])).toEqual([" =x"]);
    expect(looksIn("", [{ start: 0, end: 0, look: "x" }])).toEqual(["=x"]);
  });

  it("tells where a problem starts, once", () => {
    const [line] = markedLines("abcd", [
      { start: 1, end: 4, look: "x", problem: true },
      { start: 2, end: 3, look: "y", sounds: true },
    ]);
    expect(line.filter((piece) => piece.problem)).toHaveLength(1);
    expect(line.find((piece) => piece.problem)?.start).toBe(1);
    expect(line.find((piece) => piece.sounds)?.text).toBe("c");
  });
});

describe("changeEnd", () => {
  it("finds the place behind what is new", () => {
    expect(changeEnd("abc", "abXc")).toBe(3);
    expect(changeEnd("abXc", "abc")).toBe(2);
    expect(changeEnd("aa", "aaa")).toBe(3);
  });
});
