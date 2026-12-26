/**
 * Tests for the colouring of ABC text.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { AbcToken } from "./abc-highlight";
import { highlightAbc, lookOfLine } from "./abc-highlight";

function kinds(line: string): string[] {
  return highlightAbc(line)[0].map((token) => `${token.kind}:${token.text}`);
}

describe("lookOfLine", () => {
  it("puts together what looks the same", () => {
    const [line] = highlightAbc("^F2 (3ABc !p!z/ | G");
    expect(lookOfLine(line)).toEqual([
      { look: "", text: "^F2 (3ABc " },
      { look: "abc-decoration", text: "!p!" },
      { look: "", text: "z/ " },
      { look: "abc-bar", text: "|" },
      { look: "", text: " G" },
    ]);
  });
});

describe("highlightAbc", () => {
  it("gives every line again when its parts are joined", () => {
    const abc =
      'X:1\nT:Lied % schön\n%%score 1 2\n"Gm"!p!(3ABc ^f2- f/2z|]\nw: la la';
    const joined = highlightAbc(abc)
      .map((line: AbcToken[]) => line.map((token) => token.text).join(""))
      .join("\n");
    expect(joined).toBe(abc);
  });

  it("knows fields, their values and comments behind them", () => {
    expect(kinds("K:Bb % Tonart")).toEqual([
      "field:K:",
      "value:Bb ",
      "comment:% Tonart",
    ]);
  });

  it("takes the line that starts a tune as a whole", () => {
    expect(kinds("X:1")).toEqual(["index:X:1"]);
  });

  it("knows comments, directives and lyrics", () => {
    expect(kinds("% Hinweis")).toEqual(["comment:% Hinweis"]);
    expect(kinds("%%score 1 2")).toEqual(["directive:%%score 1 2"]);
    expect(kinds("w:Stil-le Nacht")).toEqual([
      "field:w:",
      "lyric:Stil-le Nacht",
    ]);
  });

  it("splits a line of music", () => {
    expect(kinds('"Gm"!p!^f2 z|')).toEqual([
      'string:"Gm"',
      "decoration:!p!",
      "modifier:^",
      "note:f",
      "length:2",
      "plain: ",
      "rest:z",
      "bar:|",
    ]);
  });

  it("knows bar lines, repeats, endings and inline fields", () => {
    expect(kinds("|:A:|[1B|]")).toEqual([
      "bar:|:",
      "note:A",
      "bar::|",
      "bar:[1",
      "note:B",
      "bar:|]",
    ]);
    expect(kinds("[K:G]c")).toEqual(["field:[K:G]", "note:c"]);
  });

  it("knows slurs, ties, tuplets, chords and octaves", () => {
    expect(kinds("(3ABc [CE]- c'")).toEqual([
      "mark:(3",
      "note:A",
      "note:B",
      "note:c",
      "plain: ",
      "mark:[",
      "note:C",
      "note:E",
      "mark:]",
      "mark:-",
      "plain: ",
      "note:c",
      "modifier:'",
    ]);
  });
});
