/**
 * A score as it is read from a MusicXML file, before it is written as ABC.
 *
 * @module
 */

import type { JumpSign } from "../jump-signs";

/** A length as a fraction of a whole note. */
export type Fraction = { num: number; den: number };

/** One pitch of a note or chord. */
export type ScorePitch = {
  /** The letter of the note, "C" to "B". */
  step: string;
  /** How many half steps it is raised - negative if lowered. */
  alter: number;
  /** The octave: 4 starts at middle C. */
  octave: number;
  /** Whether the file shows an accidental in front of it. */
  marked: boolean;
  /** Whether a tie leads on to the next note. */
  tied: boolean;
};

/** A syllable sung to a note. */
export type ScoreSyllable = {
  text: string;
  /** Whether the word goes on with the next syllable. */
  joined: boolean;
};

/** A note, a chord or a rest. */
export type ScoreEvent = {
  rest: boolean;
  /** A rest that only fills time and is not drawn. */
  hidden: boolean;
  /** The pitches: one for a note, several for a chord, none for a rest. */
  pitches: ScorePitch[];
  /** The length as it is written - in a tuplet the one before shrinking. */
  length: Fraction;
  /** The ratio of the tuplet the event belongs to, null outside of one. */
  tuplet: { actual: number; normal: number } | null;
  /** Whether a tuplet ends with the event. */
  tupletEnd: boolean;
  /** The grace notes in front of the event. */
  graces: ScorePitch[];
  /** How many slurs start and end at the event. */
  slurStarts: number;
  slurStops: number;
  /** What stands in front of the event in ABC: dynamics and signs. */
  marks: string[];
  /** The chord symbol above the event, empty without one. */
  chordSymbol: string;
  /** The syllables below the event, by the number of their verse. */
  lyrics: Record<string, ScoreSyllable>;
  /** Whether a beam joins the event to the next one. */
  beamed: boolean;
};

/** One measure of one staff. */
export type ScoreMeasure = {
  /** The key the measure stands in, as sharps (positive) or flats. */
  fifths: number;
  /** Changes of key, meter or clef in front of it, as ABC fields. */
  fields: string[];
  /** Whether a repeat starts with the measure. */
  repeatStart: boolean;
  /** The number of the ending that starts with it, empty without one. */
  ending: string;
  /** The bar line at its end, as ABC writes it. */
  closing: string;
  /** The signs at that bar line that send the player elsewhere. */
  signs?: JumpSign[];
  /** Whether a new line of the sheet starts with it. */
  newLine: boolean;
  /** The voices that sound at the same time on the staff. */
  layers: ScoreEvent[][];
};

/** One staff of the score - a voice in ABC. */
export type ScoreVoice = {
  name: string;
  shortName: string;
  /** The clef as ABC names it. */
  clef: string;
  /** How many staves its instrument has - the first of them counts them. */
  staves: number;
  measures: ScoreMeasure[];
};

/** A whole score. */
export type Score = {
  title: string;
  composer: string;
  /** The meter as ABC writes it, e.g. "3/4" or "C". */
  meter: string;
  /** The key as ABC writes it, e.g. "Bb" or "Am". */
  key: string;
  /** The tempo in quarter notes a minute, 0 if the file gives none. */
  tempo: number;
  /**
   * What the notes of the drums sound like, by the name of the note in ABC -
   * the names go by the sheet, not by the sound.
   */
  drums?: DrumMap;
  voices: ScoreVoice[];
};

/** A drum: its number in General MIDI and its note head, empty for none. */
export type Drum = { sound: number; head: string };

/** The drums by the name ABC gives to their place on the staff. */
export type DrumMap = Record<string, Drum>;

/** The accidentals of ABC, by how many half steps they raise a note. */
export const ACCIDENTALS: Readonly<Record<number, string>> = {
  [-2]: "__",
  [-1]: "_",
  0: "=",
  1: "^",
  2: "^^",
};

/** The octave whose notes ABC writes as plain capital letters. */
const CAPITAL_OCTAVE = 4;

/**
 * The name of a pitch in ABC, without an accidental.
 *
 * @param pitch - the pitch
 * @returns e.g. "f" or "B,"
 */
export function letterOf({
  step,
  octave,
}: Pick<ScorePitch, "step" | "octave">): string {
  return octave > CAPITAL_OCTAVE
    ? step.toLowerCase() + "'".repeat(octave - CAPITAL_OCTAVE - 1)
    : step.toUpperCase() + ",".repeat(CAPITAL_OCTAVE - octave);
}

/**
 * The name of a drum in ABC: for drums an accidental never holds on.
 *
 * @param pitch - the place of the drum on the staff
 * @returns e.g. "F" or "^f"
 */
export function drumName(pitch: ScorePitch): string {
  const sign =
    pitch.marked || pitch.alter !== 0 ? (ACCIDENTALS[pitch.alter] ?? "") : "";
  return sign + letterOf(pitch);
}

/** The accidentals that part drums which stand on the same place. */
const DRUM_ALTERS = [0, 1, -1];

/**
 * Gives a drum its place on the staff.
 *
 * @param drums - the drums that have a place already, changed here
 * @param place - where the drum is drawn
 * @param drum - the drum
 * @returns the place, with an accidental if another drum is there already -
 *   null if it is full
 */
export function placeDrum(
  drums: DrumMap,
  place: ScorePitch,
  drum: Drum,
): ScorePitch | null {
  const free = DRUM_ALTERS.map((alter) => ({
    ...place,
    alter,
    marked: false,
  })).find(
    (pitch) => (drums[drumName(pitch)]?.sound ?? drum.sound) === drum.sound,
  );
  if (free) {
    drums[drumName(free)] ??= drum;
  }
  return free ?? null;
}

/** A rest without a length, to be filled with what an event has. */
export function emptyEvent(): ScoreEvent {
  return {
    rest: true,
    hidden: false,
    pitches: [],
    length: { num: 0, den: 1 },
    tuplet: null,
    tupletEnd: false,
    graces: [],
    slurStarts: 0,
    slurStops: 0,
    marks: [],
    chordSymbol: "",
    lyrics: {},
    beamed: false,
  };
}

/**
 * Shortens a fraction.
 *
 * @param num - the numerator
 * @param den - the denominator, not 0
 * @returns the same value with the smallest whole numbers
 */
export function fraction(num: number, den: number): Fraction {
  let high = Math.abs(Math.round(num));
  let low = Math.abs(Math.round(den));
  while (low > 0) {
    [high, low] = [low, high % low];
  }
  const divisor = high || 1;
  return { num: Math.round(num) / divisor, den: Math.round(den) / divisor };
}
