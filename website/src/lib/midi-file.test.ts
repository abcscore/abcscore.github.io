import { describe, expect, it } from "vitest";
import { midiFile } from "./midi-file";
import { readMidi } from "./midi-import/read-midi";

const HEAD =
  "X:1\nT:B/9, \u00fc\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n%%MIDI program 56\n";

const ABC = "X:1\nM:6/8\nL:1/8\nQ:3/8=60\nK:C\nV:1\nc3 d3 |]\nV:2\nC6 |]\n";

/** What stands behind a mark in the file. */
function behind(bytes: Uint8Array, mark: number[], length: number): number[] {
  const at = bytes.findIndex((_byte, index) =>
    mark.every((value, offset) => bytes[index + offset] === value),
  );
  return at < 0 ? [] : [...bytes.slice(at + mark.length).slice(0, length)];
}

/** The tempo in microseconds a quarter note. */
function tempoOf(bytes: Uint8Array): number {
  const [high, middle, low] = behind(bytes, [0xff, 0x51, 0x03], 3);
  return high * 65536 + middle * 256 + low;
}

function pitchesOf(bytes: Uint8Array): number[] {
  return [...bytes].flatMap((byte, index) =>
    (byte & 0xf0) === 0x90 && (bytes[index + 2] ?? 0) > 0
      ? [bytes[index + 1]]
      : [],
  );
}

const all120 = { tempo: 120, mutedVoices: [] };

/** The notes of the file: pitch, start and end in ticks. */
function notesOf(
  abc: string,
  order?: { from: number; to: number }[],
): number[][] {
  const file = midiFile(abc, all120, 0, order) ?? new Uint8Array();
  return (readMidi(file)?.notes ?? []).map(({ pitch, start, end }) => [
    pitch,
    start,
    end,
  ]);
}

describe("midiFile", () => {
  const all = { tempo: 60, mutedVoices: [] };

  it("writes a file with the tempo of the playback", () => {
    const slow = midiFile(ABC, all, 0) ?? new Uint8Array();
    const fast = midiFile(ABC, { ...all, tempo: 120 }, 0) ?? new Uint8Array();
    expect(new TextDecoder().decode(slow.slice(0, 4))).toBe("MThd");
    expect(Math.round(tempoOf(slow) / tempoOf(fast))).toBe(2);
  });

  it("leaves out silent voices and moves the pitch", () => {
    const file = midiFile(ABC, { ...all, mutedVoices: [1] }, -2);
    expect(pitchesOf(file ?? new Uint8Array())).toEqual([70, 72]);
  });

  it("writes each note as long as it sounds", () => {
    expect(notesOf(`${HEAD}C .D z2 | [CE]3 .E |]\n`)).toEqual([
      [60, 0, 480],
      [62, 480, 640],
      [60, 1920, 3360],
      [64, 1920, 3360],
      [64, 3360, 3520],
    ]);
  });

  it("connects the notes under a slur", () => {
    const tune = `${HEAD}(CDDE) | (C C) z2 |]\n`;
    expect(notesOf(tune)).toEqual([
      [60, 0, 482],
      [62, 480, 960],
      [62, 960, 1442],
      [64, 1440, 1920],
      // Two equal notes are held, like a tie.
      [60, 1920, 2880],
    ]);
    const file = [...(midiFile(tune, all120, 0) ?? [])].join();
    expect(file.split("176,68,127")).toHaveLength(3);
    expect(file.split("176,68,0")).toHaveLength(3);
  });

  it("strikes every note of a piano and of a chord under a slur", () => {
    for (const tune of [
      `${HEAD.replace("56", "0")}(CDEF) |]\n`,
      `${HEAD}([CE][DF]) z2 |]\n`,
    ]) {
      expect([...(midiFile(tune, all120, 0) ?? [])].join()).not.toContain(
        "176,68,",
      );
    }
  });

  it("plays the parts in the order they sound", () => {
    const order = [
      { from: 0, to: 1 },
      { from: 0, to: 0.5 },
    ];
    expect(notesOf(`${HEAD}C2 D2 | E4 |]\n`, order)).toEqual([
      [60, 0, 960],
      [62, 960, 1920],
      [64, 1920, 3840],
      [60, 3840, 4800],
      [62, 4800, 5760],
    ]);
  });

  it("bends a note between two keys and lets go again", () => {
    const file = midiFile(`${HEAD}^/C2 D2 |]\n`, all120, 0) ?? [];
    expect([...file].join()).toContain("224,0,80,0,144,60");
    expect([...file].join()).toContain("224,0,64");
  });

  it("knows a text without a tune", () => {
    expect(midiFile("", all, 0)).toBeNull();
  });
});
