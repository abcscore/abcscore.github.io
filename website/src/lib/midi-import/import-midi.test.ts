/**
 * Tests for importing MIDI files as ABC text.
 *
 * @module
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { parseAbcHeader } from "../abc-header";
import { applyVoiceChoices, resolveVoices } from "../abc-voices";
import { findAbcProblems } from "../editor/abc-problems";
import { midiFile } from "../midi-file";
import { importMidi } from "./import-midi";

const TUNES = path.join(
  __dirname,
  "../../../../tunes/weihnachtslieder_poettschacher",
);

/** Ticks of a quarter note in the files of these tests. */
const QUARTER = 96;

/** An event of a track: the ticks since the last one, then its bytes. */
type Event = [number, ...number[]];

const bytesOf = (text: string): number[] =>
  [...text].map((letter) => letter.charCodeAt(0));
const long = (value: number): number[] => [
  (value >> 24) & 255,
  (value >> 16) & 255,
  (value >> 8) & 255,
  value & 255,
];

function file(...tracks: Event[][]): Uint8Array {
  return new Uint8Array([
    ...bytesOf("MThd"),
    ...long(6),
    ...[0, 1, 0, tracks.length, 0, QUARTER],
    ...tracks.flatMap((track) => {
      const body = track.flatMap(([wait, ...bytes]) => [
        ...(wait > 127 ? [0x80 | (wait >> 7)] : []),
        wait & 127,
        ...bytes,
      ]);
      return [...bytesOf("MTrk"), ...long(body.length), ...body];
    }),
  ]);
}

/** Notes one after another: pitch and length in ticks. */
function played(channel: number, ...notes: [number, number][]): Event[] {
  return notes.flatMap(([pitch, length]): Event[] => [
    [0, 0x90 | channel, pitch, 80],
    [length, 0x80 | channel, pitch, 0],
  ]);
}

function music(abc: string | null): string {
  return (abc ?? "").split(/^K:.*\n/m)[1]?.trim() ?? "";
}

/** When which note starts, as it is heard. */
function heard(abc: string): string[] {
  const [tune] = abcjs.parseOnly(
    applyVoiceChoices(abc, resolveVoices(parseAbcHeader(abc).voices, {})),
  );
  const notes = tune
    .setUpAudio({})
    .tracks.flat()
    .flatMap((item) =>
      item.cmd === "note" ? [`${item.start.toFixed(2)}/${item.pitch}`] : [],
    );
  return [...new Set(notes)].sort();
}

/** All examples take a while on a slow computer, in milliseconds. */
const ALL_EXAMPLES_TIMEOUT = 30_000;

describe("importMidi", () => {
  it("reads names, tempo, meter, key and lengths", () => {
    const abc = importMidi(
      file([
        [0, 0xff, 0x03, 3, ...bytesOf("Alt")],
        [0, 0xff, 0x51, 3, 0x0a, 0x2c, 0x2b],
        [0, 0xff, 0x58, 4, 3, 2, 24, 8],
        [0, 0xff, 0x59, 2, 0xfe, 0],
        ...played(0, [70, 96], [72, 48], [75, 48], [74, 192], [66, 96]),
      ]),
      "Lied",
    );
    expect(abc).toContain("T:Lied\nM:3/4\nL:1/8\nQ:1/4=90\n");
    expect(abc).toContain('V:1 clef=treble name="Alt"\nK:Bb\n');
    expect(music(abc)).toBe("B2 ce d2- | d2 ^F2 z2 |]");
  });

  it("writes what was played unevenly in plain notes", () => {
    const abc = importMidi(
      file(
        played(
          0,
          [60, 90],
          [62, 54],
          [64, 46],
          [65, 30],
          [67, 34],
          [69, 34],
          [71, 98],
        ),
      ),
      "",
    );
    expect(music(abc)).toBe("C2 DE (3:2:3FGA B2 |]");
  });

  it("puts notes at the same time into chords and voices", () => {
    const abc = importMidi(
      file([
        [0, 0x90, 60, 80],
        [0, 64, 80],
        [0, 72, 80],
        [96, 64, 0],
        [0, 60, 0],
        [0, 62, 80],
        [96, 62, 0],
        [0, 72, 0],
      ]),
      "",
    );
    expect(music(abc)).toBe("c4 z4 & [CE]2 D2 z4 |]");
  });

  it("gives the drums their own staff and sounds", () => {
    const abc = importMidi(file(played(9, [36, 5], [38, 5], [42, 5])), "");
    expect(abc).toContain("clef=perc");
    expect(abc).toContain("%%percmap F 36\n");
    expect(abc).toContain("%%percmap g 42 x\n");
  });

  it("changes key, meter and tempo with the measure", () => {
    const abc = importMidi(
      file(
        [
          [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20],
          [384, 0xff, 0x51, 3, 0x0f, 0x42, 0x40],
          [0, 0xff, 0x58, 4, 2, 2, 24, 8],
          [0, 0xff, 0x59, 2, 1, 0],
        ],
        played(0, [60, 384], [66, 192]),
      ),
      "",
    );
    expect(music(abc)).toBe("C8 | [K:G] [M:2/4] [Q:1/4=60] F4 |]");
  });

  it("knows what is no MIDI file, or one that is cut off", () => {
    expect(importMidi(new Uint8Array(bytesOf("X:1\nK:C\n")), "")).toBeNull();
    expect(importMidi(new Uint8Array(), "")).toBeNull();
    const whole = file(played(0, [60, 96], [62, 96]));
    expect(importMidi(whole.slice(0, 16), "")).toBeNull();
  });

  it(
    "sounds the same after a round trip, in all examples",
    () => {
      for (const name of readdirSync(TUNES)) {
        const abc = readFileSync(path.join(TUNES, name), "utf8");
        const [tune] = abcjs.parseOnly(abc);
        const chosen = applyVoiceChoices(
          abc,
          resolveVoices(parseAbcHeader(abc).voices, {}),
        );
        const midi = midiFile(
          chosen,
          { tempo: Math.round(tune.getBpm()), mutedVoices: [] },
          0,
        );
        const again = importMidi(midi ?? new Uint8Array(), name) ?? "";
        expect(findAbcProblems(again), name).toEqual([]);
        expect(heard(again), name).toEqual(heard(abc));
      }
    },
    ALL_EXAMPLES_TIMEOUT,
  );
});
