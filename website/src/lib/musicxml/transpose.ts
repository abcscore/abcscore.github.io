/**
 * Instruments that sound in another pitch than they are written in, such
 * as a trumpet in B flat: from the written notes to those that sound.
 *
 * @module
 */
import type { ScorePitch } from "./score";

/** How far an instrument sounds from what is written: letters, half steps. */
export type Transposition = { diatonic: number; chromatic: number };

/** The letters and how many half steps each is above C. */
const LETTERS = "CDEFGAB";
const HALF_STEPS: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** Half steps in an octave, and how many of them make a fifth. */
const OCTAVE = 12;
const FIFTH = 7;

/** The most flats or sharps a key has. */
const MOST_ACCIDENTALS = 7;

/**
 * Tells in which key an instrument sounds that is written in another one.
 *
 * @param fifths - the sharps (positive) or flats of the written key
 * @param transposition - how far the instrument sounds from that
 * @returns the sharps or flats of the key that sounds, as many as a key has
 */
export function soundingKey(
  fifths: number,
  { diatonic, chromatic }: Transposition,
): number {
  const sounding = fifths + FIFTH * chromatic - OCTAVE * diatonic;
  return Math.max(-MOST_ACCIDENTALS, Math.min(MOST_ACCIDENTALS, sounding));
}

/**
 * Tells which pitch sounds for a written one.
 *
 * @param pitch - the written pitch
 * @param transposition - how far the instrument sounds from that
 * @returns the pitch that sounds, as far from the written one as told
 */
export function soundingPitch(
  pitch: ScorePitch,
  { diatonic, chromatic }: Transposition,
): ScorePitch {
  const row =
    pitch.octave * LETTERS.length + LETTERS.indexOf(pitch.step) + diatonic;
  const octave = Math.floor(row / LETTERS.length);
  const step = LETTERS[row - octave * LETTERS.length];
  const sound =
    pitch.octave * OCTAVE + HALF_STEPS[pitch.step] + pitch.alter + chromatic;
  return {
    ...pitch,
    step,
    octave,
    alter: sound - octave * OCTAVE - HALF_STEPS[step],
  };
}

/**
 * Guesses how many letters lie between two pitches.
 *
 * @param chromatic - the half steps between them
 * @returns the letters of the most usual name for that distance
 */
export function lettersOf(chromatic: number): number {
  return Math.round((chromatic * LETTERS.length) / OCTAVE);
}
