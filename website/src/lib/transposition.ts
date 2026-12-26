/**
 * Writing a tune for transposing instruments: the file holds the notes as
 * they sound, a trumpet in B flat reads them a tone higher. Notes, keys
 * and chord symbols are moved, the rest of the text stays as it is.
 *
 * @module
 */
import { parseAbcHeader } from "./abc-header";

/** What an instrument is tuned in, by its German name. */
export const TUNINGS = ["c", "b", "es", "f"] as const;

/** One of the tunings: `c` reads the notes as they sound. */
export type Tuning = (typeof TUNINGS)[number];

/** The clefs a voice can be written in. */
export const CLEFS = ["treble", "bass", "tenor", "alto"] as const;

/** One of the clefs. */
export type Clef = (typeof CLEFS)[number];

/** How one voice is written down. */
export type VoiceNotation = {
  tuning: Tuning;
  /** The clef to write it in - null for the one the tune gives. */
  clef: Clef | null;
};

/** How the voices of a tune are written down, by voice id. */
export type Notations = Readonly<Record<string, VoiceNotation | undefined>>;

/** A voice as the tune has it. */
export const AS_WRITTEN: VoiceNotation = { tuning: "c", clef: null };

/** How far the notes of a voice move. */
type Shift = {
  /** Steps along the circle of fifths, positive is towards the sharps. */
  fifths: number;
  /** Semitones, positive is up. */
  semitones: number;
  clef: Clef | null;
};

/** A letter with the semitones it is raised by. */
type Spelling = {
  letter: string;
  alter: number;
};

/** A key field after it was moved. */
type MovedKey = {
  text: string;
  /** How far the notes below it move - null if it names no key. */
  fifths: number | null;
};

/** What is known about one voice while the text is rewritten. */
type VoiceRun = {
  shift: Shift;
  /** How far its notes move under the key that holds right now. */
  fifths: number;
  /** Whether its key is written down already. */
  announced: boolean;
  /** The pitches of its notes added up, to find where it lies. */
  sum: number;
  count: number;
};

/** One walk through the text of a file. */
type Pass = {
  shiftOf: (id: string) => Shift;
  /** How far all voices move if they move alike - then the key of the
   * header moves too; null if they differ. */
  common: number | null;
  /** Whether the tune names its voices in `V:` fields. */
  voiceFields: boolean;
  /** The voice the music belongs to before any `V:` field. */
  first: string;
  header: boolean;
  /** The key of the header as the tune has it. */
  headerKey: string;
  current: string;
  runs: Map<string, VoiceRun>;
  /** The clef every voice has in the tune. */
  clefs: Map<string, string>;
  /** The voices whose new clef is written down. */
  clefDone: Set<string>;
};

/** How far the written notes of a tuning stand above the sounding ones. */
const FIFTHS: Record<Tuning, number> = { c: 0, b: 2, es: 3, f: 1 };

const OCTAVE_SEMITONES = 12;
const FIFTH_SEMITONES = 7;
/** The letters of an octave, and the steps once around the fifths. */
const LETTER_COUNT = 7;
/** The letters in the order of the fifths; `C` stands at 0. */
const FIFTH_LETTERS = "FCGDAEB";
/** Where every letter lies in its octave, in semitones. */
const SEMITONE_LETTERS = "C D EF G A B";
/** Middle C as a MIDI pitch - `C` in ABC. */
const MIDDLE_C = 60;

/** The most sharps or flats a key signature has. */
const MOST_SIGNS = 7;
/** The most a single note is raised or lowered: a double sign. */
const MOST_ALTER = 2;
/** The accidentals of ABC from the double flat to the double sharp. */
const ACCIDENTALS = ["__", "_", "=", "^", "^^"];
/** The signs of a chord symbol from flat to sharp. */
const CHORD_SIGNS = ["b", "", "#"];

/** Where the key signature of a mode stands against major, in fifths. */
const MODES: Readonly<Record<string, number>> = {
  maj: 0,
  ion: 0,
  min: -3,
  aeo: -3,
  mix: -1,
  dor: -2,
  phr: -4,
  lyd: 1,
  loc: -5,
  m: -3,
};

/** The pitch in the middle of the staff of every clef, as MIDI pitch. */
const CLEF_CENTRES: Record<Clef, number> = {
  treble: 71,
  bass: 53,
  tenor: 57,
  alto: 60,
};
/** The clef of a voice that names none. */
const DEFAULT_CLEF: Clef = "treble";
/** The most octaves a voice is moved to fit a new clef. */
const MOST_OCTAVES = 2;

