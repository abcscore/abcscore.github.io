/**
 * Reading what a MIDI file holds: its notes, and what it says about tempo,
 * meter and key.
 *
 * @module
 */

/** A note as it is played, with times in ticks of the file. */
export type MidiNote = {
  /** The track and the channel it is on, both counted from 0. */
  track: number;
  channel: number;
  pitch: number;
  start: number;
  end: number;
};

/** The content of a MIDI file. */
export type MidiFile = {
  /** How many ticks a quarter note has. */
  division: number;
  notes: MidiNote[];
  /** Changes of the tempo, in quarter notes a minute. */
  tempos: { at: number; bpm: number }[];
  meters: { at: number; num: number; den: number }[];
  /** Changes of the key: sharps (positive) or flats. */
  keys: { at: number; fifths: number; minor: boolean }[];
  /** The names of the tracks, empty for none. */
  names: string[];
};

/** A place in the bytes of the file that moves on while it is read. */
type Cursor = { bytes: Uint8Array; at: number };

/** How the parts of a file start. */
const HEADER = "MThd";
const TRACK = "MTrk";
const NAME_LENGTH = 4;
/** How many bytes the length of a part takes. */
const SIZE_LENGTH = 4;

/** The kinds of events, in the upper half of their first byte. */
const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const KIND = 0xf0;
const CHANNEL = 0x0f;
/** Kinds with one byte behind them instead of two: program and pressure. */
const PROGRAM = 0xc0;
const PRESSURE = 0xd0;
const SHORT_KINDS = [PROGRAM, PRESSURE];
/** From here on a byte starts an event, below it is data. */
const STATUS = 0x80;
const META = 0xff;

/** The kinds of remarks in a file. */
const META_NAME = 0x03;
const META_TEMPO = 0x51;
const META_METER = 0x58;
const META_KEY = 0x59;

const BYTE = 256;
const SEVEN_BITS = 7;
const DATA_BITS = 0x7f;
/** The first byte that stands for a negative number. */
const NEGATIVE = 128;

const MICROSECONDS_PER_MINUTE = 60_000_000;

/** Set in the time format of files that count film frames. */
const FRAMES = 0x8000;
/** How many quarter notes a second has at the tempo a file starts with. */
const QUARTERS_PER_SECOND = 2;

/**
 * Reads a MIDI file.
 *
 * @param bytes - the content of the file
 * @returns what it holds, null if it is no MIDI file or has no notes
 */
export function readMidi(bytes: Uint8Array): MidiFile | null {
  let file: MidiFile | null = null;
  try {
    file = readFile(bytes);
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }
    // It ends in the middle of something: not a whole MIDI file.
  }
  return file && file.notes.length > 0 ? file : null;
}

function readFile(bytes: Uint8Array): MidiFile | null {
  // Some programs wrap the file up, so it does not start at once.
  const start = startOf(bytes, HEADER);
  let file: MidiFile | null = null;
  if (start >= 0) {
    const header: Cursor = { bytes, at: start + NAME_LENGTH };
    const length = number(header, SIZE_LENGTH);
    const body = header.at;
    number(header, 2);
    const tracks = number(header, 2);
    file = {
      division: divisionOf(number(header, 2)),
      notes: [],
      tempos: [],
      meters: [],
      keys: [],
      names: [],
    };
    const cursor: Cursor = { bytes, at: body + length };
    while (cursor.at < bytes.length && file.names.length < tracks) {
      const name = text(cursor, NAME_LENGTH);
      const size = number(cursor, SIZE_LENGTH);
      const end = Math.min(bytes.length, cursor.at + size);
      if (name === TRACK) {
        readTrack({ bytes: bytes.subarray(0, end), at: cursor.at }, file);
      }
      cursor.at = end;
    }
  }
  return file;
}

