/**
 * Which chord goes with a melody: the chords of a key, those written above
 * the notes, and the one that fits a measure best.
 *
 * @module
 */
import type { NoteToken } from "./abc-note";
import type { Sound } from "./accidentals";
import { measuresOf } from "./accidentals";
import type { KeySignature, ScoreItem } from "./score-items";
import { itemAt } from "./score-items";

/** A letter as its place above C, and how far it is raised. */
export type Tone = { letter: number; alter: number };

/** The tones of a chord, the root first. */
export type Chord = readonly Tone[];

/** The scale a piece of the tune stands in. */
export type Scale = { key: KeySignature; tonic: number; minor: boolean };

/** An element of the melody: the note it plays, if it does. */
export type Step = {
  item: ScoreItem;
  token: NoteToken | null;
  sound: Sound | null;
};

/** The letters of an octave, and where each lies in half steps above C. */
export const LETTERS = "CDEFGAB";
const HALF_STEPS = "C D EF G A B";
const OCTAVE = 12;
/** The half steps between two neighbours in the circle of fifths. */
const FIFTH = 7;

/** A chord takes every other letter. */
export const THIRD = 2;
/** The degrees of the scale most melodies get along with. */
const DEGREES = { first: 0, fourth: 3, fifth: 4 };
/** The half steps of the chords above their root, by what is written. */
const MAJOR = "4 7";
const MINOR = "3 7";
const CHORDS: Readonly<Record<string, string>> = {
  m: MINOR,
  min: MINOR,
  "-": MINOR,
  dim: "3 6",
  aug: "4 8",
  "+": "4 8",
};

/** The signs behind the letter of a chord or key. */
const SIGNS: Readonly<Record<string, number>> = { "#": 1, b: -1 };

