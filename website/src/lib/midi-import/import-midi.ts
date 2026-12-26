/**
 * Importing a MIDI file as ABC text: what was played becomes notes on the
 * staves, one for every track and channel.
 *
 * @remarks
 * A MIDI file knows when keys go down and up, but not how that is written.
 * The result is a proposal: note values, voices and accidentals are the
 * simplest ones that fit.
 *
 * @module
 */
import { writtenLengths } from "../musicxml/note-lengths";
import { keyName } from "../musicxml/read-score";
import type {
  DrumMap,
  ScoreEvent,
  ScoreMeasure,
  ScorePitch,
  ScoreVoice,
} from "../musicxml/score";
import { emptyEvent, fraction, placeDrum } from "../musicxml/score";
import { writeAbc } from "../musicxml/write-abc";
import { groupBy } from "./group-by";
import type { Chord } from "./quantize";
import { layered, quantized, struck, UNITS } from "./quantize";
import type { MidiFile, MidiNote } from "./read-midi";
import { readMidi } from "./read-midi";

/** The endings of the files that can be imported. */
export const MIDI_ENDINGS = [".mid", ".midi"];

/** A measure between two places, counted in units of a quarter. */
type Frame = {
  start: number;
  end: number;
  /** The meter and the key in it, in the words of ABC. */
  meter: string;
  key: string;
  fifths: number;
  minor: boolean;
  /** The tempo it starts with, in quarter notes a minute. */
  tempo: number;
};

/** A piece of a layer: a chord, or a rest without pitches. */
type Piece = Chord & {
  /** Whether the chord goes on in the next piece. */
  tied: boolean;
  /** Whether it stands in a triplet, and whether that ends with it. */
  triplet: boolean;
  tripletEnd: boolean;
};

/** The channel of the drums, counted from 0. */
const DRUM_CHANNEL = 9;

/** Quarter notes in a whole note. */
const QUARTERS = 4;
const WHOLE = QUARTERS * UNITS;

/** What holds until the file says something else. */
const FIRST_METER = { at: 0, num: 4, den: 4 };
const FIRST_KEY = { at: 0, fifths: 0, minor: false };
const FIRST_TEMPO = { at: 0, bpm: 120 };

/** Smaller changes of the tempo are only the way it was played. */
const TEMPO_CHANGE = 0.03;

/** Three notes in the time of two. */
const TRIPLET = { actual: 3, normal: 2 };
/** What every place of a beat without triplets is a multiple of. */
const STRAIGHT = 3;

/** Meters of eighths have beats of three of them. */
const EIGHTHS = "8";
const COMPOUND = 3;

/** Voices that lie below this pitch on average get a bass clef. */
const BASS_BELOW = 55;

const OCTAVE = 12;
/** The octave MIDI starts counting with. */
const LOWEST_OCTAVE = -1;

/** The letters in the order of their fifths, F first. */
const FIFTHS = "FCGDAEB";
/** Half steps in a fifth. */
const FIFTH = 7;
/** How far below the key the names of notes start, in fifths. */
const LOWEST_NAME = { major: 3, minor: 2 };

/** Where the drums stand on the staff, an x for the note head behind it. */
const DRUM_PLACES: Readonly<Record<number, string>> = {
  35: "F4",
  36: "F4",
  37: "C5",
  38: "C5",
  39: "B5x",
  40: "C5",
  41: "A4",
  42: "G5x",
  43: "A4",
  44: "D4x",
  45: "D5",
  46: "G5x",
  47: "D5",
  48: "E5",
  49: "A5x",
  50: "E5",
  51: "F5x",
  53: "F5x",
  54: "B5x",
  55: "A5x",
  56: "B5x",
  57: "A5x",
  59: "F5x",
};
/** Where all other drums stand, as far as there is room. */
const OTHER_PLACES = ["B4", "G4", "E4", "C4", "C6", "D6", "E6"];

/**
 * Turns the content of a MIDI file into ABC text.
 *
 * @param bytes - the content of the file
 * @param title - the title of the tune
 * @returns the ABC text of one tune, null if the file has no notes
 */
export function importMidi(bytes: Uint8Array, title: string): string | null {
  const file = readMidi(bytes);
  let abc: string | null = null;
  if (file) {
    const groups = [
      ...groupBy(file.notes, ({ track, channel }) => `${track}:${channel}`),
    ].map(([, notes]) => notes);
    const parts = groups.map((notes) => ({
      notes,
      layers: layersOf(notes, file.division),
    }));
    const end = Math.max(
      ...parts.flatMap(({ layers }) =>
        layers.map((layer) => layer[layer.length - 1].end),
      ),
    );
    const frames = framesOf(file, end);
    const drums: DrumMap = {};
    const [first] = frames;
    abc = writeAbc({
      title,
      composer: "",
      meter: first.meter,
      key: first.key,
      tempo: first.tempo,
      drums,
      voices: parts.map(({ notes, layers }, index) =>
        voiceOf(nameOf(file, notes), notes, layers, frames, drums, index === 0),
      ),
    });
  }
  return abc;
}

