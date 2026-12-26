/**
 * Setting the bar lines of a tune anew, for another meter or pickup.
 *
 * @module
 */
import type { AbcScore } from "../musicxml/read-abc";
import { readAbc } from "../musicxml/read-abc";
import {
  difference,
  size,
  sum,
  writtenLengths,
} from "../musicxml/note-lengths";
import type { Fraction, ScoreEvent, ScoreMeasure } from "../musicxml/score";
import { fraction } from "../musicxml/score";
import { keyAlter, writeAbc } from "../musicxml/write-abc";
import { meterLength, writeField } from "./abc-fields";

/** The music between two bar lines that have to stay. */
type Section = {
  /** The first measure, for its key, its ending and its repeat. */
  first: ScoreMeasure;
  /** The bar line at its end. */
  closing: string;
  /** The voices that sound at the same time, each filling the section. */
  layers: ScoreEvent[][];
  /** Changes of tempo, by the time in the section they come at. */
  tempos: { at: Fraction; field: string }[];
  length: Fraction;
};

const NOTHING: Fraction = { num: 0, den: 1 };

const QUARTER = 0.25;

/** The field that names the unit note length - the one of `writeAbc`. */
const UNIT = "1/8";

/** Changes of the meter go, those of the tempo stay where they are. */
const METER_CHANGE = /^\[M:/;
const TEMPO_CHANGE = /^\[Q:/;

/** Ends the header of a tune. */
const KEY_LINE = /^K:/;
/** The field that starts a voice, with its id. */
const VOICE_LINE = /^V:\s*(\S+)/;
/** Directives, also those between the notes. */
const DIRECTIVE = /^%%/;
/** Words below the tune. */
const WORDS = /^W:/;

/** Meters with this many beats or more count them in groups of three. */
const COMPOUND = { beats: 3, unit: 8 };

/**
 * Sets the bar lines of a tune anew.
 *
 * @remarks
 * Repeats, endings, double bars and changes of the key stay where they are;
 * between them the measures are counted anew. Notes over a new bar line are
 * split and tied, notes that only an old one split are joined again. A
 * tuplet is never split: the measure after it is shorter for that.
 *
 * @param abc - the ABC text of one tune
 * @param meter - the new meter, e.g. "3/4"
 * @param pickup - the length of the pickup as a part of a whole note, 0 for
 *   none
 * @returns the ABC text with the new meter - the same if it has no notes
 */
export function withNewBars(
  abc: string,
  meter: string,
  pickup: Fraction,
): string {
  const score = readAbc(abc);
  const { numerator, denominator } = meterLength(`M:${meter}\nK:C`);
  const measure = fraction(numerator, denominator);
  const beat =
    denominator >= COMPOUND.unit && numerator % COMPOUND.beats === 0
      ? fraction(COMPOUND.beats, denominator)
      : fraction(1, denominator);
  const voices = score.voices.map((voice) => ({
    ...voice,
    measures: rebarred(voice.measures, measure, pickup, beat),
  }));
  const header = writeField(writeField(abc, "M", meter), "L", UNIT);
  return voices.length > 0 ? inFrameOf(header, { ...score, voices }) : abc;
}

/**
 * The pickup a tune starts with.
 *
 * @param abc - the ABC text of one tune
 * @returns its length as a part of a whole note, 0 without one
 */
export function pickupOf(abc: string): Fraction {
  const { numerator, denominator } = meterLength(abc);
  const [first] = readAbc(abc).voices[0]?.measures ?? [];
  const length = first ? layerLength(first.layers[0]) : NOTHING;
  return size(length) < numerator / denominator ? length : NOTHING;
}

/** Puts new measures below the header of the tune, voice by voice. */
function inFrameOf(abc: string, score: AbcScore): string {
  const lines = abc.split("\n");
  const start = lines.findIndex((line) => KEY_LINE.test(line)) + 1;
  const { frames, words } = framesOf(lines.slice(start), score.voices[0].id);
  const written = writeAbc(score).trimEnd().split("\n");
  const body = written
    .slice(written.findIndex((line) => KEY_LINE.test(line)) + 1)
    .flatMap((line) => {
      const number = VOICE_LINE.exec(line)?.[1];
      const voice = number ? score.voices[Number(number) - 1] : undefined;
      return voice ? (frames.get(voice.id) ?? [`V:${voice.id}`]) : [line];
    });
  const alone =
    score.voices.length === 1 ? (frames.get(score.voices[0].id) ?? []) : [];
  const text = [...lines.slice(0, start), ...alone, ...body, ...words];
  return `${text.join("\n")}\n`;
}

/** The lines that introduce each voice, and the words below the tune. */
function framesOf(
  body: readonly string[],
  firstVoice: string,
): { frames: Map<string, string[]>; words: string[] } {
  const frames = new Map<string, string[]>();
  let current = firstVoice;
  for (const line of body) {
    const voice = VOICE_LINE.exec(line)?.[1];
    current = voice ?? current;
    const frame = frames.get(current) ?? [];
    if ((voice && frame.length === 0) || DIRECTIVE.test(line)) {
      frames.set(current, [...frame, line]);
    }
  }
  return { frames, words: body.filter((line) => WORDS.test(line)) };
}

/** Counts the measures of a voice anew. */
function rebarred(
  measures: readonly ScoreMeasure[],
  length: Fraction,
  pickup: Fraction,
  beat: Fraction,
): ScoreMeasure[] {
  const sung = measures.some(({ layers }) =>
    layers.flat().some((event) => Object.keys(event.lyrics).length > 0),
  );
  /** How much of a measure is gone where the next section starts. */
  let gone = pickup.num > 0 ? difference(length, pickup) : NOTHING;
  let beforeEnding = gone;
  return sectionsOf(measures).flatMap((section) => {
    if (section.first.ending) {
      // Every ending goes on from where the first one does.
      beforeEnding = section.first.ending.startsWith("1") ? gone : beforeEnding;
      gone = beforeEnding;
    }
    const ends = barTimes(section, length, gone);
    const starts = [NOTHING, ...ends.slice(0, -1)];
    const layers = section.layers.map((events) =>
      split(events, ends).map((dealt, index, all) =>
        reminded(dealt, all[index - 1]?.at(-1), section.first.fifths),
      ),
    );
    const next = starts.map((start, index) => ({
      ...section.first,
      fields: [
        ...(index === 0 ? section.first.fields : []).filter(
          (field) => !METER_CHANGE.test(field) && !TEMPO_CHANGE.test(field),
        ),
        ...section.tempos
          .filter(
            ({ at }) =>
              size(at) <= size(start) &&
              (index === 0 || size(at) > size(starts[index - 1])),
          )
          .map(({ field }) => field),
      ],
      repeatStart: index === 0 && section.first.repeatStart,
      ending: index === 0 ? section.first.ending : "",
      closing: index === ends.length - 1 ? section.closing : "|",
      newLine: false,
      layers: layers
        .map((layer) => layer[index])
        .filter(
          (events, layer) =>
            layer === 0 || events.some((event) => !event.hidden),
        )
        .map((events) =>
          sung
            ? withoutOpenBeam(events)
            : beamed(events, index === 0 ? gone : NOTHING, beat),
        ),
    }));
    const last = difference(section.length, starts[starts.length - 1]);
    gone = remainder(starts.length === 1 ? sum(gone, last) : last, length);
    return next;
  });
}

/** Cuts a voice into sections at the bar lines that have to stay. */
function sectionsOf(measures: readonly ScoreMeasure[]): Section[] {
  const sections: Section[] = [];
  measures.forEach((measure, index) => {
    const previous = measures[index - 1];
    const starts =
      !previous ||
      previous.closing !== "|" ||
      measure.repeatStart ||
      measure.ending !== "" ||
      measure.fields.some(
        (field) => !METER_CHANGE.test(field) && !TEMPO_CHANGE.test(field),
      );
    if (starts) {
      sections.push({
        first: measure,
        closing: "|",
        layers: [],
        tempos: [],
        length: NOTHING,
      });
    }
    const section = sections[sections.length - 1];
    const length = layerLength(measure.layers[0]);
    const count = Math.max(section.layers.length, measure.layers.length);
    section.tempos.push(
      ...measure.fields
        .filter((field) => TEMPO_CHANGE.test(field))
        .map((field) => ({ at: section.length, field })),
    );
    section.layers = Array.from({ length: count }, (_layer, layer) => [
      ...(section.layers[layer] ?? silence(section.length)),
      ...(measure.layers[layer] ?? silence(length)),
    ]).map(joined);
    section.length = sum(section.length, length);
    section.closing = measure.closing;
  });
  return sections;
}

/** The times in a section at which its measures end. */
function barTimes(
  section: Section,
  length: Fraction,
  gone: Fraction,
): Fraction[] {
  const ends: Fraction[] = [];
  let end = difference(length, gone);
  while (size(end) < size(section.length)) {
    const free = afterTuplet(section.layers, end);
    if (size(free) < size(section.length)) {
      ends.push(free);
    }
    // A tuplet across the bar line takes its time from the next measure.
    while (size(end) <= size(free)) {
      end = sum(end, length);
    }
  }
  return [...ends, section.length];
}

/** A time - or the end of the tuplet that sounds then. */
function afterTuplet(
  layers: readonly ScoreEvent[][],
  time: Fraction,
): Fraction {
  return layers
    .flatMap(tupletsOf)
    .reduce(
      (free, { start, end }) =>
        size(start) < size(free) && size(free) < size(end) ? end : free,
      time,
    );
}

/** When the tuplets of a layer start and end. */
function tupletsOf(
  events: readonly ScoreEvent[],
): { start: Fraction; end: Fraction }[] {
  const tuplets: { start: Fraction; end: Fraction }[] = [];
  let at = NOTHING;
  let inside = false;
  for (const event of events) {
    const end = sum(at, playedLength(event));
    if (event.tuplet && !inside) {
      tuplets.push({ start: at, end });
    } else if (event.tuplet) {
      tuplets[tuplets.length - 1].end = end;
    }
    inside = event.tuplet !== null && !event.tupletEnd;
    at = end;
  }
  return tuplets;
}

/** Deals the events of a layer out to measures, splitting where needed. */
function split(
  events: readonly ScoreEvent[],
  ends: readonly Fraction[],
): ScoreEvent[][] {
  const measures: ScoreEvent[][] = ends.map(() => []);
  let index = 0;
  let at = NOTHING;
  for (const event of events) {
    let left = playedLength(event);
    let first = true;
    if (left.num === 0) {
      measures[index].push(event);
    }
    while (left.num > 0) {
      const room = difference(ends[index], at);
      const last = index === ends.length - 1 || size(left) <= size(room);
      const part = last || event.tuplet ? left : room;
      left = difference(left, part);
      at = sum(at, part);
      measures[index].push(
        ...(first && left.num === 0
          ? [event]
          : pieces(event, part, first, left.num === 0)),
      );
      first = false;
      while (index < ends.length - 1 && size(at) >= size(ends[index])) {
        index++;
      }
    }
  }
  return measures;
}

/**
 * Repeats an accidental that a tie brought into the measure.
 *
 * @remarks
 * It holds for the whole measure, but abcjs forgets it after the tied note.
 */
function reminded(
  events: readonly ScoreEvent[],
  before: ScoreEvent | undefined,
  fifths: number,
): ScoreEvent[] {
  let open = (before?.pitches ?? []).filter(
    ({ tied, step, alter }) => tied && alter !== keyAlter(step, fifths),
  );
  return events.map((event, index) => {
    const again = event.pitches.map(
      (pitch) =>
        index > 0 &&
        open.some(
          ({ step, octave }) => step === pitch.step && octave === pitch.octave,
        ),
    );
    if (index > 0) {
      open = open.filter(
        ({ step, octave }) =>
          !event.pitches.some(
            (pitch) => pitch.step === step && pitch.octave === octave,
          ),
      );
    }
    return {
      ...event,
      pitches: event.pitches.map((pitch, at) => ({
        ...pitch,
        marked: pitch.marked || again[at],
      })),
    };
  });
}

/** A part of an event as notes tied to each other. */
function pieces(
  event: ScoreEvent,
  length: Fraction,
  first: boolean,
  last: boolean,
): ScoreEvent[] {
  const parts = writtenLengths(length);
  return parts.map((part, index) => {
    const opens = first && index === 0;
    const closes = last && index === parts.length - 1;
    return {
      ...event,
      length: part.length,
      pitches: event.pitches.map((pitch) => ({
        ...pitch,
        marked: opens && pitch.marked,
        tied: closes ? pitch.tied : true,
      })),
      graces: opens ? event.graces : [],
      slurStarts: opens ? event.slurStarts : 0,
      slurStops: closes ? event.slurStops : 0,
      marks: opens ? event.marks : [],
      chordSymbol: opens ? event.chordSymbol : "",
      lyrics: opens ? event.lyrics : {},
      beamed: closes && event.beamed,
    };
  });
}

/** Joins tied notes that together are a single note. */
function joined(events: readonly ScoreEvent[]): ScoreEvent[] {
  const result: ScoreEvent[] = [];
  for (const event of events) {
    const before = result.at(-1);
    const length = before ? sum(before.length, event.length) : NOTHING;
    if (
      before &&
      goesOn(before, event) &&
      writtenLengths(length).length === 1
    ) {
      result[result.length - 1] = {
        ...before,
        length,
        pitches: event.pitches.map((pitch, index) => ({
          ...before.pitches[index],
          tied: pitch.tied,
        })),
        slurStops: before.slurStops + event.slurStops,
        beamed: event.beamed,
      };
    } else {
      result.push(event);
    }
  }
  return result;
}

/** Whether an event is nothing but the rest of the tied one before it. */
function goesOn(before: ScoreEvent, event: ScoreEvent): boolean {
  return (
    before.pitches.length > 0 &&
    before.pitches.length === event.pitches.length &&
    before.tuplet === null &&
    event.tuplet === null &&
    event.marks.length === 0 &&
    event.graces.length === 0 &&
    event.chordSymbol === "" &&
    event.slurStarts === 0 &&
    Object.keys(event.lyrics).length === 0 &&
    before.pitches.every(
      (pitch, index) =>
        pitch.tied &&
        pitch.step === event.pitches[index].step &&
        pitch.octave === event.pitches[index].octave &&
        pitch.alter === event.pitches[index].alter,
    )
  );
}

/** Joins the short notes of every beat with a beam. */
function beamed(
  events: readonly ScoreEvent[],
  gone: Fraction,
  beat: Fraction,
): ScoreEvent[] {
  let at = gone;
  return events.map((event, index) => {
    at = sum(at, playedLength(event));
    const next = events[index + 1];
    return {
      ...event,
      beamed:
        next !== undefined &&
        isShort(event) &&
        isShort(next) &&
        remainder(at, beat).num > 0,
    };
  });
}

function isShort(event: ScoreEvent): boolean {
  return !event.rest && size(event.length) < QUARTER;
}

/** The beams as they are, but none beyond the end of the measure. */
function withoutOpenBeam(events: readonly ScoreEvent[]): ScoreEvent[] {
  return events.map((event, index) => ({
    ...event,
    beamed: event.beamed && index < events.length - 1,
  }));
}

/** Rests that only fill time. */
function silence(length: Fraction): ScoreEvent[] {
  return writtenLengths(length).map((part) => ({
    rest: true,
    hidden: true,
    pitches: [],
    length: part.length,
    tuplet: null,
    tupletEnd: false,
    graces: [],
    slurStarts: 0,
    slurStops: 0,
    marks: [],
    chordSymbol: "",
    lyrics: {},
    beamed: false,
  }));
}

function layerLength(events: readonly ScoreEvent[]): Fraction {
  return events.reduce(
    (length, event) => sum(length, playedLength(event)),
    NOTHING,
  );
}

/** How long an event sounds - in a tuplet shorter than it is written. */
function playedLength({ length, tuplet }: ScoreEvent): Fraction {
  return tuplet
    ? fraction(length.num * tuplet.normal, length.den * tuplet.actual)
    : length;
}

function remainder(length: Fraction, whole: Fraction): Fraction {
  const times = Math.floor(size(length) / size(whole) + Number.EPSILON);
  return difference(length, { num: times * whole.num, den: whole.den });
}
