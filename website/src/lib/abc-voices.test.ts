/**
 * Tests for hiding voices and setting their instruments.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { parseAbcHeader } from "./abc-header";
import type { VoiceChoice, VoiceState } from "./abc-voices";
import {
  DEFAULT_VOICE_CHOICE,
  applyVoiceChoices,
  drawVoiceChoices,
  mutedIndexes,
  volumesOf,
  resolveVoices,
  toDrawn,
  toSource,
} from "./abc-voices";

const TRIO = `X:1
T:Trio
M:4/4
L:1/4
%%score [ 1 2 3 ]
V:1 clef=treble name="1. Stimme"
V:2 clef=treble name="2. Stimme"
V:3 clef=bass name="Bass"
K:C
V:1
C D E F |
V:2
E F G A |
V:3
C, C, C, C, |
V:1
G4 |
V:2
E4 |
V:3
C,4 |
`;

function voicesOf(
  abc: string,
  choices: Record<string, Partial<VoiceChoice>> = {},
): VoiceState[] {
  return resolveVoices(
    parseAbcHeader(abc).voices,
    Object.fromEntries(
      Object.entries(choices).map(([key, choice]) => [
        key,
        { ...DEFAULT_VOICE_CHOICE, ...choice },
      ]),
    ),
  );
}

/** Name and instrument of every track abcjs makes of a tune. */
function tracksOf(abc: string): string[] {
  const [tune] = abcjs.parseOnly(abc);
  expect(tune.warnings).toBeUndefined();
  return tune.setUpAudio({}).tracks.map((track) => {
    const name = track.find((event) => event.cmd === "text");
    const note = track.find((event) => event.cmd === "note");
    return `${name && "text" in name ? name.text : "-"}:${note && "instrument" in note ? note.instrument : "-"}`;
  });
}

describe("resolveVoices", () => {
  it("uses the defaults for untouched voices", () => {
    expect(voicesOf(TRIO)[1]).toEqual({
      id: "2",
      key: "2. Stimme",
      label: "2. Stimme",
      hidden: false,
      muted: false,
      program: 0,
      volume: 100,
      percussion: false,
    });
  });

  it("gives a drum part the drum channel, not an instrument", () => {
    const quartet = TRIO.replace("[ 1 2 3 ]", "[ 1 2 3 ] 4").replace(
      "K:C",
      'V:4 clef=perc name="Schlagzeug"\nK:C',
    );
    const abc = `${quartet}V:4\nc c c c |\n`;
    const text = applyVoiceChoices(abc, voicesOf(abc));
    expect(text.match(/MIDI program/g)).toHaveLength(3);
    expect(text).toContain("V:4\n%%MIDI channel 10\nc c c c |");
    expect(tracksOf(text)[3]).toBe("Schlagzeug:128");
  });

  it("finds the choices by voice name", () => {
    const voices = voicesOf(TRIO, { Bass: { hidden: true, program: 58 } });
    expect(voices[2]).toMatchObject({ hidden: true, program: 58 });
  });

  it("gives untouched voices the instrument set for all", () => {
    const voices = resolveVoices(
      parseAbcHeader(TRIO).voices,
      { Bass: { hidden: false, muted: false, program: 58, volume: 100 } },
      56,
    );
    expect(voices.map((voice) => voice.program)).toEqual([56, 56, 58]);
  });

  it("labels and keys a voice without a name", () => {
    const [voice] = voicesOf("X:1\nK:C\nCDEF|");
    expect(voice).toMatchObject({ key: "1", label: "Stimme 1" });
  });

  it("shows all voices rather than none", () => {
    const voices = voicesOf("X:1\nK:C\nCDEF|", { "1": { hidden: true } });
    expect(voices[0].hidden).toBe(false);
  });
});

