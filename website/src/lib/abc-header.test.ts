/**
 * Tests for reading the header of an ABC tune.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { parseAbcHeader } from "./abc-header";

const DEMO_TUNE = `X:1
T:Alle Jahre wieder
C:Friedrich Silcher
M:4/4
L:1/8
Q:1/4=120
K:C
V:1 clef=treble name="1. Stimme"
G3AG2F2|E4D4|
V:2 clef=treble octave=0 name="2. Stimme"
E3FE2(D2|D2)C4B,2|
`;

describe("parseAbcHeader", () => {
  it("recognises a drum part by its clef", () => {
    const abc =
      'X:1\nV:1 clef=treble name="perc"\nV:D clef=perc name="Schlagzeug"\nK:C\nc';
    expect(parseAbcHeader(abc).voices).toEqual([
      { id: "1", name: "perc", percussion: false },
      { id: "D", name: "Schlagzeug", percussion: true },
    ]);
  });

  it("reads title, composer and voices of the demo tune", () => {
    expect(parseAbcHeader(DEMO_TUNE)).toEqual({
      title: "Alle Jahre wieder",
      composer: "Friedrich Silcher",
      voices: [
        { id: "1", name: "1. Stimme", percussion: false },
        { id: "2", name: "2. Stimme", percussion: false },
      ],
    });
  });

  it("gives a tune without V: fields a single voice", () => {
    const header = parseAbcHeader("X:1\nT:Scale\nK:C\nCDEF|");
    expect(header.voices).toEqual([{ id: "1", name: "", percussion: false }]);
    expect(header.composer).toBe("");
  });

  it("lists a voice once, however often it is continued", () => {
    const abc = 'X:1\nK:C\nV:S name="Sopran"\nCDEF|\nV:A\nEFGA|\nV:S\nGABc|';
    expect(parseAbcHeader(abc).voices).toEqual([
      { id: "S", name: "Sopran", percussion: false },
      { id: "A", name: "", percussion: false },
    ]);
  });

  it("finds inline voice fields", () => {
    const abc = "X:1\nK:C\n[V:1] CDEF|\n[V:2] EFGA|";
    expect(parseAbcHeader(abc).voices.map((voice) => voice.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("keeps the first title and ignores later tunes", () => {
    const abc =
      "X:1\nT:First\nT:Subtitle\nK:C\nCDEF|\n\nX:2\nT:Second\nV:9\nK:C\nC|";
    const header = parseAbcHeader(abc);
    expect(header.title).toBe("First");
    expect(header.voices).toEqual([{ id: "1", name: "", percussion: false }]);
  });

  it("handles Windows line endings", () => {
    expect(parseAbcHeader("X:1\r\nT:Tune\r\nK:C\r\n").title).toBe("Tune");
  });
});
