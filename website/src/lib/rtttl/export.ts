/**
 * Exporting the voices of a tune as ringtones in RTTTL.
 *
 * @remarks
 * The notes come from what abcjs plays, so repeats, ties, ornaments and
 * changes of key, meter and tempo are worked out already. RTTTL has one
 * note at a time: of notes that sound together the highest is kept.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { parseAbcHeader } from "../abc-header";
import { applyVoiceChoices, resolveVoices } from "../abc-voices";
import type { Defaults } from "./import";
import {
  DURATIONS,
  ITEM_JOINT,
  NAME_JOINT,
  NOTE_NAMES,
  OCTAVE,
  OCTAVES,
  QUARTERS,
  REST,
  SECTION_JOINT,
} from "./format";

/** A stretch of the melody in steps; the pitch is null for a rest. */
type Tone = { pitch: number | null; start: number; end: number };

/** A note as it is written, before the defaults are taken off. */
type Written = { duration: number; name: string; dot: string; octave: string };

/** Times are rounded to 32nds, the shortest note there is. */
const WHOLE = 32;

/** The lengths a note can have in steps, longest first. */
const LENGTHS = DURATIONS.flatMap((duration) => {
  const steps = WHOLE / duration;
  const plain = { steps, duration, dot: "" };
  const dotted = { steps: steps + steps / 2, duration, dot: "." };
  // A dotted 32nd does not fit the steps.
  return steps === 1 ? [plain] : [dotted, plain];
}).sort((one, other) => other.steps - one.steps);

/** The defaults if there is nothing to count. */
const STANDARD = { duration: "4", octave: "5" };

/** What would end the name or the line early. */
const UNFIT_IN_NAME = /[:,\s]+/g;

/**
 * Turns one voice of a tune into a ringtone.
 *
 * @remarks
 * Voices that lie too low or too high are moved by whole octaves. Triplets
 * are rounded to 32nds without the tune drifting. Lengths RTTTL does not
 * have, such as five eighths, become two notes.
 *
 * @param abc - the ABC text of one tune, as it sounds
 * @param voiceId - the id of the voice
 * @param fallbackName - the name if the tune has no title
 * @param kept - defaults to write the notes with; the octaves then stay as
 *   they are. If left out the most frequent ones are taken.
 * @returns the ringtone, one line - null if the voice has no notes
 */
export function exportRtttl(
  abc: string,
  voiceId: string,
  fallbackName: string,
  kept?: Pick<Defaults, "duration" | "octave">,
): string | null {
  const header = parseAbcHeader(abc);
  const alone = applyVoiceChoices(
    abc,
    resolveVoices(header.voices, {}).map((voice) => ({
      ...voice,
      hidden: voice.id !== voiceId,
    })),
  );
  const [tune] = abcjs.parseOnly(alone);
  const sounding = tune ? melodyOf(tune) : [];
  const melody = kept ? sounding : intoRange(sounding);
  let rtttl: string | null = null;
  if (melody.length > 0) {
    const notes = melody.flatMap(writtenTone);
    const duration = String(
      kept?.duration ??
        mostFrequent(
          notes.map((note) => String(note.duration)),
          STANDARD.duration,
        ),
    );
    const octave = String(
      kept?.octave ??
        mostFrequent(
          notes.map((note) => note.octave).filter(Boolean),
          STANDARD.octave,
        ),
    );
    const tempo = Math.round(
      tune.getBpm() * (tune.getBeatLength() ?? 1 / QUARTERS) * QUARTERS,
    );
    rtttl = [
      ringtoneName(header.title || fallbackName),
      `d=${duration},o=${octave},b=${tempo}`,
      notes
        .map(
          (note) =>
            (String(note.duration) === duration ? "" : note.duration) +
            note.name +
            note.dot +
            (note.octave === octave ? "" : note.octave),
        )
        .join(ITEM_JOINT),
    ].join(SECTION_JOINT);
  }
  return rtttl;
}

/**
 * Turns several voices of a tune into one file: a ringtone on every line.
 *
 * @param abc - the ABC text of one tune, as it sounds
 * @param voices - the voices with the names their ringtones get
 * @param fallbackName - the title if the tune has none
 * @returns the lines, named "title - voice" - null if no voice has notes
 */