function layersOf(notes: readonly MidiNote[], division: number): Chord[][] {
  const chords = quantized(
    notes.map(({ start, end, pitch }) => ({
      start: start / division,
      end: end / division,
      pitch,
    })),
  );
  return isDrums(notes) ? [struck(chords)] : layered(chords);
}

function isDrums([note]: readonly MidiNote[]): boolean {
  return note.channel === DRUM_CHANNEL;
}

/** The name of a voice: that of its track. */
function nameOf(file: MidiFile, [note]: readonly MidiNote[]): string {
  return file.names[note.track] ?? "";
}

/** Divides the time up to an end into measures. */
function framesOf(file: MidiFile, end: number): Frame[] {
  const frames: Frame[] = [];
  let start = 0;
  let tempo = 0;
  while (start < end) {
    const at = (start / UNITS) * file.division;
    const { num, den } = lastBefore(file.meters, at) ?? FIRST_METER;
    const { fifths, minor } = lastBefore(file.keys, at) ?? FIRST_KEY;
    const { bpm } = lastBefore(file.tempos, at) ?? FIRST_TEMPO;
    if (Math.abs(bpm - tempo) > tempo * TEMPO_CHANGE) {
      tempo = Math.round(bpm);
    }
    const length = Math.max(1, Math.round((num * WHOLE) / den));
    frames.push({
      start,
      end: start + length,
      meter: `${num}/${den}`,
      key: keyName(fifths, minor ? "minor" : "major"),
      fifths,
      minor,
      tempo,
    });
    start += length;
  }
  return frames;
}

/** What was said last up to a time. */
function lastBefore<Said extends { at: number }>(
  said: readonly Said[],
  time: number,
): Said | undefined {
  // Rounding must not move a change into the measure behind.
  return said.filter(({ at }) => at <= time + 1).at(-1);
}

/** Writes the notes of a track on a staff, measure by measure. */
function voiceOf(
  name: string,
  notes: readonly MidiNote[],
  layers: readonly Chord[][],
  frames: readonly Frame[],
  drums: DrumMap,
  leads: boolean,
): ScoreVoice {
  const average =
    notes.reduce((sum, { pitch }) => sum + pitch, 0) / notes.length;
  const drumming = isDrums(notes);
  let clef = average < BASS_BELOW ? "bass" : "treble";
  if (drumming) {
    clef = "perc";
  }
  const measures = frames.map((frame, index): ScoreMeasure => {
    const before = frames[index - 1];
    const spell = (pitch: number): ScorePitch[] =>
      drumming ? drumAt(pitch, drums) : [spelled(pitch, frame)];
    const events = layers.map((layer) =>
      piecesOf(layer, frame).map((piece, at, all) =>
        eventOf(piece, all[at + 1], frame, spell),
      ),
    );
    return {
      fifths: frame.fifths,
      fields: before ? changes(before, frame, leads) : [],
      repeatStart: false,
      ending: "",
      closing: index === frames.length - 1 ? "|]" : "|",
      newLine: false,
      // The second voice of a staff is only there where it has notes.
      layers: events.filter(
        (layer, number) => number === 0 || layer.some(({ rest }) => !rest),
      ),
    };
  });
  return { name, shortName: "", clef, staves: 1, measures };
}

/** The fields in front of a measure for what is new in it. */
function changes(before: Frame, frame: Frame, leads: boolean): string[] {
  return [
    ...(before.key === frame.key ? [] : [`[K:${frame.key}]`]),
    ...(before.meter === frame.meter ? [] : [`[M:${frame.meter}]`]),
    // One voice tells the tempo for all.
    ...(leads && before.tempo !== frame.tempo
      ? [`[Q:1/4=${frame.tempo}]`]
      : []),
  ];
}

/** The part of a layer inside a measure, with rests in its gaps. */
function piecesOf(layer: readonly Chord[], frame: Frame): Piece[] {
  const spans: Chord[] = [];
  let at = frame.start;
  for (const chord of layer) {
    if (chord.end > frame.start && chord.start < frame.end) {
      const start = Math.max(chord.start, frame.start);
      if (start > at) {
        spans.push({ start: at, end: start, pitches: [] });
      }
      spans.push({ ...chord, start });
      at = chord.end;
    }
  }
  if (at < frame.end) {
    spans.push({ start: at, end: frame.end, pitches: [] });
  }
  const triplets = tripletBeats(spans);
  return spans.flatMap((span) => cut(span, frame, triplets));
}

