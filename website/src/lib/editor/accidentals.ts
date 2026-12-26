/**
 * How notes sound where they stand - with the key, the accidentals before
 * them and ties - and how to write a sounding pitch there.
 *
 * @module
 */
import type { NotePitch, NoteToken } from "./abc-note";
import { formatNote, gracesOf, parseNote, withGraces } from "./abc-note";
import type { ScoreItem } from "./score-items";

/** A pitch as a place on the staff and how far it is raised there. */
export type Sound = { step: number; alter: number };

/** A pitch as it sounds, maybe only because a tie leads to it. */
export type Heard = Sound & { tied: boolean };

/** The accidentals of a measure so far, by staff step. */
export type Accidentals = Map<number, number>;

/** An element of a measure, its note and how that sounds. */
export type Reading = {
  item: ScoreItem;
  token: NoteToken | null;
  heard: Heard[];
  /** How the grace notes in front of it sound. */
  graces: Heard[];
};

/** The letters of an octave, and where each lies in half steps above C. */
const LETTERS = "CDEFGAB";
const HALF_STEPS = "C D EF G A B";

const OCTAVE = 12;

/** Middle C as a MIDI pitch - step 0 on the staff. */
const MIDDLE_C = 60;

/** The accidentals of ABC from the double flat on, and which is none. */
const SIGNS = ["__", "_", "=", "^", "^^"];
const NATURAL = SIGNS.indexOf("=");

/** Ties a note to the next one. */
const TIE = "-";

/**
 * Moves some notes by half steps, whatever the key.
 *
 * @remarks
 * Notes that are not moved keep their sound: they get an accidental where
 * a moved note in front of them would change it.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param moved - the elements to move
 * @param semitones - how far, positive is up
 * @returns the changed text, and where a place of the old text is in it
 */
export function movedBySemitones(
  abc: string,
  items: readonly ScoreItem[],
  moved: readonly ScoreItem[],
  semitones: number,
): { abc: string; placeOf: (position: number) => number } {
  const measures = new Set(moved.map((item) => measureOf(items, item)[0]));
  const changes = [...measures]
    .flatMap((first) => {
      const readings = readMeasure(abc, items, first);
      const written: Accidentals = new Map();
      return readings.flatMap(({ item, token, heard, graces }) => {
        const own = moved.includes(item);
        const move = (pitch: NotePitch, sound: Heard): NotePitch =>
          own
            ? writtenPitch(
                spelled(midiOf(sound) + semitones, item),
                item,
                written,
              )
            : kept(pitch, sound, item, written);
        let text: string | null = null;
        if (token && token.pitches.length > 0) {
          // Grace notes come first: their accidentals hold for the note too.
          const graced = withGraces(token, (pitch, index) =>
            move(pitch, graces[index]),
          );
          const pitches = token.pitches.map((pitch, index) =>
            move(pitch, heard[index]),
          );
          text = formatNote({ ...graced, pitches });
        }
        return text === null ? [] : [{ item, text }];
      });
    })
    .sort((one, other) => one.item.start - other.item.start);
  let text = "";
  let at = 0;
  for (const { item, text: note } of changes) {
    text += abc.slice(at, item.start) + note;
    at = item.end;
  }
  return {
    abc: text + abc.slice(at),
    placeOf: (position) =>
      changes
        .filter(({ item }) => item.end <= position)
        .reduce(
          (place, { item, text: note }) =>
            place + note.length - (item.end - item.start),
          position,
        ),
  };
}

/**
 * How to write a sounding pitch at an element of the sheet.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param item - the element the note is written into or behind
 * @param midi - the pitch as a MIDI number
 * @returns the pitch with the accidental it needs there
 */
export function pitchFor(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
  midi: number,
): NotePitch {
  const accidentals: Accidentals = new Map();
  // Behind a bar line all accidentals start anew.
  if (item.kind === "note") {
    for (const reading of readMeasure(abc, items, item)) {
      if (reading.item.start <= item.start) {
        note(accidentals, reading.token);
      }
    }
  }
  // A sign that holds already is better than another name for the pitch.
  const known = [...accidentals]
    .map(([step, alter]) => ({ step, alter }))
    .find((sound) => midiOf(sound) === midi);
  return writtenPitch(known ?? spelled(midi, item), item, accidentals);
}

/**
 * Reads a voice measure by measure, with how its notes sound.
 *
 * @param abc - the ABC text of one tune
 * @param voice - the elements of one voice in reading order
 * @returns the notes and rests between the bar lines, no empty measures
 */
export function measuresOf(
  abc: string,
  voice: readonly ScoreItem[],
): Reading[][] {
  return voice
    .filter(
      ({ kind }, index) => kind === "note" && voice[index - 1]?.kind !== "note",
    )
    .map((first) => readMeasure(abc, voice, first));
}

/**
 * Writes a pitch with an accidental, if it needs one.
 *
 * @param sound - the pitch
 * @param item - the element it is written into
 * @param accidentals - those of the measure so far, the new one is added
 * @returns the pitch as it is written there
 */
export function writtenPitch(
  { step, alter }: Sound,
  item: ScoreItem,
  accidentals: Accidentals,
): NotePitch {
  const usual = accidentals.get(step) ?? item.key[letterOf(step)] ?? 0;
  const accidental = usual === alter ? "" : SIGNS[alter + NATURAL];
  if (accidental) {
    accidentals.set(step, alter);
  }
  return { step, accidental };
}

