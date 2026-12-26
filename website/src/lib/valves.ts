/**
 * Which valves a brass player presses for the notes of a tune, written as
 * small numbers under the notes.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { DrawnTune, Insertion } from "./abc-voices";
import { withInserted } from "./abc-voices";
import { parseNote } from "./editor/abc-note";
import type { Tuning } from "./transposition";
import { soundShift } from "./transposition";

/** A note as abcjs keeps it once it has worked out the sound. */
type HeardElement = {
  el_type?: string;
  startChar?: number;
  endChar?: number;
  midiPitches?: { pitch: number }[];
};

/**
 * The valves for every written note from the lowest one on, half step by
 * half step - 0 for none.
 */
const FINGERINGS = (
  "123 13 23 12 1 2 0 123 13 23 12 1 2 0 23 12 1 2 0 12 1 2 0 1 2 0 " +
  "23 12 1 2 0 12 1 2 0 1 2 0"
).split(" ");

/** The lowest written note with a fingering: the F sharp below middle C. */
const LOWEST = 54;

const OCTAVE = 12;

/** Where the written notes of a voice lie at least, on average: middle C. */
const LOWEST_AVERAGE = 60;

/**
 * A horn plays an octave higher in its overtones than a trumpet, and the
 * usual instruments in E flat are written an octave above the high ones.
 */
const RAISED: Readonly<Partial<Record<Tuning, number>>> = {
  es: OCTAVE,
  f: OCTAVE,
};

/** The clef of the drums. */
const DRUM_CLEF = "perc";

/**
 * Writes the valves under the notes.
 *
 * @remarks
 * Low instruments read the fingerings of a trumpet some octaves up, so a
 * voice is taken up until it lies where a trumpet plays. Chords, drums and notes
 * a tie leads to get none.
 *
 * @param tune - the text that is drawn
 * @param tuning - what the instrument is tuned in
 * @param shift - semitones the tune sounds above what the text says
 * @returns the text with the numbers, and its way back to the tune
 */
export function withValves(
  tune: DrawnTune,
  tuning: Tuning,
  shift = 0,
): DrawnTune {
  const insertions = voicesOf(tune.abc, shift).flatMap((voice) => {
    const written = voice.map(
      ({ pitch }) => pitch - soundShift(tuning) + (RAISED[tuning] ?? 0),
    );
    const average = written.reduce((sum, one) => sum + one, 0) / written.length;
    const missing = Math.max(
      LOWEST - Math.min(...written),
      LOWEST_AVERAGE - average,
      0,
    );
    const up = Math.ceil(missing / OCTAVE) * OCTAVE;
    return voice.flatMap(({ at }, index): Insertion[] => {
      const valves = FINGERINGS[written[index] + up - LOWEST];
      return valves ? [{ at, text: `"_${valves}"` }] : [];
    });
  });
  return withInserted(tune, insertions);
}

/** The single notes of every voice: how they sound and where they stand. */
function voicesOf(
  abc: string,
  shift: number,
): { pitch: number; at: number }[][] {
  const [tune] = abcjs.parseOnly(abc);
  // This notes at every element how it sounds.
  tune?.setUpAudio({ midiTranspose: shift });
  const voices = new Map<string, { pitch: number; at: number }[]>();
  for (const line of tune?.lines ?? []) {
    (line.staff ?? []).forEach((staff, staffIndex) => {
      const drums = (staff.clef?.type as string) === DRUM_CLEF;
      (drums ? [] : (staff.voices ?? [])).forEach((elements, voiceIndex) => {
        const key = `${staffIndex}.${voiceIndex}`;
        const notes = voices.get(key) ?? [];
        voices.set(key, notes);
        for (const element of elements as HeardElement[]) {
          const { midiPitches = [], startChar = 0, endChar = 0 } = element;
          if (element.el_type === "note" && midiPitches.length === 1) {
            const prefix = parseNote(abc.slice(startChar, endChar))?.prefix;
            notes.push({
              pitch: midiPitches[0].pitch,
              at: startChar + (prefix?.length ?? 0),
            });
          }
        }
      });
    });
  }
  return [...voices.values()].filter((notes) => notes.length > 0);
}
