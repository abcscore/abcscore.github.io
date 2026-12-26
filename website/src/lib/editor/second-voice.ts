/**
 * Suggests a second voice for a melody: it moves along below the melody,
 * on notes of the chord where the melody has one and in thirds elsewhere.
 *
 * @module
 */
import { jumpSignOf } from "../jump-signs";
import { withVoice } from "./abc-fields";
import { formatNote } from "./abc-note";
import type { Accidentals, Sound } from "./accidentals";
import { midiOf, writtenPitch } from "./accidentals";
import type { Chord, Step } from "./harmony";
import {
  chordAbove,
  letterOf,
  LETTERS,
  likelyChord,
  melodyOf,
  modeOf,
  sameTone,
  scaleOf,
  scaleTones,
  THIRD,
} from "./harmony";
import type { KeySignature, ScoreItem } from "./score-items";

/** The closest the second voice comes, in half steps. */
const CLOSEST = 3;

/** Words above a note, chord symbols among them. */
const QUOTED = /"([^"\n]*)"/g;
/** Grace notes, which the second voice does without. */
const GRACES = /\{[^}\n]*\}/g;
/** A decoration by its name. */
const NAMED = /!([^!\n]*)!/g;

/** Where a voice starts, on a line of its own or inside of one. */
const VOICE_START = /(?:^V:|\[V:)\s*([^\s\]]+)[^\]\n]*\]?/gm;
/** What a voice says about how it is written. */
const VOICE_SETTING = /\b(?:clef|octave|transpose|middle)=\S+/g;
/** A comment, up to the end of its line. */
const COMMENT = /%.*$/gm;
/** Fields on a line of their own and inside of one, by their letter. */
const LINE_FIELD = /^([A-Za-z+]):.*$/gm;
const INLINE_FIELD = /\[([A-Za-z]):[^\]\n]*\]/g;
/** The fields that change how the notes behind them are played. */
const PLAYED_FIELDS = "KLMQ";
/** One or more line breaks with nothing but spaces around them. */
const LINE_BREAKS = /\s*\n\s*/g;

/**
 * Adds a second voice to a melody.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param cursor - a place in the melody - null takes the first voice
 * @returns the ABC text with the new voice at its end - null if the melody
 *   has no notes
 */
export function withSecondVoice(
  abc: string,
  items: readonly ScoreItem[],
  cursor: number | null,
): string | null {
  const { voice, measures } = melodyOf(abc, items, cursor);
  const silent = measures.flat().every(({ sound }) => sound === null);
  return silent
    ? null
    : withVoice(
        abc,
        musicBelow(abc, voice, measures),
        settingsOf(abc, voice[0].start),
      );
}

/** Writes the second voice, with the bar lines of the melody. */
function musicBelow(
  abc: string,
  voice: readonly ScoreItem[],
  measures: readonly (readonly Step[])[],
): string {
  const texts = new Map<ScoreItem, string>();
  const mode = modeOf(abc, voice[0].key);
  let symbol: Chord | null = null;
  let held: Sound | null = null;
  measures.forEach((steps, index) => {
    const outer = index === 0 || index === measures.length - 1;
    const guess = steps[0]
      ? likelyChord(steps, scaleOf(steps[0].item.key, mode), outer)
      : [];
    const written: Accidentals = new Map();
    for (const { item, token, sound } of steps) {
      symbol = chordAbove(token) ?? symbol;
      if (token) {
        const own: Sound | null =
          sound && (held ?? soundBelow(sound, symbol ?? guess, item.key));
        texts.set(
          item,
          formatNote({
            ...token,
            prefix: withoutWords(token.prefix).replace(GRACES, ""),
            kind: own ? "note" : token.kind,
            pitches: own ? [writtenPitch(own, item, written)] : [],
          }),
        );
        held = token.suffix.startsWith("-") ? own : null;
      }
    }
  });
  return voice
    .map((item, index) => {
      const before = voice[index - 1];
      const gap = before ? gapOf(abc.slice(before.end, item.start)) : "";
      const own = abc.slice(item.start, item.end);
      return gap + (texts.get(item) ?? withoutJumps(own));
    })
    .join("");
}

/** The note of the second voice below a note of the melody. */
function soundBelow(sound: Sound, chord: Chord, key: KeySignature): Sound {
  const top = midiOf(sound);
  const inChord = chord.some((tone) => sameTone(tone, sound));
  const wanted = inChord ? chord : scaleTones(key);
  // From the third below on down, until one fits.
  const candidates = Array.from(LETTERS, (_letter, index) => {
    const step = sound.step - THIRD + 1 - index;
    const tone = wanted.find(({ letter }) => letter === letterOf(step));
    return tone ? { step, alter: tone.alter } : null;
  });
  return (
    candidates.find(
      (candidate) => candidate !== null && top - midiOf(candidate) >= CLOSEST,
    ) ?? { step: sound.step - THIRD, alter: 0 }
  );
}

/** What stands in front of a note, without words and jumps. */
function withoutWords(prefix: string): string {
  return withoutJumps(prefix.replace(QUOTED, ""));
}

/** Jumps are written once, above the melody. */
function withoutJumps(text: string): string {
  return text.replace(NAMED, (mark) => (jumpSignOf(mark) ? "" : mark));
}

/**
 * What the second voice keeps of the text between two elements: line
 * breaks, triplet signs and changes of key, meter, unit and tempo, but no
 * lyrics and nothing of the voices in between.
 */
function gapOf(text: string): string {
  const parts = text.replace(COMMENT, "").split(VOICE_START);
  const own = parts.length > 1 ? `${parts[0]}\n${parts.at(-1)}` : text;
  const kept = own
    .replace(LINE_FIELD, keptField)
    .replace(INLINE_FIELD, keptField);
  return withoutWords(kept.replace(GRACES, "")).replace(LINE_BREAKS, "\n");
}

/** A field as it is, if it changes how the notes behind it are played. */
function keptField(field: string, letter: string): string {
  return PLAYED_FIELDS.includes(letter) ? field : "";
}

/** The clef and the like of the voice a place of the text belongs to. */
function settingsOf(abc: string, start: number): string {
  const starts = [...abc.matchAll(VOICE_START)];
  const id = starts.findLast(({ index }) => index < start)?.[1];
  const settings = starts
    .filter((voice) => voice[1] === id)
    .flatMap(([field]) => field.replace("]", "").match(VOICE_SETTING) ?? []);
  return [...new Set(settings)].join(" ");
}