/** Words above a note, chord symbols among them. */
const QUOTED = /"([^"\n]*)"/g;
/** What a chord symbol looks like. */
export const CHORD_SYMBOL =
  /^([A-G])([#b]?)(min|m(?!aj)|dim|aug|[-+])?(?:\d|maj|add|sus|[#b]\d|[()])*(?:\/[A-G][#b]?)?$/;

/** The degrees whose chords are offered for a key, by how it sounds. */
const OFFERED = { major: "0 1 2 3 4 5", minor: "0 2 3 4 5 6" };
/** How far a third lies above the root of a minor chord. */
const MINOR_THIRD = 3;

/** The letters in the order a key raises them. */
const SHARPS = "FCGDAEB";
/** How many signs a mode has less than the major key of its tonic. */
const MODES: Readonly<Record<string, number>> = {
  m: 3,
  min: 3,
  aeo: 3,
  mix: 1,
  dor: 2,
  phr: 4,
  loc: 5,
  lyd: -1,
};
/** How many letters tell a mode. */
const MODE_LETTERS = 3;

/** The key of the tune, and the word that makes it a minor one. */
const KEY_FIELD = /^K:\s*([A-G])([#b]?)\s*(\w*)/m;
const MINOR_WORD = /^(?:m|min\w*|aeo\w*)$/i;

/**
 * A voice with the notes that lead it.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param cursor - a place in the voice - null takes the first voice
 * @returns the elements of the voice, and its notes measure by measure
 */
export function melodyOf(
  abc: string,
  items: readonly ScoreItem[],
  cursor: number | null,
): { voice: ScoreItem[]; measures: Step[][] } {
  const melody = itemAt(items, cursor) ?? items[0];
  const voice = items.filter((item) => item.voice === melody?.voice);
  const measures = measuresOf(abc, voice).map((readings) =>
    readings.map(({ item, token, heard }) => ({
      item,
      token,
      sound: heard.at(-1) ?? null,
    })),
  );
  return { voice, measures };
}

/** The chord that holds most of a measure. */
export function likelyChord(
  steps: readonly Step[],
  scale: Scale,
  outer: boolean,
): Chord {
  const { first, fourth, fifth } = DEGREES;
  const weights = [first, fifth, fourth].map((degree) => {
    const chord = chordOn(scale, degree);
    const weight = steps.reduce((sum, { token, sound }, index) => {
      const { numerator, denominator } = token?.length ?? {
        numerator: 0,
        denominator: 1,
      };
      const fits = sound && chord.some((tone) => sameTone(tone, sound));
      // The first note of a measure tells most about its chord.
      const stress = index === 0 ? 2 : 1;
      return sum + (fits ? (stress * numerator) / denominator : 0);
    }, 0);
    return { chord, weight };
  });
  const [home] = weights;
  // A tune starts and ends at home, if its notes allow it.
  return outer && home.weight > 0
    ? home.chord
    : weights.reduce((best, other) =>
        other.weight > best.weight ? other : best,
      ).chord;
}

/**
 * The chords most tunes in a key get along with.
 *
 * @param abc - the ABC text of one tune - its key field counts
 * @returns their symbols from the tonic on, the seventh chord of the fifth
 *   degree behind the plain one
 */
export function chordsOfKey(abc: string): string[] {
  const key = signatureIn(abc);
  const scale = scaleOf(key, modeOf(abc, key));
  const degrees = OFFERED[scale.minor ? "minor" : "major"].split(" ");
  return degrees.map(Number).flatMap((degree) => {
    const name = nameOf(chordOn(scale, degree));
    return degree === DEGREES.fifth ? [name, `${name}7`] : [name];
  });
}

/** The symbol of a chord, e.g. `Bbm`. */
export function nameOf([root, third]: Chord): string {
  const sign = root.alter < 0 ? "b" : "#";
  const minor = modulo(pitchClass(third) - pitchClass(root)) === MINOR_THIRD;
  return `${LETTERS[root.letter]}${sign.repeat(Math.abs(root.alter))}${minor ? "m" : ""}`;
}

/** The chord on a degree of the scale. */
function chordOn({ key, tonic, minor }: Scale, degree: number): Chord {
  const tones = scaleTones(key);
  const root = tonic + degree;
  const leading = minor && degree === DEGREES.fifth ? 1 : 0;
  return [root, root + THIRD, root + 2 * THIRD].map((place, index) => {
    const tone = tones[place % LETTERS.length];
    return index === 1 ? { ...tone, alter: tone.alter + leading } : tone;
  });
}

/** The chord symbol in front of a note, if there is one. */
export function chordAbove(token: NoteToken | null): Chord | null {
  const symbol = [...(token?.prefix ?? "").matchAll(QUOTED)]
    .map(([, words]) => CHORD_SYMBOL.exec(words.trim()))
    .findLast((found) => found !== null);
  let chord: Chord | null = null;
  if (symbol) {
    const [, letter, sign, kind = ""] = symbol;
    const root = { letter: LETTERS.indexOf(letter), alter: SIGNS[sign] ?? 0 };
    const above = (CHORDS[kind] ?? MAJOR).split(" ").map(Number);
    chord = [
      root,
      ...above.map((halfSteps, index) => {
        const place = (root.letter + (index + 1) * THIRD) % LETTERS.length;
        const plain = { letter: place, alter: 0 };
        const wanted = pitchClass(root) + halfSteps;
        return { letter: place, alter: nearest(wanted - pitchClass(plain)) };
      }),
    ];
  }
  return chord;
}

/** How far the tonic lies above the one of the major key, in half steps. */
export function modeOf(
  abc: string,
  key: KeySignature,
): { above: number; minor: boolean } {
  const [, letter, sign = "", word = ""] = KEY_FIELD.exec(abc) ?? [];
  const tonic = letter
    ? pitchClass({ letter: LETTERS.indexOf(letter), alter: SIGNS[sign] ?? 0 })
    : majorTonic(key);
  return {
    above: modulo(tonic - majorTonic(key)),
    minor: MINOR_WORD.test(word),
  };
}

/** The signs of the key the header of a tune names. */
function signatureIn(abc: string): KeySignature {
  const [, letter = "C", sign = "", word = ""] = KEY_FIELD.exec(abc) ?? [];
  const mode =
    MODES[word.toLowerCase()] ??
    MODES[word.toLowerCase().slice(0, MODE_LETTERS)] ??
    0;
  const fifths =
    SHARPS.indexOf(letter) - 1 + (SIGNS[sign] ?? 0) * SHARPS.length - mode;
  const raised =
    fifths < 0 ? [...SHARPS].slice(fifths) : [...SHARPS].slice(0, fifths);
  return Object.fromEntries(raised.map((name) => [name, Math.sign(fifths)]));
}

/** The scale of a key signature, in the mode of the tune. */
export function scaleOf(
  key: KeySignature,
  { above, minor }: ReturnType<typeof modeOf>,
): Scale {
  const wanted = modulo(majorTonic(key) + above);
  const tonic = scaleTones(key).findIndex(
    (tone) => modulo(pitchClass(tone)) === wanted,
  );
  return { key, tonic: Math.max(0, tonic), minor };
}

/** The tonic of the major key with a signature, in half steps above C. */
function majorTonic(key: KeySignature): number {
  const fifths = Object.values(key).reduce((sum, alter) => sum + alter, 0);
  return modulo(fifths * FIFTH);
}

/** The seven tones of a key, from C on. */
export function scaleTones(key: KeySignature): Chord {
  return Array.from(LETTERS, (name, letter) => ({
    letter,
    alter: key[name] ?? 0,
  }));
}

/** Whether a note plays a tone, in whatever octave. */
export function sameTone({ letter, alter }: Tone, sound: Sound): boolean {
  return letter === letterOf(sound.step) && alter === sound.alter;
}

/** The letter of a staff step as its place above C. */
export function letterOf(step: number): number {
  const count = LETTERS.length;
  return ((step % count) + count) % count;
}

/** How far a tone lies above C, in half steps. */
function pitchClass({ letter, alter }: Tone): number {
  return HALF_STEPS.indexOf(LETTERS[letter]) + alter;
}

function modulo(halfSteps: number): number {
  return ((halfSteps % OCTAVE) + OCTAVE) % OCTAVE;
}

/** The shortest way to a tone, up or down. */
function nearest(halfSteps: number): number {
  const up = modulo(halfSteps);
  return up > OCTAVE / 2 ? up - OCTAVE : up;
}
