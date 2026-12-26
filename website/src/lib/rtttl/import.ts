/**
 * Importing a ringtone in RTTTL as ABC text.
 *
 * @remarks
 * RTTTL knows neither keys nor bar lines. The key is the one that needs the
 * fewest accidentals, the measures are counted off in 4/4.
 *
 * @module
 */
import type { TextRange } from "../editor/score-commands";
import { writeAbc } from "../musicxml/write-abc";
import type { ScoreEvent, ScoreMeasure, ScorePitch } from "../musicxml/score";
import {
  DURATIONS,
  ITEM_JOINT,
  NAME_JOINT,
  NOTE_NAMES,
  OCTAVE,
  REST,
  ringtonesIn,
  SECTION_JOINT,
} from "./format";

/** What a note sounds like; the pitch is a MIDI number, null for a rest. */
type Sound = { pitch: number | null; units: number };

/** A note as it is read. */
type Tone = TextRange & Sound;

/** An entry of a section: its place, and its text without blanks. */
export type Entry = TextRange & { text: string };

/** What holds for notes that do not say it themselves. */
export type Defaults = { duration: number; octave: number; tempo: number };

/** A written note of the ABC text, its voice and its start in eighths. */
export type WrittenNote = TextRange & { voice: string; time: number };

/** One ringtone of a file: a voice of the tune. */
export type RingtoneVoice = TextRange & {
  defaults: Defaults;
  /** The id of the voice in the ABC text, null if it has no note. */
  id: string | null;
};

/** The ringtones of a file as they were read. */
export type Ringtone = {
  /** Whether the names start with the title of the tune. */
  titled: boolean;
  /** The ringtones in their order. */
  voices: RingtoneVoice[];
  /** The ABC text of them, null if the text is no ringtone. */
  abc: string | null;
  /** Every note with the places it is written at in the ABC text. */
  notes: (TextRange & { places: WrittenNote[] })[];
};

/** A note letter with how far it is raised, for every half step. */
type Spelling = { step: string; alter: number };

/** What holds if the ringtone does not say it, as the format defines. */
export const STANDARD: Defaults = { duration: 4, octave: 6, tempo: 63 };

/** Lengths are counted in 64ths: the shortest is a dotted 32nd. */
const WHOLE = 64;

/** Notes are beamed within a quarter. */
const BEAT = 16;

/** The lengths one written note can have, longest first: 64, 48, 32 to 1. */
const WRITABLE = [
  ...DURATIONS.flatMap((duration) => {
    const units = WHOLE / duration;
    return [units + units / 2, units].filter((length) => length <= WHOLE);
  }),
  1,
];

/** How many sections a ringtone has: name, defaults and notes. */
const SECTIONS = 3;

