/**
 * Exporting a tune as a MIDI file.
 *
 * @remarks
 * abcjs writes the file, but its notes are written anew: it knows neither
 * signs like "D.C. al Fine" nor slurs, and gets short notes wrong.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { writeField } from "./editor/abc-fields";
import { fraction } from "./editor/abc-note";
import { attackedName, withSlurs } from "./legato";
import type { Passage } from "./measure-spans";
import type { MidiEvent } from "./midi-bytes";
import { setupOf, tracksOf, withTracks } from "./midi-bytes";
import type { PlaybackSettings } from "./score-playback";

/** A note in the list abcjs works out, times in whole notes. */
type ListedNote = {
  cmd: string;
  pitch: number;
  volume: number;
  start: number;
  duration: number;
  /** What it lacks at its end - below 0 under a slur. */
  gap?: number;
  instrument?: number;
  /** How far it lies beside its pitch, in hundredths of a semitone. */
  cents?: number;
};

/** A note of the file, times in whole notes. */
type Note = {
  pitch: number;
  volume: number;
  start: number;
  end: number;
  cents: number;
  instrument: string;
};

/** Beats are no finer than this part of a whole note. */
const FINEST_BEAT = 64;

/** How many ticks a whole note has in the files of abcjs. */
const TICKS = 1920;

/** A short note loses at most this share of its length, as when it is played. */
const LARGEST_GAP = 0.667;

/** Notes overlap by less than this under a slur, in whole notes. */
const SLUR_OVERLAP = 0.0015;

/** Times closer than this are the same, in whole notes. */
const ROUNDING = 1e-4;

/** The kinds of events, to be completed by the channel. */
const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const CONTROL = 0xb0;
const BEND = 0xe0;
const CHANNEL = 0x0f;

/** The switch that lets notes follow without a new attack. */
const LEGATO = 68;
const ON = 127;

/** The pitch wheel: its middle, and how far a semitone and a step are. */
const WHEEL = { middle: 8192, semitone: 4096, step: 128 };
const CENTS = 100;

/** What comes first of the things that happen at the same time. */
const RANK = { off: 0, before: 1, on: 2 };

/** The whole tune from its beginning to its end. */
const WHOLE: Passage = { from: 0, to: 1 };

/**
 * Turns a tune into a MIDI file that sounds like the playback.
 *
 * @param abc - the ABC text of one tune, with the instruments in it
 * @param settings - how it is played
 * @param transpose - semitones it sounds above what is written
 * @param order - the passages one after another, in shares of the tune
 * @returns the bytes of the file - null if there is no tune in the text
 */
export function midiFile(
  abc: string,
  { tempo, mutedVoices }: Pick<PlaybackSettings, "tempo" | "mutedVoices">,
  transpose: number,
  order: readonly Passage[] = [WHOLE],
): Uint8Array<ArrayBuffer> | null {
  const [tune] = abcjs.parseOnly(abc);
  const beat = fraction(
    Math.round((tune?.getBeatLength() ?? 0) * FINEST_BEAT) || 1,
    FINEST_BEAT,
  );
  const changed = tune !== undefined && Math.round(tune.getBpm()) !== tempo;
  const text = changed
    ? writeField(abc, "Q", `${beat.numerator}/${beat.denominator}=${tempo}`)
    : abc;
  const options = {
    voicesOff: [...mutedVoices],
    midiTranspose: transpose,
  };
  let file: Uint8Array<ArrayBuffer> | null = null;
  if (tune && tune.lines.length > 0) {
    // The types do not know that a text gives the files of all its tunes.
    const [written] = abcjs.synth.getMidiFile(text, {
      ...options,
      midiOutputType: "binary",
    }) as unknown as Uint8Array<ArrayBuffer>[];
    const { tracks, totalDuration } = abcjs
      .parseOnly(text)[0]
      .setUpAudio(options);
    // The first track of the file only holds tempo, meter and key.
    file = withTracks(
      written,
      tracksOf(written).map((track, index) => {
        const setup = setupOf(track);
        const notes = soundingNotes(
          (tracks[index - 1] ?? []) as unknown as ListedNote[],
        );
        return {
          setup,
          events: eventsOf(
            inOrder(notes, order, totalDuration),
            channelOf(setup),
          ),
        };
      }),
    );
  }
  return file;
}

