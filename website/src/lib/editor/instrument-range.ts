/**
 * Which notes of a tune the chosen instruments cannot play: those above
 * their highest and below their lowest note.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { DrawnTune, VoiceState } from "../abc-voices";
import { drawVoiceChoices, toSource } from "../abc-voices";
import type { AbcProblem } from "./abc-problems";

/** A note as abcjs hands it to the synthesizer. */
type SoundingNote = {
  cmd?: string;
  pitch?: number;
  instrument?: number;
  startChar?: number;
  endChar?: number;
};

/** A stretch of notes that all lie too high or too low. */
type Stretch = Pick<AbcProblem, "kind" | "start" | "end" | "expected">;

/**
 * What a practised player reaches, by the number of the instrument in
 * General MIDI: the lowest and the highest note as they sound, in MIDI.
 */
const RANGES: ReadonlyMap<number, readonly [number, number]> = new Map(
  [
    "24 40 83",
    "25 40 83",
    "40 55 103",
    "41 48 91",
    "42 36 81",
    "43 28 67",
    "56 52 84",
    "57 40 74",
    "58 24 65",
    "59 52 84",
    "60 35 77",
    "64 56 88",
    "65 49 81",
    "66 44 76",
    "67 36 69",
    "68 58 91",
    "69 52 81",
    "70 34 75",
    "71 50 94",
    "72 74 108",
    "73 59 98",
  ].map((row) => {
    const [program, lowest, highest] = row.split(" ").map(Number);
    return [program, [lowest, highest]] as const;
  }),
);

/**
 * Finds the notes that are too high or too low for their instrument.
 *
 * @param abc - the ABC text of one tune
 * @param voices - the voices of that tune with their instruments
 * @param shift - semitones the tune sounds above what the text says
 * @returns one warning for every stretch of such notes, in the order of the
 *   text; `expected` holds the number of the instrument
 */
export function findRangeProblems(
  abc: string,
  voices: readonly VoiceState[],
  shift = 0,
): AbcProblem[] {
  const tune = drawVoiceChoices(abc, voices);
  const stretches = tracksOf(tune.abc, shift).flatMap((track) =>
    stretchesOf(tune, track),
  );
  const seen = new Set<number>();
  return stretches
    .filter(({ start }) => !seen.has(start) && seen.add(start))
    .sort((one, other) => one.start - other.start)
    .map((stretch) => {
      const before = abc.slice(0, stretch.start).split("\n");
      return {
        ...stretch,
        severity: "warning",
        fix: null,
        line: before.length,
        column: (before.at(-1) ?? "").length + 1,
        detail: "",
        found: "",
      };
    });
}

/** What every voice plays, in the order of the text and without repeats. */
function tracksOf(abc: string, shift: number): SoundingNote[][] {
  const tracks =
    abcjs.parseOnly(abc)[0]?.setUpAudio({ midiTranspose: shift }).tracks ?? [];
  return tracks.map((track) => {
    const notes = (track as SoundingNote[]).filter(
      ({ cmd, startChar }) => cmd === "note" && startChar !== undefined,
    );
    return notes.toSorted(
      (one, other) => (one.startChar ?? 0) - (other.startChar ?? 0),
    );
  });
}

/** Puts notes together that follow each other and miss on the same side. */
function stretchesOf(
  tune: DrawnTune,
  notes: readonly SoundingNote[],
): Stretch[] {
  const stretches: Stretch[] = [];
  let going: Stretch["kind"] | null = null;
  for (const { pitch = 0, instrument = -1, startChar, endChar } of notes) {
    const kind = missOf(pitch, instrument);
    const start = toSource(tune, startChar ?? -1);
    const end = toSource(tune, endChar ?? -1);
    const last = stretches.at(-1);
    if (kind && start !== null && end !== null) {
      if (last && going === kind) {
        last.end = Math.max(last.end, end);
      } else {
        stretches.push({ kind, start, end, expected: String(instrument) });
      }
    }
    going = kind;
  }
  return stretches;
}

/** On which side a note lies outside of what the instrument reaches. */
function missOf(pitch: number, instrument: number): Stretch["kind"] | null {
  const [lowest, highest] = RANGES.get(instrument) ?? [-Infinity, Infinity];
  return pitch > highest ? "tooHigh" : pitch < lowest ? "tooLow" : null;
}