/** The beats that are divided into triplets, by where they start. */
function tripletBeats(spans: readonly Chord[]): Set<number> {
  return new Set(
    spans
      .flatMap(({ start, end }) => [start, end])
      .filter((place) => place % STRAIGHT !== 0)
      .map(beatOf),
  );
}

/** Cuts a note or rest into pieces that can be written. */
function cut(
  span: Chord,
  frame: Frame,
  triplets: ReadonlySet<number>,
): Piece[] {
  const pieces: Piece[] = [];
  let at = span.start;
  const last = Math.min(span.end, frame.end);
  while (at < last) {
    const beat = beatOf(at);
    const triplet = triplets.has(beat);
    let end = Math.min(last, nextTriplet(at, triplets));
    if (triplet) {
      end = Math.min(last, beat + UNITS);
    } else if (at > beat && !isSyncope(at - beat, end - at)) {
      // The beat stays visible: a note that crosses it is tied over.
      end = Math.min(end, beat + UNITS);
    }
    const [{ length }] = writtenLengths(
      fraction(
        (end - at) * (triplet ? TRIPLET.actual : 1),
        WHOLE * (triplet ? TRIPLET.normal : 1),
      ),
    );
    const shrunk = triplet ? TRIPLET.normal / TRIPLET.actual : 1;
    const next = at + Math.round((length.num * WHOLE * shrunk) / length.den);
    pieces.push({
      start: at,
      end: next,
      pitches: span.pitches,
      tied: next < span.end && span.pitches.length > 0,
      triplet,
      tripletEnd: triplet && (next === beat + UNITS || next === frame.end),
    });
    at = next;
  }
  return pieces;
}

/** Whether a note is the usual one between the beats: eighth, quarter. */
function isSyncope(offset: number, length: number): boolean {
  return offset === UNITS / 2 && length === UNITS;
}

function nextTriplet(at: number, triplets: ReadonlySet<number>): number {
  return Math.min(...[...triplets].filter((beat) => beat > at), Infinity);
}

function beatOf(place: number): number {
  return Math.floor(place / UNITS) * UNITS;
}

/** A piece as it is written, under a beam with the next one if it can be. */
function eventOf(
  piece: Piece,
  next: Piece | undefined,
  frame: Frame,
  spell: (pitch: number) => ScorePitch[],
): ScoreEvent {
  const { start, end, triplet } = piece;
  // In meters of eighths three of them are a beat.
  const [count, value] = frame.meter.split("/");
  const compound = value === EIGHTHS && Number(count) % COMPOUND === 0;
  const beat = compound ? (UNITS / 2) * COMPOUND : UNITS;
  const group = (place: number): number =>
    Math.floor((place - frame.start) / beat);
  const short = (other: Piece): boolean =>
    other.pitches.length > 0 && other.end - other.start < UNITS;
  return {
    ...emptyEvent(),
    rest: piece.pitches.length === 0,
    pitches: piece.pitches
      .toSorted((low, high) => low - high)
      .flatMap(spell)
      .map((pitch) => ({ ...pitch, tied: piece.tied })),
    length: fraction(
      (end - start) * (triplet ? TRIPLET.actual : 1),
      WHOLE * (triplet ? TRIPLET.normal : 1),
    ),
    tuplet: triplet ? TRIPLET : null,
    tupletEnd: piece.tripletEnd,
    beamed:
      next !== undefined &&
      short(piece) &&
      short(next) &&
      group(start) === group(next.start),
  };
}

/** The name of a pitch that suits a key best. */
function spelled(midi: number, { fifths, minor }: Frame): ScorePitch {
  const lowest = fifths - LOWEST_NAME[minor ? "minor" : "major"];
  // C is 0, every fifth up is one more: the first of twelve that fits.
  const place =
    lowest + ((((midi * FIFTH - lowest) % OCTAVE) + OCTAVE) % OCTAVE);
  const index = place + 1;
  const alter = Math.floor(index / FIFTHS.length);
  const step = FIFTHS[index - alter * FIFTHS.length];
  return {
    step,
    alter,
    octave: Math.floor((midi - alter) / OCTAVE) + LOWEST_OCTAVE,
    marked: false,
    tied: false,
  };
}

/** The place of a drum on the staff - nothing if there is none left. */
function drumAt(sound: number, drums: DrumMap): ScorePitch[] {
  const usual = DRUM_PLACES[sound];
  const places = usual ? [usual, ...OTHER_PLACES] : OTHER_PLACES;
  let placed: ScorePitch | null = null;
  for (const [step, octave] of places) {
    placed ??= placeDrum(
      drums,
      { step, octave: Number(octave), alter: 0, marked: false, tied: false },
      { sound, head: usual?.slice(2) ?? "" },
    );
  }
  return placed ? [placed] : [];
}