/** The notes of a track that are heard, with the slurs worked out. */
function soundingNotes(track: readonly ListedNote[]): Note[] {
  const notes = track
    .filter(
      ({ cmd, duration, volume }) =>
        cmd === "note" && duration > 0 && volume > 0,
    )
    .map(({ pitch, volume, start, duration, gap = 0, instrument, cents }) => ({
      pitch,
      volume: Math.round(volume),
      start,
      end: start + duration - Math.min(gap, duration * LARGEST_GAP),
      cents: cents ?? 0,
      instrument: abcjs.synth.instrumentIndexToName[instrument ?? 0] ?? "",
    }));
  // Nothing is to be cut off for the next note: that is for recordings.
  return withSlurs(notes, Infinity);
}

/** Puts the notes one after another as they are to be heard. */
function inOrder(
  notes: readonly Note[],
  order: readonly Passage[],
  total: number,
): Note[] {
  let past = 0;
  return order.flatMap(({ from, to }) => {
    const start = from * total;
    const end = to * total;
    const shift = past - start;
    past += end - start;
    return notes
      .filter(
        (note) => note.start > start - ROUNDING && note.start < end - ROUNDING,
      )
      .map((note) => ({
        ...note,
        start: note.start + shift,
        end: Math.min(note.end, end) + shift,
      }));
  });
}

/** Turns notes into what happens on a channel. */
function eventsOf(notes: readonly Note[], channel: number): MidiEvent[] {
  const events = notes.flatMap((note, index) => {
    const { pitch, volume, cents } = note;
    const legato = isLegato(note, notes);
    const start = ticksOf(note.start);
    // The same key cannot be pressed again before it is let go.
    const again = notes
      .slice(index + 1)
      .find((other) => other.pitch === pitch && other.start > note.start);
    const end = Math.max(
      start + 1,
      ticksOf(Math.min(note.end, again?.start ?? Infinity)),
    );
    return [
      ...(legato
        ? [
            event(start, RANK.before, CONTROL, LEGATO, ON),
            event(end, RANK.off, CONTROL, LEGATO, 0),
          ]
        : []),
      ...(cents === 0
        ? []
        : [
            event(start, RANK.before, BEND, ...wheelOf(cents)),
            event(end, RANK.off, BEND, ...wheelOf(0)),
          ]),
      event(start, RANK.on, NOTE_ON, pitch, volume),
      event(end, RANK.off, NOTE_OFF, pitch, 0),
    ];
  });
  return events.sort(
    (one, other) => one.at - other.at || one.rank - other.rank,
  );

  function event(
    at: number,
    rank: number,
    kind: number,
    ...data: number[]
  ): MidiEvent & { rank: number } {
    return { at, rank, bytes: [kind + channel, ...data] };
  }
}

/**
 * Whether a note follows without a new attack. The switch for that allows
 * only one note at a time, so chords do without it.
 */
function isLegato(note: Note, notes: readonly Note[]): boolean {
  return (
    attackedName(note.instrument) !== null &&
    !notes.some(
      (other) =>
        other !== note &&
        Math.min(note.end, other.end) - Math.max(note.start, other.start) >
          SLUR_OVERLAP,
    )
  );
}

function ticksOf(time: number): number {
  return Math.round(time * TICKS);
}

/** Where the pitch wheel stands, in two bytes. */
function wheelOf(cents: number): [number, number] {
  const value = Math.round(WHEEL.middle + (cents / CENTS) * WHEEL.semitone);
  return [value % WHEEL.step, Math.floor(value / WHEEL.step)];
}

/** The channel the setup of a track speaks of. */
function channelOf(setup: Uint8Array): number {
  const control = setup.findIndex(
    (byte, index) =>
      byte - (byte & CHANNEL) === CONTROL && setup[index - 1] === 0,
  );
  return control < 0 ? 0 : setup[control] & CHANNEL;
}