export function exportRtttlVoices(
  abc: string,
  voices: readonly { id: string; name: string }[],
  fallbackName: string,
): string | null {
  const title = parseAbcHeader(abc).title || fallbackName;
  const lines = voices.flatMap(({ id, name }) => {
    const rtttl = exportRtttl(abc, id, fallbackName);
    return rtttl === null
      ? []
      : [
          ringtoneName(title + NAME_JOINT + name) +
            rtttl.slice(rtttl.indexOf(SECTION_JOINT)),
        ];
  });
  return lines.length > 0 ? lines.join("\n") : null;
}

/**
 * Makes a name fit for a ringtone.
 *
 * @param name - the name, maybe with colons, commas or line breaks
 */
export function ringtoneName(name: string): string {
  return name.replace(UNFIT_IN_NAME, " ").trim();
}

/** The highest notes of a tune, with the rests between and behind them. */
function melodyOf(tune: abcjs.TuneObject): Tone[] {
  const audio = tune.setUpAudio({ chordsOff: true });
  const sounding = audio.tracks
    .flat()
    .flatMap((event) =>
      event.cmd === "note"
        ? [
            {
              pitch: event.pitch,
              start: Math.round(event.start * WHOLE),
              end: Math.round((event.start + event.duration) * WHOLE),
            },
          ]
        : [],
    )
    .filter((tone) => tone.end > tone.start)
    .sort((one, other) => one.start - other.start || other.pitch - one.pitch);
  const melody: Tone[] = [];
  let end = 0;
  for (const tone of sounding) {
    const last = melody.at(-1);
    const overlaps = last !== undefined && tone.start < last.end;
    if (!overlaps || tone.pitch > (last.pitch ?? 0)) {
      if (overlaps) {
        last.end = tone.start;
      } else if (tone.start > end) {
        melody.push({ pitch: null, start: end, end: tone.start });
      }
      melody.push(tone);
      end = tone.end;
    }
  }
  const whole = Math.round(audio.totalDuration * WHOLE);
  if (melody.length > 0 && whole > end) {
    melody.push({ pitch: null, start: end, end: whole });
  }
  return melody.filter((tone) => tone.end > tone.start);
}

/** Moves a melody by octaves until it lies where RTTTL has notes. */
function intoRange(melody: readonly Tone[]): Tone[] {
  const pitches = melody.flatMap((tone) => tone.pitch ?? []);
  const lowest = octaveOf(Math.min(...pitches));
  const highest = octaveOf(Math.max(...pitches));
  let shift = 0;
  if (lowest < OCTAVES.lowest) {
    shift = OCTAVES.lowest - lowest;
  } else if (highest > OCTAVES.highest) {
    shift = Math.max(OCTAVES.highest - highest, OCTAVES.lowest - lowest);
  }
  return melody.map((tone) => {
    let pitch = tone.pitch;
    if (pitch !== null) {
      pitch += shift * OCTAVE;
      // Only in a voice wider than all octaves of the format.
      const above = Math.max(0, octaveOf(pitch) - OCTAVES.highest);
      pitch -= above * OCTAVE;
    }
    return { ...tone, pitch };
  });
}

/** The octave of a MIDI pitch: 4 starts at middle C. */
function octaveOf(pitch: number): number {
  return Math.floor(pitch / OCTAVE) - 1;
}

/** Writes a note or rest - as several if no single length fits. */
function writtenTone(tone: Tone): Written[] {
  const written: Written[] = [];
  let left = tone.end - tone.start;
  while (left > 0) {
    const room = left;
    const length =
      LENGTHS.find((other) => other.steps <= room) ??
      LENGTHS[LENGTHS.length - 1];
    written.push({
      duration: length.duration,
      name: tone.pitch === null ? REST : NOTE_NAMES[tone.pitch % OCTAVE],
      dot: length.dot,
      octave: tone.pitch === null ? "" : String(octaveOf(tone.pitch)),
    });
    left -= length.steps;
  }
  return written;
}

/** The value that occurs most, the first of equals. */
function mostFrequent(values: readonly string[], fallback: string): string {
  const counts = new Map<string, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return (
    [...counts].sort((one, other) => other[1] - one[1])[0]?.[0] ?? fallback
  );
}