/**
 * How high a pitch sounds.
 *
 * @param sound - the pitch as a place on the staff
 * @returns its MIDI number
 */
export function midiOf({ step, alter }: Sound): number {
  const octave = Math.floor(step / LETTERS.length);
  return (
    MIDDLE_C + octave * OCTAVE + HALF_STEPS.indexOf(letterOf(step)) + alter
  );
}

/** Reads the measure of an element, with how its notes sound. */
function readMeasure(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
): Reading[] {
  const measure = measureOf(items, item);
  const accidentals: Accidentals = new Map();
  const before = tiedInto(abc, items, measure[0]);
  return measure.map((own, index) => {
    const token = parseNote(abc.slice(own.start, own.end));
    const graces = (token ? gracesOf(token) : []).map((pitch) => {
      const alter = alterOf(pitch, own, accidentals);
      if (pitch.accidental) {
        accidentals.set(pitch.step, alter);
      }
      return { step: pitch.step, alter, tied: false };
    });
    const heard = (token?.pitches ?? []).map((pitch) => {
      const tied =
        index === 0 && pitch.accidental === ""
          ? before.find(({ step }) => step === pitch.step)
          : undefined;
      return {
        step: pitch.step,
        alter: tied?.alter ?? alterOf(pitch, own, accidentals),
        tied: tied !== undefined,
      };
    });
    note(accidentals, token);
    return { item: own, token, heard, graces };
  });
}

/** The pitches a tie over the bar line leads on from. */
function tiedInto(
  abc: string,
  items: readonly ScoreItem[],
  first: ScoreItem,
): Sound[] {
  const voice = items.filter(({ voice }) => voice === first.voice);
  const before = voice[voice.indexOf(first) - 2];
  const token = before?.kind === "note" ? parseNote(textOf(abc, before)) : null;
  const accidentals: Accidentals = new Map();
  for (const item of before ? measureOf(items, before) : []) {
    if (item !== before) {
      note(accidentals, parseNote(textOf(abc, item)));
    }
  }
  return before && token?.suffix.startsWith(TIE)
    ? token.pitches.map((pitch) => ({
        step: pitch.step,
        alter: alterOf(pitch, before, accidentals),
      }))
    : [];
}

/** The notes and rests between two bar lines around an element. */
function measureOf(items: readonly ScoreItem[], item: ScoreItem): ScoreItem[] {
  const voice = items.filter((other) => other.voice === item.voice);
  const at = voice.indexOf(item);
  const start = voice.findLastIndex(
    ({ kind }, index) => index < at && kind === "bar",
  );
  const end = voice.findIndex(
    ({ kind }, index) => index >= at && kind === "bar",
  );
  return voice.slice(start + 1, end < 0 ? undefined : end);
}

/** How far a written pitch is raised. */
function alterOf(
  { accidental, step }: NotePitch,
  item: ScoreItem,
  accidentals: Accidentals,
): number {
  return accidental
    ? SIGNS.indexOf(accidental) - NATURAL
    : (accidentals.get(step) ?? item.key[letterOf(step)] ?? 0);
}

/** Notes the accidentals an element is written with. */
function note(accidentals: Accidentals, token: NoteToken | null): void {
  const pitches = token ? [...gracesOf(token), ...token.pitches] : [];
  for (const { accidental, step } of pitches) {
    if (accidental) {
      accidentals.set(step, SIGNS.indexOf(accidental) - NATURAL);
    }
  }
}

/** A pitch that stays: as it was written, unless it would sound otherwise. */
function kept(
  pitch: NotePitch,
  heard: Heard,
  item: ScoreItem,
  written: Accidentals,
): NotePitch {
  const { accidental, step } = pitch;
  if (accidental) {
    written.set(step, heard.alter);
  }
  return accidental || (heard.tied && !written.has(step))
    ? pitch
    : writtenPitch(heard, item, written);
}

/** The name of a pitch that suits the key best. */
function spelled(midi: number, item: ScoreItem): Sound {
  const inKey = (letter: string): number => item.key[letter] ?? 0;
  const flats = Object.values(item.key).some((alter) => alter < 0);
  const wanted = [
    ...[...LETTERS].map((letter) => ({ letter, alter: inKey(letter) })),
    ...[...LETTERS].map((letter) => ({ letter, alter: 0 })),
    ...[...LETTERS].map((letter) => ({ letter, alter: flats ? -1 : 1 })),
  ];
  const found =
    wanted.find(({ letter, alter }) => {
      const above = midi - alter - HALF_STEPS.indexOf(letter);
      return (above - MIDDLE_C) % OCTAVE === 0;
    }) ?? wanted[0];
  const index = LETTERS.indexOf(found.letter);
  const octave =
    (midi - found.alter - HALF_STEPS.indexOf(found.letter) - MIDDLE_C) / OCTAVE;
  return { step: octave * LETTERS.length + index, alter: found.alter };
}

function letterOf(step: number): string {
  return LETTERS.at(step % LETTERS.length) ?? "C";
}

function textOf(abc: string, { start, end }: ScoreItem): string {
  return abc.slice(start, end);
}