/** One note; the dot stands in front of the octave or behind it. */
const NOTE = /^(\d*)([a-hp])(#?)(\.?)(\d?)(\.?)$/;

/** What the note `b` is called in German ringtones. */
const GERMAN_B = "h";

/** The defaults that are read; players may know more of their own. */
const KNOWN_DEFAULTS = ["d", "o", "b"];

/** The highest octave a single digit is taken for. */
const HIGHEST_OCTAVE = 8;

/** The byte order mark some editors put at the start of a file. */
const BYTE_ORDER_MARK = /^\uFEFF/;

/** The last field of the header; the music follows on the next line. */
const MUSIC_START = /^K:/m;

/** The line the music of a voice starts behind. */
const VOICE_START = /^V:\s*(\S+).*$/gm;

/** A note or rest with its length, as the ABC text has them. */
const WRITTEN_NOTE = /[\^_=]*[A-Ga-gz][,']*(\d*)(\/*)(\d*)-?/g;

/** One default, e.g. `d=4` - or `s=N`, which only some players know. */
const DEFAULT = /^([a-z])=(\w+)$/;

/** How the half steps are written - right in every key of the list below. */
const SHARPS = [
  "C",
  "^C",
  "D",
  "^D",
  "E",
  "F",
  "^F",
  "G",
  "^G",
  "A",
  "^A",
  "B",
];
const FLATS = ["C", "_D", "D", "_E", "E", "F", "_G", "G", "_A", "A", "_B", "B"];

/** The keys to choose from, by their sharps (flats negative), simple first. */
const KEYS: readonly { fifths: number; name: string }[] = [
  { fifths: 0, name: "C" },
  { fifths: 1, name: "G" },
  { fifths: -1, name: "F" },
  { fifths: 2, name: "D" },
  { fifths: -2, name: "Bb" },
  { fifths: 3, name: "A" },
  { fifths: -3, name: "Eb" },
  { fifths: 4, name: "E" },
  { fifths: -4, name: "Ab" },
  { fifths: 5, name: "B" },
  { fifths: -5, name: "Db" },
];

/** The half steps of a major scale, counted from its first note. */
const MAJOR = NOTE_NAMES.flatMap((name, halfStep) =>
  name.endsWith("#") ? [] : [halfStep],
);

/** Half steps in a fifth. */
const FIFTH = 7;

/**
 * Turns the ringtones of a file into the ABC text of one tune.
 *
 * @param text - the content of the file, one ringtone for every voice
 * @param fallbackTitle - the title if the ringtone has no name
 * @returns the ABC text of one tune, null if the text is no ringtone
 */
export function importRtttl(
  text: string,
  fallbackTitle: string,
): string | null {
  return readRtttl(text, fallbackTitle).abc;
}

/**
 * Like {@link importRtttl}, and tells which note stands where.
 *
 * @remarks
 * What cannot be read is left out, so that the rest of the tune stays
 * while a note is being typed. All voices play at the tempo of the first.
 *
 * @param text - the content of the file, one ringtone for every voice
 * @param fallbackTitle - the title if the ringtone has no name
 */
export function readRtttl(text: string, fallbackTitle: string): Ringtone {
  const read = ringtonesIn(text).map((place) => readVoice(text, place));
  const sounding = read.filter(({ tones }) =>
    tones.some((tone) => tone.pitch !== null),
  );
  const { title, titled, names } = titleOf(
    sounding.map(({ name }) => name),
    fallbackTitle,
  );
  const ringtone: Ringtone = {
    abc: null,
    titled,
    voices: read.map((voice) => {
      const number = sounding.indexOf(voice) + 1;
      const { start, end, defaults } = voice;
      return { start, end, defaults, id: number > 0 ? String(number) : null };
    }),
    notes: [],
  };
  if (sounding.length > 0) {
    const tones = sounding.flatMap((voice) => voice.tones);
    const key = bestKey(tones);
    const written = sounding.map((voice) =>
      measuresOf(voice.tones, key.fifths),
    );
    ringtone.abc = writeAbc({
      title,
      composer: "",
      meter: "4/4",
      key: key.name,
      tempo: sounding[0].defaults.tempo,
      voices: written.map(({ measures }, index) => ({
        name: names[index],
        shortName: "",
        clef: "treble",
        staves: 1,
        measures,
      })),
    });
    const counts = written.flatMap((voice) => voice.counts);
    const places = writtenNotes(ringtone.abc);
    ringtone.notes = tones.map(({ start, end }, index) => ({
      start,
      end,
      places: places.splice(0, counts[index]),
    }));
  }
  return ringtone;
}

/**
 * Finds the voices of an ABC text of the kind written here.
 *
 * @param abc - the ABC text, every voice in one piece
 * @returns the id of each voice and where its music stands
 */
export function voiceParts(abc: string): (TextRange & { id: string })[] {
  const header = abc.search(MUSIC_START);
  const from = header < 0 ? 0 : abc.indexOf("\n", header) + 1;
  const fields = [...abc.slice(from).matchAll(VOICE_START)];
  return fields.length > 0
    ? fields.map((field, index) => ({
        id: field[1],
        start: from + field.index + field[0].length,
        end: from + (fields[index + 1]?.index ?? abc.length - from),
      }))
    : [{ id: "1", start: from, end: abc.length }];
}

/**
 * Finds the notes and rests of an ABC text of the kind written here.
 *
 * @param abc - the ABC text: the unit an eighth, no chords
 * @returns where each stands and when it starts, in eighths
 */
export function writtenNotes(abc: string): WrittenNote[] {
  return voiceParts(abc).flatMap(({ id, start: from, end: to }) => {
    let time = 0;
    return [...abc.slice(from, to).matchAll(WRITTEN_NOTE)].map((match) => {
      const [whole, top, slashes, bottom] = match;
      const start = from + match.index;
      const note = { start, end: start + whole.length, voice: id, time };
      time +=
        Number(top || 1) / (bottom ? Number(bottom) : 2 ** slashes.length);
      return note;
    });
  });
}

/**
 * Splits a section into its entries.
 *
 * @param section - the text of the section
 * @param offset - where the section starts in the whole text
 * @returns the entries with their places, blanks around them left out
 */
export function entriesOf(section: string, offset: number): Entry[] {
  let start = offset;
  return section.split(ITEM_JOINT).flatMap((part) => {
    const from = start + part.length - part.trimStart().length;
    const text = part.trim();
    start += part.length + ITEM_JOINT.length;
    return text
      ? [
          {
            start: from,
            end: from + text.length,
            text: text.replace(/\s+/g, "").toLowerCase(),
          },
        ]
      : [];
  });
}

/**
 * Reads one default.
 *
 * @param entry - the default without blanks, in lower case
 * @returns what it sets - nothing for one only some players know, null if
 *   it makes no sense
 */
export function readDefault(entry: string): Partial<Defaults> | null {
  const match = DEFAULT.exec(entry);
  const value = Number(match?.[2]);
  let read: Partial<Defaults> | null = null;
  if (match?.[1] === "d" && DURATIONS.includes(value)) {
    read = { duration: value };
  } else if (match?.[1] === "o" && value <= HIGHEST_OCTAVE) {
    read = { octave: value };
  } else if (match?.[1] === "b" && value > 0) {
    read = { tempo: value };
  } else if (match && !KNOWN_DEFAULTS.includes(match[1])) {
    read = {};
  }
  return read;
}

/**
 * Reads one note.
 *
 * @param entry - the note without blanks, in lower case
 * @param defaults - what holds for what it does not say
 * @returns its pitch and its length in 64ths, null if it cannot be read
 */
export function readNote(entry: string, defaults: Defaults): Sound | null {
  const match = NOTE.exec(entry);
  const duration = Number(match?.[1] || defaults.duration);
  let sound: Sound | null = null;
  if (match && DURATIONS.includes(duration)) {
    const [, , letter, sharp, dotBefore, octave, dotBehind] = match;
    const plain = WHOLE / duration;
    const step = NOTE_NAMES.indexOf(letter === GERMAN_B ? "b" : letter);
    sound = {
      pitch:
        letter === REST
          ? null
          : (Number(octave || defaults.octave) + 1) * OCTAVE +
            step +
            sharp.length,
      units: dotBefore || dotBehind ? plain + plain / 2 : plain,
    };
  }
  return sound;
}

/** Reads one ringtone of a file. */
function readVoice(
  text: string,
  { start, end }: TextRange,
): TextRange & { name: string; defaults: Defaults; tones: Tone[] } {
  const sections = text
    .slice(start, end)
    .replace(BYTE_ORDER_MARK, " ")
    .split(SECTION_JOINT);
  const [name, settings = "", notes = ""] = sections;
  const defaults = { ...STANDARD };
  for (const { text: entry } of entriesOf(settings, 0)) {
    Object.assign(defaults, readDefault(entry));
  }
  const notesStart = start + name.length + settings.length + 2;
  const tones =
    sections.length === SECTIONS
      ? entriesOf(notes, notesStart).flatMap((entry): Tone[] => {
          const sound = readNote(entry.text, defaults);
          return sound
            ? [{ start: entry.start, end: entry.end, ...sound }]
            : [];
        })
      : [];
  return {
    start,
    end,
    name: name.trim().replace(/\s+/g, " "),
    defaults,
    tones,
  };
}

/**
 * Finds the title of the tune in the names of its ringtones.
 *
 * @returns the title, whether the names start with it, and what is left of
 *   each name for the voice
 */
function titleOf(
  names: readonly string[],
  fallbackTitle: string,
): { title: string; titled: boolean; names: string[] } {
  const [first = ""] = names;
  const parts = first.split(NAME_JOINT);
  const title = parts
    .map((_part, index) => parts.slice(0, index + 1).join(NAME_JOINT))
    .findLast((start) =>
      names.every(
        (name) => name === start || name.startsWith(start + NAME_JOINT),
      ),
    );
  return {
    title: title || fallbackTitle,
    titled: Boolean(title),
    names: title
      ? names.map((name) => name.slice(title.length + NAME_JOINT.length))
      : [...names],
  };
}

/** The key most of the notes belong to - the simplest one of equals. */
function bestKey(tones: readonly Tone[]): (typeof KEYS)[number] {
  const fitting = KEYS.map((key) => {
    const scale = scaleOf(key.fifths);
    return tones.filter(
      (tone) => tone.pitch !== null && scale.includes(tone.pitch % OCTAVE),
    ).length;
  });
  return KEYS[fitting.indexOf(Math.max(...fitting))];
}

/** The half steps that belong to a key, from 0 for C. */
function scaleOf(fifths: number): number[] {
  const tonic = (fifths * FIFTH + OCTAVE * FIFTH) % OCTAVE;
  return MAJOR.map((step) => (tonic + step) % OCTAVE);
}

/**
 * Counts the notes off into measures, tying those that cross a bar line.
 *
 * @returns the measures, and how many written notes each tone became
 */
function measuresOf(
  tones: readonly Tone[],
  fifths: number,
): { measures: ScoreMeasure[]; counts: number[] } {
  const counts: number[] = [];
  const layers: ScoreEvent[][] = [[]];
  let position = 0;
  for (const tone of tones) {
    let left = tone.units;
    let count = 0;
    while (left > 0) {
      if (position === WHOLE) {
        layers.push([]);
        position = 0;
      }
      const room = Math.min(left, WHOLE - position);
      const units = WRITABLE.find((length) => length <= room) ?? 1;
      left -= units;
      const layer = layers[layers.length - 1];
      const previous = layer.at(-1);
      const event = eventOf(tone.pitch, units, left > 0, fifths);
      if (previous && position % BEAT !== 0) {
        previous.beamed = isBeamable(previous) && isBeamable(event);
      }
      layer.push(event);
      position += units;
      count++;
    }
    counts.push(count);
  }
  const measures = layers.map((layer, index) => ({
    fifths,
    fields: [],
    repeatStart: false,
    ending: "",
    closing: index === layers.length - 1 ? "|]" : "|",
    newLine: false,
    layers: [layer],
  }));
  return { measures, counts };
}

/** Whether a beam can start or end at an event: a note below a quarter. */
function isBeamable(event: ScoreEvent): boolean {
  return !event.rest && event.length.num < BEAT;
}

/** One written note or rest. */
function eventOf(
  pitch: number | null,
  units: number,
  tied: boolean,
  fifths: number,
): ScoreEvent {
  return {
    rest: pitch === null,
    hidden: false,
    pitches: pitch === null ? [] : [spelled(pitch, tied, fifths)],
    length: { num: units, den: WHOLE },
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

/** A pitch with the letter it has in the key. */
function spelled(pitch: number, tied: boolean, fifths: number): ScorePitch {
  const halfStep = pitch % OCTAVE;
  const names = (fifths < 0 ? FLATS : SHARPS).map(spellingOf);
  return {
    ...names[halfStep],
    octave: Math.floor(pitch / OCTAVE) - 1,
    marked: false,
    tied,
  };
}

/** Takes a note such as `^C` apart. */
function spellingOf(note: string): Spelling {
  const alters: Readonly<Record<string, number>> = { "^": 1, _: -1 };
  return { step: note.slice(-1), alter: alters[note[0]] ?? 0 };
}