const NO_SHIFT: Shift = { fifths: 0, semitones: 0, clef: null };

/** Starts every tune of a file. */
const TUNE_START = "X:";
const COMMENT_START = "%";
/** A field on a line of its own. */
const FIELD_LINE = /^([A-Za-z+]):(.*)$/;
/** The id of a voice and what follows it. */
const VOICE_VALUE = /^(\s*)([^\s\]]+)(.*)$/;
/** Whether a text names its voices. */
const ANY_VOICE_FIELD = /^\[?V:/m;
/** A key: blanks, the letter, its sign and the rest. */
const KEY_VALUE = /^(\s*)([A-G])([#b]?)(.*)$/;
/** The mode at the start of what follows the letter of a key. */
const KEY_MODE = /^\s*(maj|ion|min|aeo|mix|dor|phr|lyd|loc|m(?![a-z]))/;
/** A tune without a key signature. */
const NO_KEY = /^(\s*)none\b/;
/** A clef inside a field. */
const CLEF_WORD = /\s*\b(?:clef=)?(treble|bass|alto|tenor)(?:[+-]8)?\b/g;
/** A text in quotes inside a field, e.g. the name of a voice. */
const QUOTED = /("[^"]*")/;

/** The parts of a line of music that matter here, at one position. */
const COMMENT = /%.*/y;
const STRING = /"[^"]*"?/y;
const DECORATION = /![^!\s]*!|\+[^+\s]+\+/y;
const INLINE_FIELD = /\[([A-Za-z]):([^\]]*)\]/y;
const NOTE = /(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/y;
const BLANK = /\s+/y;

/** A chord symbol - other texts in quotes are left alone. */
const CHORD =
  /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|alt|m|M|[0-9+\-#b()°ø,])*(?:\/[A-G][#b]?)?$/;
/** The root of a chord symbol and the bass note behind a slash. */
const CHORD_ROOT = /(^|\/)([A-G])([#b]?)/g;

/**
 * Writes a tune the way an instrument of a tuning reads it.
 *
 * @param abc - the ABC text with the notes as they sound
 * @param tuning - what the instrument is tuned in
 * @returns the text with all voices moved up - drum parts stay
 */
export function toWritten(abc: string, tuning: Tuning): string {
  return allMoved(abc, FIFTHS[tuning]);
}

/**
 * The way back from {@link toWritten}.
 *
 * @param abc - the ABC text as an instrument of the tuning reads it
 * @param tuning - what the instrument is tuned in
 * @returns the text with the notes as they sound
 */
export function toSounding(abc: string, tuning: Tuning): string {
  return allMoved(abc, -FIFTHS[tuning]);
}

/**
 * Moves a whole tune up or down for good.
 *
 * @param abc - the ABC text of a file
 * @param semitones - how far to move it, positive is up
 * @returns the text with notes, keys and chord symbols moved - the new
 *   key is the one with the fewest signs; drum parts stay
 */
export function transposed(abc: string, semitones: number): string {
  const around =
    (((semitones * FIFTH_SEMITONES) % OCTAVE_SEMITONES) + OCTAVE_SEMITONES) %
    OCTAVE_SEMITONES;
  const fifths =
    around > OCTAVE_SEMITONES / 2 ? around - OCTAVE_SEMITONES : around;
  return semitones === 0
    ? abc
    : allShifted(abc, { fifths, semitones, clef: null });
}

/**
 * How to play a text made by {@link toWritten} so that it sounds right.
 *
 * @param tuning - what the text is written in
 * @returns the semitones to move the sound by - zero or less
 */
export function soundShift(tuning: Tuning): number {
  return -semitonesOf(FIFTHS[tuning]);
}

/**
 * Writes every voice of a tune for its instrument.
 *
 * @remarks
 * A voice that gets another clef is moved by octaves until it lies in the
 * middle of the new staff. If the voices move differently, each gets its
 * key at its first note and the key of the header stays.
 *
 * @param abc - the ABC text with the notes as they sound
 * @param notations - tuning and clef by voice id; missing voices stay
 * @returns the text to draw
 */
export function notateVoices(abc: string, notations: Notations): string {
  const voices = parseAbcHeader(abc).voices.filter(
    (voice) => !voice.percussion,
  );
  const plain = new Map(
    voices.map((voice) => {
      const notation = notations[voice.id] ?? AS_WRITTEN;
      const fifths = FIFTHS[notation.tuning];
      return [
        voice.id,
        { fifths, semitones: semitonesOf(fifths), clef: notation.clef },
      ];
    }),
  );
  const shifts = [...plain.values()];
  const uniform = shifts.every((shift) => shift.fifths === shifts[0].fifths);
  const common = uniform ? (shifts[0]?.fifths ?? 0) : null;
  const untouched = shifts.every(
    (shift) => shift.fifths === 0 && shift.clef === null,
  );
  let moved = abc;
  if (!untouched) {
    // A first walk only finds where every voice lies.
    const found = rewrite(abc, (id) => plain.get(id) ?? NO_SHIFT, common);
    const fitted = new Map(
      [...plain].map(([id, shift]) => [
        id,
        {
          ...shift,
          semitones:
            shift.semitones + OCTAVE_SEMITONES * octavesFor(found, id, shift),
        },
      ]),
    );
    moved = rewrite(abc, (id) => fitted.get(id) ?? NO_SHIFT, common).text;
  }
  return moved;
}

/** Moves all voices of a text alike, by some fifths within an octave. */
function allMoved(abc: string, fifths: number): string {
  return fifths === 0
    ? abc
    : allShifted(abc, { fifths, semitones: semitonesOf(fifths), clef: null });
}

/** Moves all voices of a text alike - drum parts stay. */
function allShifted(abc: string, shift: Shift): string {
  const drums = parseAbcHeader(abc)
    .voices.filter((voice) => voice.percussion)
    .map((voice) => voice.id);
  return rewrite(
    abc,
    (id) => (drums.includes(id) ? NO_SHIFT : shift),
    shift.fifths,
  ).text;
}

/** The semitones of some fifths, within an octave and in their direction. */
function semitonesOf(fifths: number): number {
  return (
    Math.sign(fifths) *
    ((Math.abs(fifths) * FIFTH_SEMITONES) % OCTAVE_SEMITONES)
  );
}

/** The octaves that bring a voice into the middle of its new clef. */
function octavesFor(found: { pass: Pass }, id: string, shift: Shift): number {
  const run = found.pass.runs.get(id);
  const before = found.pass.clefs.get(id) ?? DEFAULT_CLEF;
  let octaves = 0;
  if (shift.clef && shift.clef !== before && run && run.count > 0) {
    const mean = run.sum / run.count + shift.semitones;
    octaves = Math.round((CLEF_CENTRES[shift.clef] - mean) / OCTAVE_SEMITONES);
    octaves = Math.max(-MOST_OCTAVES, Math.min(MOST_OCTAVES, octaves));
  }
  return octaves;
}

/** Walks through a text and moves what the shifts say. */
function rewrite(
  abc: string,
  shiftOf: (id: string) => Shift,
  common: number | null,
): { text: string; pass: Pass } {
  const first = parseAbcHeader(abc).voices[0].id;
  const pass: Pass = {
    shiftOf,
    common,
    voiceFields: ANY_VOICE_FIELD.test(abc),
    first,
    header: true,
    headerKey: "",
    current: first,
    runs: new Map(),
    clefs: new Map(),
    clefDone: new Set(),
  };
  const text = abc
    .split("\n")
    .map((line) => {
      const ending = line.endsWith("\r") ? "\r" : "";
      const bare = ending ? line.slice(0, -1) : line;
      return rewriteLine(pass, bare) + ending;
    })
    .join("\n");
  return { text, pass };
}

function rewriteLine(pass: Pass, line: string): string {
  const field = FIELD_LINE.exec(line);
  let out = line;
  if (line.startsWith(TUNE_START)) {
    pass.header = true;
    pass.current = pass.first;
    pass.runs.clear();
  } else if (line.startsWith(COMMENT_START)) {
    // Comments and directives hold no music.
  } else if (field) {
    out = `${field[1]}:${movedField(pass, field[1], field[2])}`;
  } else if (!pass.header) {
    out = musicLine(pass, line);
  }
  return out;
}

/** The value of a field on a line of its own or between the music. */
function movedField(pass: Pass, letter: string, value: string): string {
  let out = value;
  if (letter === "V") {
    out = voiceValue(pass, value);
  } else if (letter === "K" && pass.header) {
    out = headerKey(pass, value);
  } else if (letter === "K") {
    out = bodyKey(pass, value);
  }
  return out;
}

/** A `V:` field: the music after it belongs to its voice. */
function voiceValue(pass: Pass, value: string): string {
  const parts = VOICE_VALUE.exec(value);
  let out = value;
  if (parts) {
    const [, blanks, id, rest] = parts;
    pass.current = pass.header ? pass.current : id;
    out = `${blanks}${id}${newClef(pass, id, rest)}`;
  }
  return out;
}

/** The key that ends the header. */
function headerKey(pass: Pass, value: string): string {
  pass.header = false;
  pass.headerKey = value;
  let out = value;
  if (pass.common !== null) {
    out = movedKey(value, pass.common).text;
  }
  // A tune without voice fields has its clef in the key.
  return pass.voiceFields ? out : newClef(pass, pass.first, out);
}

/** A change of key inside a voice. */
function bodyKey(pass: Pass, value: string): string {
  const run = runOf(pass, pass.current);
  const moved = movedKey(value, run.shift.fifths);
  if (moved.fifths !== null) {
    run.fifths = moved.fifths;
    run.announced = true;
  }
  return moved.text;
}

/** Notes the clef a field gives and writes the new one into it, once. */
function newClef(pass: Pass, id: string, text: string): string {
  const pieces = text.split(QUOTED);
  const outside = pieces.filter((_piece, index) => index % 2 === 0).join(" ");
  const given = [...outside.matchAll(CLEF_WORD)][0]?.[1];
  if (given && !pass.clefs.has(id)) {
    pass.clefs.set(id, given);
  }
  const clef = pass.shiftOf(id).clef;
  let out = text;
  if (clef && !pass.clefDone.has(id)) {
    pass.clefDone.add(id);
    const kept = pieces
      .map((piece, index) =>
        index % 2 === 0 ? piece.replace(CLEF_WORD, "") : piece,
      )
      .join("");
    out = `${kept.trimEnd()} clef=${clef}`;
  }
  return out;
}

/** What is known about a voice - made when its music starts. */
function runOf(pass: Pass, id: string): VoiceRun {
  let run = pass.runs.get(id);
  if (!run) {
    const shift = pass.shiftOf(id);
    run = {
      shift,
      fifths: movedKey(pass.headerKey, shift.fifths).fifths ?? shift.fifths,
      announced: pass.common !== null || shift.fifths === 0,
      sum: 0,
      count: 0,
    };
    pass.runs.set(id, run);
  }
  return run;
}

/** A line of music, part by part. */
function musicLine(pass: Pass, line: string): string {
  let out = "";
  let position = 0;
  while (position < line.length) {
    const part = musicPart(pass, line, position);
    out += part.text;
    position += part.length;
  }
  return out;
}

/** The part of a line of music at a position, moved. */
function musicPart(
  pass: Pass,
  line: string,
  position: number,
): { text: string; length: number } {
  const comment = matchAt(COMMENT, line, position);
  const field = comment ? null : matchAt(INLINE_FIELD, line, position);
  const blank = matchAt(BLANK, line, position);
  const text = matchAt(STRING, line, position);
  const decoration = matchAt(DECORATION, line, position);
  const note = matchAt(NOTE, line, position);
  let part: { text: string; length: number };
  if (comment || blank) {
    const same = (comment ?? blank)?.[0] ?? "";
    part = { text: same, length: same.length };
  } else if (field) {
    part = {
      text: `[${field[1]}:${movedField(pass, field[1], field[2])}]`,
      length: field[0].length,
    };
  } else {
    const run = runOf(pass, pass.current);
    const key = run.announced ? "" : announcedKey(pass, run);
    run.announced = true;
    let moved = line[position];
    let length = 1;
    if (text) {
      moved = movedText(text[0], run.fifths);
      length = text[0].length;
    } else if (decoration) {
      moved = decoration[0];
      length = moved.length;
    } else if (note) {
      moved = movedNote(run, note[1] ?? "", note[2], note[3]);
      length = note[0].length;
    }
    part = { text: key + moved, length };
  }
  return part;
}

/** Tries a sticky pattern at a position. */
function matchAt(
  pattern: RegExp,
  line: string,
  position: number,
): RegExpExecArray | null {
  pattern.lastIndex = position;
  return pattern.exec(line);
}

/** The key of a voice that moves differently from the others. */
function announcedKey(pass: Pass, run: VoiceRun): string {
  const moved = movedKey(pass.headerKey, run.shift.fifths);
  const key = KEY_VALUE.exec(moved.text);
  const rest = key?.[4] ?? "";
  const mode = rest.slice(
    0,
    KEY_MODE.exec(rest.toLowerCase())?.[0].length ?? 0,
  );
  return key && moved.fifths !== null ? `[K:${key[2]}${key[3]}${mode}]` : "";
}

/** Moves the key a field names. */
function movedKey(value: string, fifths: number): MovedKey {
  const key = KEY_VALUE.exec(value);
  const none = NO_KEY.exec(value);
  let moved: MovedKey = { text: value, fifths: null };
  if (key) {
    const [, blanks, letter, sign, rest] = key;
    const mode = KEY_MODE.exec(rest.toLowerCase())?.[1] ?? "maj";
    const tonic = fifthOf(letter, CHORD_SIGNS.indexOf(sign) - 1);
    const signs = tonic + MODES[mode] + fifths;
    // A key beyond seven signs is written as the one that sounds the same.
    const reach =
      fifths - Math.trunc(signs / (MOST_SIGNS + 1)) * OCTAVE_SEMITONES;
    const name = spelled(tonic + reach);
    moved = {
      text: `${blanks}${name.letter}${CHORD_SIGNS[name.alter + 1]}${rest}`,
      fifths: reach,
    };
  } else if (none && fifths !== 0) {
    // Without a signature the notes would not move by the same steps.
    const name = spelled(fifths);
    moved = {
      text: `${none[1]}${name.letter}${CHORD_SIGNS[name.alter + 1]}${value.slice(none[0].length)}`,
      fifths,
    };
  } else if (none) {
    moved = { text: value, fifths };
  }
  return moved;
}

/** A text in quotes: a chord symbol moves, anything else stays. */
function movedText(text: string, fifths: number): string {
  const inner = text.slice(1, -1);
  const chord = text.length > 1 && text.endsWith('"') && CHORD.test(inner);
  return chord
    ? `"${inner.replace(
        CHORD_ROOT,
        (_root, start: string, letter: string, sign: string) => {
          const name = within(
            fifthOf(letter, CHORD_SIGNS.indexOf(sign) - 1) + fifths,
            1,
          );
          return `${start}${name.letter}${CHORD_SIGNS[name.alter + 1]}`;
        },
      )}"`
    : text;
}

/** Moves one note and counts its pitch for its voice. */
function movedNote(
  run: VoiceRun,
  accidental: string,
  letter: string,
  marks: string,
): string {
  const upper = letter.toUpperCase();
  const alter = accidental ? ACCIDENTALS.indexOf(accidental) - MOST_ALTER : 0;
  const octave =
    (letter === upper ? 0 : 1) +
    marks.split("'").length -
    marks.split(",").length;
  const pitch =
    SEMITONE_LETTERS.indexOf(upper) + alter + octave * OCTAVE_SEMITONES;
  run.sum += pitch + MIDDLE_C;
  run.count += 1;
  const name = within(fifthOf(upper, alter) + run.fifths, MOST_ALTER);
  const high = Math.round(
    (pitch +
      run.shift.semitones -
      SEMITONE_LETTERS.indexOf(name.letter) -
      name.alter) /
      OCTAVE_SEMITONES,
  );
  const sign = accidental ? ACCIDENTALS[name.alter + MOST_ALTER] : "";
  const written =
    high > 0
      ? name.letter.toLowerCase() + "'".repeat(high - 1)
      : name.letter + ",".repeat(-high);
  return sign + written;
}

/** Where a letter with its sign stands on the line of fifths. */
function fifthOf(letter: string, alter: number): number {
  return FIFTH_LETTERS.indexOf(letter) - 1 + alter * LETTER_COUNT;
}

/** The letter and sign at a place on the line of fifths. */
function spelled(fifth: number): Spelling {
  const place = fifth + 1;
  const alter = Math.floor(place / LETTER_COUNT);
  return { letter: FIFTH_LETTERS[place - alter * LETTER_COUNT], alter };
}

/** Like {@link spelled}, with a name that needs no more signs than allowed. */
function within(fifth: number, most: number): Spelling {
  const name = spelled(fifth);
  const beyond = Math.sign(name.alter) * Number(Math.abs(name.alter) > most);
  return beyond === 0 ? name : spelled(fifth - beyond * OCTAVE_SEMITONES);
}
