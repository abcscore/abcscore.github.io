/**
 * The header fields of an ABC tune: reading and writing title, meter, key
 * and the like, and what follows from them for the notes.
 *
 * @module
 */
import { parseAbcHeader } from "@/lib/abc-header";
import type { Fraction } from "./abc-note";
import { divided, formatLength, fraction } from "./abc-note";

/** The header fields the editor offers, by their ABC letter. */
export type FieldLetter = "T" | "C" | "M" | "L" | "Q" | "K";

/** Ends the header - the notes follow. */
const KEY_LINE = /^K:.*$/m;
/** The directives that arrange the voices into a score. */
const SCORE_LINE = /^%%(?:score|staves)\b.*$/m;
/** A length or meter written as a fraction. */
const FRACTION = /(\d+)\s*\/\s*(\d+)/;

/** What a tune counts in if it does not say. */
const COMMON_TIME: Fraction = { numerator: 4, denominator: 4 };
/** The meter signs that are no fractions. */
const NAMED_METERS: Record<string, Fraction> = {
  C: COMMON_TIME,
  "C|": { numerator: 2, denominator: 2 },
};
const EIGHTH: Fraction = { numerator: 1, denominator: 8 };
const SIXTEENTH: Fraction = { numerator: 1, denominator: 16 };
/** Meters shorter than this count in sixteenths by default. */
const SHORT_METER = 0.75;

/**
 * Reads a header field.
 *
 * @param abc - the ABC text of one tune
 * @param letter - which field
 * @returns its text as written - empty if the tune has no such field
 */
export function readField(abc: string, letter: FieldLetter): string {
  return fieldLine(letter).exec(header(abc))?.[1].trimStart() ?? "";
}

/**
 * Writes a header field.
 *
 * @param abc - the ABC text of one tune
 * @param letter - which field
 * @param value - its new text - empty removes the field, except the key
 * @returns the changed ABC text
 */
export function writeField(
  abc: string,
  letter: FieldLetter,
  value: string,
): string {
  const line = fieldLine(letter);
  const found = line.exec(header(abc));
  const text = `${letter}:${value}`;
  const keep = value.trim() !== "" || letter === "K";
  let next: string;
  if (found) {
    const end = found.index + found[0].length;
    next = keep
      ? `${abc.slice(0, found.index)}${text}${abc.slice(end)}`
      : `${abc.slice(0, found.index)}${abc.slice(end).replace(/^\r?\n/, "")}`;
  } else if (keep) {
    next = beforeKey(abc, text);
  } else {
    next = abc;
  }
  return next;
}

/**
 * The length a note without a number has.
 *
 * @param abc - the ABC text of one tune
 * @returns the unit note length as a fraction of a whole note
 */
export function unitLength(abc: string): Fraction {
  const written = FRACTION.exec(readField(abc, "L"));
  const meter = meterLength(abc);
  const fallback =
    meter.numerator / meter.denominator < SHORT_METER ? SIXTEENTH : EIGHTH;
  return written ? fraction(Number(written[1]), Number(written[2])) : fallback;
}

/**
 * How long one measure is.
 *
 * @param abc - the ABC text of one tune
 * @returns the length of a measure as a fraction of a whole note
 */
export function meterLength(abc: string): Fraction {
  const meter = readField(abc, "M");
  const written = FRACTION.exec(meter);
  return written
    ? { numerator: Number(written[1]), denominator: Number(written[2]) }
    : (NAMED_METERS[meter] ?? COMMON_TIME);
}

/**
 * A rest that fills one measure.
 *
 * @param abc - the ABC text of one tune
 * @returns the rest as ABC text, e.g. `z8`
 */
export function measureRest(abc: string): string {
  const meter = meterLength(abc);
  const length = divided(
    fraction(meter.numerator, meter.denominator),
    unitLength(abc),
  );
  return `z${formatLength(length)}`;
}

/**
 * Adds a voice of rests to a tune.
 *
 * @param abc - the ABC text of one tune
 * @param measures - how many measures the new voice gets
 * @returns the ABC text with the voice at its end
 */
export function withNewVoice(abc: string, measures: number): string {
  const rest = measureRest(abc);
  const rests = Array.from({ length: Math.max(1, measures) }, () => rest);
  return withVoice(abc, `${rests.join(" | ")} |]`);
}

/**
 * Adds a voice to a tune.
 *
 * @param abc - the ABC text of one tune
 * @param music - the notes of the voice
 * @param settings - what its field says besides the name, e.g. `clef=bass`
 * @returns the ABC text with the voice at its end
 */
export function withVoice(abc: string, music: string, settings = ""): string {
  const voices = parseAbcHeader(abc).voices;
  const declared = /^V:/m.test(abc);
  const taken = new Set(voices.map((voice) => voice.id));
  let number = 1;
  while (taken.has(String(number))) {
    number++;
  }
  const id = String(number);
  let next = abc;
  if (!declared) {
    // The notes so far belonged to the only voice without saying so.
    const first = voices[0].id;
    next = beforeKey(next, `V:${first} name="1. Stimme"`).replace(
      KEY_LINE,
      (key) => `${key}\nV:${first}`,
    );
  }
  const field = `V:${id} name="${voices.length + 1}. Stimme" ${settings}`;
  next = beforeKey(next, field.trimEnd());
  next = next.replace(SCORE_LINE, (score) => `${score} ${id}`);
  return `${next.trimEnd()}\nV:${id}\n${music.trimEnd()}\n`;
}

/** The text up to and including the key field. */
function header(abc: string): string {
  const key = KEY_LINE.exec(abc);
  return key ? abc.slice(0, key.index + key[0].length) : abc;
}

/** Finds the first line of a field and captures its text. */
function fieldLine(letter: FieldLetter): RegExp {
  return new RegExp(`^${letter}:(.*)$`, "m");
}

/** Puts a line in front of the key field - or at the end without one. */
function beforeKey(abc: string, line: string): string {
  const key = KEY_LINE.exec(abc);
  return key
    ? `${abc.slice(0, key.index)}${line}\n${abc.slice(key.index)}`
    : `${abc.trimEnd()}\n${line}\n`;
}