/** Reads one track and adds what it holds to the file. */
function readTrack(cursor: Cursor, file: MidiFile): void {
  const track = file.names.length;
  /** The notes that sound right now, by channel and pitch. */
  const open = new Map<number, MidiNote[]>();
  let time = 0;
  let status = 0;
  file.names.push("");
  while (cursor.at < cursor.bytes.length) {
    time += variable(cursor);
    const next = cursor.bytes[cursor.at];
    if (next >= STATUS) {
      cursor.at++;
    }
    if (next === META) {
      const kind = byte(cursor);
      const length = variable(cursor);
      readMeta(kind, { ...cursor }, length, time, file);
      skip(cursor, length);
    } else if (next >= KIND) {
      skip(cursor, variable(cursor));
    } else {
      // Without a kind of its own an event is like the one before it.
      status = next >= STATUS ? next : status;
      const kind = status & KIND;
      const pitch = byte(cursor);
      const strength = SHORT_KINDS.includes(kind) ? 0 : byte(cursor);
      const channel = status & CHANNEL;
      const place = channel * BYTE + pitch;
      if (kind === NOTE_ON && strength > 0) {
        const note = { track, channel, pitch, start: time, end: time };
        file.notes.push(note);
        open.set(place, [...(open.get(place) ?? []), note]);
      } else if (kind === NOTE_ON || kind === NOTE_OFF) {
        const [note, ...others] = open.get(place) ?? [];
        if (note) {
          note.end = time;
        }
        open.set(place, others);
      }
    }
  }
  for (const note of [...open.values()].flat()) {
    note.end = time;
  }
}

/** Reads a remark: a name, a tempo, a meter or a key. */
function readMeta(
  kind: number,
  cursor: Cursor,
  length: number,
  at: number,
  file: MidiFile,
): void {
  switch (kind) {
    case META_NAME:
      file.names[file.names.length - 1] ||= text(cursor, length).trim();
      break;
    case META_TEMPO:
      file.tempos.push({
        at,
        bpm: MICROSECONDS_PER_MINUTE / Math.max(1, number(cursor, length)),
      });
      break;
    case META_METER:
      file.meters.push({ at, num: byte(cursor) || 1, den: 2 ** byte(cursor) });
      break;
    case META_KEY: {
      const fifths = byte(cursor);
      file.keys.push({
        at,
        fifths: fifths >= NEGATIVE ? fifths - BYTE : fifths,
        minor: byte(cursor) === 1,
      });
      break;
    }
    default:
      break;
  }
}

/** The ticks of a quarter note, also if the file counts film frames. */
function divisionOf(given: number): number {
  const frames = BYTE - Math.floor(given / BYTE);
  return Math.max(
    1,
    given >= FRAMES ? (frames * (given % BYTE)) / QUARTERS_PER_SECOND : given,
  );
}

function startOf(bytes: Uint8Array, name: string): number {
  return bytes.findIndex((_byte, index) =>
    [...name].every(
      (letter, offset) => bytes[index + offset] === letter.charCodeAt(0),
    ),
  );
}

/** Reads names: in UTF-8, or in the letters older programs write. */
function text(cursor: Cursor, length: number): string {
  const piece = cursor.bytes.subarray(cursor.at, cursor.at + length);
  skip(cursor, length);
  let read: string;
  try {
    read = new TextDecoder("utf-8", { fatal: true }).decode(piece);
  } catch {
    read = new TextDecoder("windows-1252").decode(piece);
  }
  return read;
}

function number(cursor: Cursor, length: number): number {
  let value = 0;
  for (let index = 0; index < length; index++) {
    value = value * BYTE + byte(cursor);
  }
  return value;
}

/** Reads a number that takes as many bytes as it needs. */
function variable(cursor: Cursor): number {
  let value = 0;
  let next = 0;
  do {
    next = byte(cursor);
    value = value * 2 ** SEVEN_BITS + (next & DATA_BITS);
  } while (next >= STATUS);
  return value;
}

function byte(cursor: Cursor): number {
  if (cursor.at >= cursor.bytes.length) {
    throw new RangeError("The file ends too early");
  }
  return cursor.bytes[cursor.at++];
}

function skip(cursor: Cursor, length: number): void {
  cursor.at += length;
}
