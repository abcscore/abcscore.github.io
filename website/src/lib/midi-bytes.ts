/**
 * The bytes of a MIDI file: taking apart what abcjs writes and putting it
 * together again with other notes.
 *
 * @module
 */

/** Something that happens in a track. */
export type MidiEvent = {
  /** When, in ticks from the beginning of the track. */
  at: number;
  /** What, without the time in front of it. */
  bytes: readonly number[];
};

/** A track to be written. */
export type MidiTrack = {
  /** What comes before the first note, with the times in between. */
  setup: Uint8Array;
  /** The notes in the order they sound. */
  events: readonly MidiEvent[];
};

/** How long the first part of a file is, with its name and length. */
const HEADER_LENGTH = 14;
/** The name of a track and how many bytes its length takes. */
const TRACK_NAME = [..."MTrk"].map((letter) => letter.charCodeAt(0));
const SIZE_LENGTH = 4;

/** The kinds of events, in the upper half of their first byte. */
const KIND = 0xf0;
const CONTROL = 0xb0;
const PROGRAM = 0xc0;
/** How many bytes these events take, with the time in front. */
const CONTROL_LENGTH = 4;
const PROGRAM_LENGTH = 3;
/** A remark: its first byte, and how many come before its content. */
const META = 0xff;
const META_HEAD = 4;
/** The remark that ends a track. */
const META_END = 0x2f;
const TRACK_END = [0, META, META_END, 0];

const BYTE = 256;
const SEVEN_BITS = 128;

/**
 * Takes the tracks out of a file.
 *
 * @param file - a MIDI file as abcjs writes it
 * @returns what is in each track
 */
export function tracksOf(file: Uint8Array): Uint8Array[] {
  const tracks: Uint8Array[] = [];
  const head = TRACK_NAME.length + SIZE_LENGTH;
  let at = HEADER_LENGTH;
  while (at < file.length) {
    const size = file
      .subarray(at + TRACK_NAME.length, at + head)
      .reduce((sum, byte) => sum * BYTE + byte, 0);
    tracks.push(file.subarray(at + head, at + head + size));
    at += head + size;
  }
  return tracks;
}

/**
 * What a track says before its first note: name, tempo, instrument.
 *
 * @param track - a track as abcjs writes it
 */
export function setupOf(track: Uint8Array): Uint8Array {
  let end = 0;
  let length = 0;
  do {
    end += length;
    length = setupLength(track, end);
  } while (length > 0);
  return track.subarray(0, end);
}

/**
 * Puts a file together.
 *
 * @param file - the file the first part is taken from
 * @param tracks - as many tracks as that file has
 */
export function withTracks(
  file: Uint8Array,
  tracks: readonly MidiTrack[],
): Uint8Array<ArrayBuffer> {
  const written = tracks.flatMap(({ setup, events }) => {
    const content = [...setup, ...eventBytes(events), ...TRACK_END];
    return [...TRACK_NAME, ...sizeBytes(content.length), ...content];
  });
  return Uint8Array.from([...file.subarray(0, HEADER_LENGTH), ...written]);
}

/** How long the event at a place is - 0 if the notes start there. */
function setupLength(track: Uint8Array, at: number): number {
  const [time, status, kind, size] = track.subarray(at, at + META_HEAD);
  let length = 0;
  if (time === 0 && status === META && kind !== META_END) {
    length = META_HEAD + size;
  } else if (time === 0 && (status & KIND) === CONTROL) {
    length = CONTROL_LENGTH;
  } else if (time === 0 && (status & KIND) === PROGRAM) {
    length = PROGRAM_LENGTH;
  }
  return length;
}

function eventBytes(events: readonly MidiEvent[]): number[] {
  return events.flatMap(({ at, bytes }, index) => [
    ...timeBytes(at - (events[index - 1]?.at ?? 0)),
    ...bytes,
  ]);
}

/** Writes a time in as many bytes as it needs, seven bits in each. */
function timeBytes(time: number): number[] {
  const bytes = [time % SEVEN_BITS];
  let rest = Math.floor(time / SEVEN_BITS);
  while (rest > 0) {
    bytes.unshift((rest % SEVEN_BITS) + SEVEN_BITS);
    rest = Math.floor(rest / SEVEN_BITS);
  }
  return bytes;
}

function sizeBytes(size: number): number[] {
  return Array.from(
    { length: SIZE_LENGTH },
    (_byte, index) =>
      Math.floor(size / BYTE ** (SIZE_LENGTH - 1 - index)) % BYTE,
  );
}