describe("mutedIndexes", () => {
  it("counts only the voices that are not hidden", () => {
    const voices = voicesOf(TRIO, {
      "1. Stimme": { hidden: true },
      Bass: { muted: true },
    });
    expect(mutedIndexes(voices)).toEqual([1]);
    expect(volumesOf(voices)).toEqual([1, 1]);
  });
});

describe("applyVoiceChoices", () => {
  it("keeps all voices of an untouched tune", () => {
    expect(tracksOf(applyVoiceChoices(TRIO, voicesOf(TRIO)))).toEqual([
      "1. Stimme:0",
      "2. Stimme:0",
      "Bass:0",
    ]);
  });

  it("cuts out a hidden voice, also from the score directive", () => {
    const abc = applyVoiceChoices(
      TRIO,
      voicesOf(TRIO, { "2. Stimme": { hidden: true } }),
    );
    expect(abc).toContain("%%score [ 1 3 ]");
    expect(abc).not.toContain("E F G A");
    expect(abc).not.toContain("E4");
    expect(tracksOf(abc)).toEqual(["1. Stimme:0", "Bass:0"]);
  });

  it("leaves a single voice without empty brackets", () => {
    const abc = applyVoiceChoices(
      TRIO,
      voicesOf(TRIO, {
        "1. Stimme": { hidden: true },
        "2. Stimme": { hidden: true },
      }),
    );
    expect(abc).toContain("%%score [ 3 ]");
    expect(tracksOf(abc)).toEqual(["Bass:0"]);
  });

  it("gives every voice its own instrument", () => {
    const abc = applyVoiceChoices(
      TRIO,
      voicesOf(TRIO, { "1. Stimme": { program: 56 }, Bass: { program: 58 } }),
    );
    expect(tracksOf(abc)).toEqual(["1. Stimme:56", "2. Stimme:0", "Bass:58"]);
  });

  it("sets the instrument of a tune without voice fields", () => {
    const plain = "X:1\nT:Scale\nK:C\nCDEF|";
    const abc = applyVoiceChoices(
      plain,
      voicesOf(plain, { "1": { program: 73 } }),
    );
    expect(tracksOf(abc)).toEqual(["-:73"]);
  });

  it("handles inline voice fields", () => {
    const inline = "X:1\nL:1/4\nK:C\n[V:A] CDEF|\n[V:B] EFGA|\n";
    const abc = applyVoiceChoices(
      inline,
      voicesOf(inline, { A: { hidden: true }, B: { program: 71 } }),
    );
    expect(abc).not.toContain("CDEF");
    expect(tracksOf(abc)).toEqual(["-:71"]);
  });
});

describe("drawVoiceChoices", () => {
  it("finds every note of a shown voice back in the tune", () => {
    const drawn = drawVoiceChoices(
      TRIO,
      voicesOf(TRIO, { "2. Stimme": { hidden: true } }),
    );
    const place = drawn.abc.indexOf("C,4");
    const source = toSource(drawn, place);
    expect(source).toBe(TRIO.indexOf("C,4"));
    expect(toDrawn(drawn, TRIO.indexOf("C,4"))).toBe(place);
  });

  it("knows no place for added text or hidden voices", () => {
    const drawn = drawVoiceChoices(
      TRIO,
      voicesOf(TRIO, { "2. Stimme": { hidden: true } }),
    );
    expect(toSource(drawn, drawn.abc.indexOf("%%MIDI") + 2)).toBeNull();
    expect(toDrawn(drawn, TRIO.indexOf("E F G A") + 2)).toBeNull();
  });

  it("looks past an instrument set inside a line", () => {
    const tune = "X:1\nK:C\n[V:1] C D E F |\n[V:2] E F G A |\n";
    const drawn = drawVoiceChoices(tune, voicesOf(tune));
    const place = drawn.abc.indexOf("E F G A");
    expect(toSource(drawn, place)).toBe(tune.indexOf("E F G A"));
    expect(toDrawn(drawn, tune.indexOf("C D E F"))).toBe(
      drawn.abc.indexOf("C D E F"),
    );
  });
});
