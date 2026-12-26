/**
 * Reading an ABC tune as a score, voice by voice.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { parseAbcHeader } from "../abc-header";
import { applyVoiceChoices, resolveVoices } from "../abc-voices";
import { readField } from "../editor/abc-fields";
import { jumpSignOf, PLACE_SIGNS } from "../jump-signs";
import type {
  DrumMap,
  Score,
  ScoreEvent,
  ScoreMeasure,
  ScorePitch,
  ScoreSyllable,
} from "./score";
import { fraction } from "./score";

/** The signs abcjs makes of the letters of a chord symbol, and back. */
const CHORD_SIGNS: readonly [RegExp, string][] = [
  [/♭/g, "b"],
  [/♯/g, "#"],
  [/°/g, "dim"],
  [/ø7?/g, "m7b5"],
  [/∆7?/g, "maj7"],
];

/** A score made of ABC: every voice knows its id in the tune. */
export type AbcScore = Omit<Score, "voices"> & {
  voices: (Score["voices"][number] & { id: string })[];
};

/** A pitch as abcjs reads it: steps on the staff above middle C. */
type ParsedPitch = {
  pitch: number;
  accidental?: string;
  startTie?: object;
  startSlur?: unknown[];
  endSlur?: unknown[];
};

/** A key as abcjs reads it, also the one at the start of a line. */
type ParsedKey = {
  accidentals?: { acc: string; note: string }[];
  root?: string;
  acc?: string;
  mode?: string;
};

/** A meter as abcjs reads it. */
type ParsedMeter = {
  type?: string;
  value?: { num: string; den?: string }[];
};

/** Any element of a voice as abcjs reads it. */
type ParsedElement = ParsedKey &
  Omit<ParsedMeter, "type"> & {
    el_type: string;
    type?: string;
    duration?: number | number[];
    bpm?: number;
    pitches?: ParsedPitch[];
    rest?: { type: string; text?: number };
    startSlur?: unknown[];
    endSlur?: unknown[];
    gracenotes?: ParsedPitch[];
    decoration?: string[];
    chord?: { name: string; position: string }[];
    lyric?: { syllable: string; divider: string }[];
    startTriplet?: number;
    tripletMultiplier?: number;
    endTriplet?: boolean;
    startBeam?: boolean;
    endBeam?: boolean;
    startEnding?: string;
  };

type ParsedStaff = {
  key?: ParsedKey;
  meter?: ParsedMeter;
  clef?: { type: string };
  voices?: ParsedElement[][];
};

/** What holds while a voice is read. */
type Reading = {
  measures: ScoreMeasure[];
  /** The measure being filled; it counts once it is closed. */
  measure: ScoreMeasure;
  key: string;
  meter: string;
  clef: string;
  /** The key signature: how far each letter is raised. */
  signature: Map<string, number>;
  /** The accidentals of the measure so far, by pitch. */
  accidentals: Map<number, number>;
  tuplet: ScoreEvent["tuplet"];
  beaming: boolean;
  /** What stands in front of the next note: a new tempo. */
  marks: string[];
  /** Whether it is a voice of the drums. */
  drums: boolean;
};

const LETTERS = "CDEFGAB";

/** The octave middle C starts. */
const MIDDLE_OCTAVE = 4;

/** Quarter notes in a whole note. */
const QUARTERS = 4;

/** Lengths are read as parts of this many - it holds triplets and 128ths. */
const FINEST = 13440;

/** How far the accidentals of abcjs raise a note. */
const ALTERS: Readonly<Record<string, number>> = {
  dblflat: -2,
  flat: -1,
  natural: 0,
  sharp: 1,
  dblsharp: 2,
};

/** The bar lines of abcjs that are not a plain one. */
const CLOSINGS: Readonly<Record<string, string>> = {
  bar_thin_thin: "||",
  bar_thin_thick: "|]",
  bar_thick_thin: "|]",
  bar_right_repeat: ":|",
  bar_dbl_repeat: ":|",
};

/** The bar lines of abcjs a repeat starts at. */
const REPEAT_STARTS = ["bar_left_repeat", "bar_dbl_repeat"];

/** The decorations ABC writes with a sign of their own. */
const SHORT_MARKS: Readonly<Record<string, string>> = { staccato: "." };

/** How ABC says where a text stands. */
const TEXT_PLACES: Readonly<Record<string, string>> = {
  below: "_",
  left: "<",
  right: ">",
};

/** Rests that only fill time. */
const HIDDEN_RESTS = ["invisible", "invisible-multimeasure", "spacer"];

/** The signs of a meter without numbers. */
const METER_SIGNS: Readonly<Record<string, string>> = {
  common_time: "C",
  cut_time: "C|",
};

/**
 * Reads a tune as a score.
 *
 * @remarks
 * What a score has no place for is left out: comments, directives and the
 * words below the tune. Keys and clefs that change inside a measure are
 * noted at the start of the next one; the pitches are right all the same.
 *
 * @param abc - the ABC text of one tune
 * @returns the score with all voices that have measures
 */
export function readAbc(abc: string): AbcScore {
  const header = parseAbcHeader(abc);
  const states = resolveVoices(header.voices, {});
  const voices = header.voices.flatMap((voice) => {
    const alone = applyVoiceChoices(
      abc,
      states.map((state) => ({ ...state, hidden: state.id !== voice.id })),
    );
    const [tune] = abcjs.parseOnly(alone);
    const read = tune ? readVoice(tune, voice.percussion) : null;
    return read && read.measures.length > 0
      ? [
          {
            id: voice.id,
            name: voice.name,
            shortName: "",
            clef: voice.percussion ? "perc" : read.clef,
            staves: 1,
            measures: read.measures,
          },
        ]
      : [];
  });
  const [tune] = abcjs.parseOnly(abc);
  const tempo = tune?.metaText.tempo;
  return {
    title: header.title,
    composer: header.composer,
    meter: readField(abc, "M"),
    key: readField(abc, "K").split(/\s/)[0] || "C",
    tempo: tempo?.bpm ? quarters(tempo.duration, tempo.bpm) : 0,
    drums: drumsOf(tune),
    voices,
  };
}

/** What the drums of a tune sound like. */
function drumsOf(tune: abcjs.TuneObject | undefined): DrumMap {
  const { percmap = {} } = (tune?.formatting ?? {}) as {
    percmap?: Record<string, { sound: number; noteHead?: string }>;
  };
  return Object.fromEntries(
    Object.entries(percmap).map(([name, { sound, noteHead = "" }]) => [
      name,
      { sound, head: noteHead },
    ]),
  );
}

/** Reads the only voice of a tune, with the clef it starts in. */
function readVoice(
  tune: abcjs.TuneObject,
  drums: boolean,
): {
  measures: ScoreMeasure[];
  clef: string;
} {
  const layers: ScoreMeasure[][] = [];
  let clef = "treble";
  const staves = tune.lines.flatMap((line, index) =>
    (line.staff ?? [])
      .slice(0, 1)
      .map((staff) => ({ staff: staff as unknown as ParsedStaff, index })),
  );
  const count = Math.max(
    0,
    ...staves.map(({ staff }) => staff.voices?.length ?? 0),
  );
  for (let layer = 0; layer < count; layer++) {
    const reading = newReading(drums);
    staves.forEach(({ staff }, line) => {
      if (line === 0) {
        clef = clefName(staff.clef?.type);
        reading.clef = clef;
        reading.key = keyName(staff.key ?? {});
        reading.meter = meterName(staff.meter ?? {});
        setSignature(reading, staff.key ?? {});
      } else {
        reading.measure.newLine = reading.measure.layers[0].length === 0;
        changeKey(reading, staff.key);
        changeMeter(reading, staff.meter);
        changeClef(reading, staff.clef?.type);
      }
      for (const element of staff.voices?.[layer] ?? []) {
        readElement(reading, element);
      }
    });
    if (reading.measure.layers[0].length > 0) {
      closeMeasure(reading, "|");
    }
    layers.push(reading.measures);
  }
  const [first = [], ...others] = layers;
  return {
    clef,
    measures: first.map((measure, index) => ({
      ...measure,
      layers: [
        measure.layers[0],
        ...others.flatMap((other) => {
          const events = other[index]?.layers[0] ?? [];
          // abcjs fills measures without a second layer with hidden rests.
          return events.some((event) => !event.hidden) ? [events] : [];
        }),
      ],
    })),
  };
}

function newReading(drums: boolean): Reading {
  return {
    measures: [],
    measure: emptyMeasure(0),
    key: "",
    meter: "",
    clef: "",
    signature: new Map(),
    accidentals: new Map(),
    tuplet: null,
    beaming: false,
    marks: [],
    drums,
  };
}

function emptyMeasure(fifths: number): ScoreMeasure {
  return {
    fifths,
    fields: [],
    repeatStart: false,
    ending: "",
    closing: "|",
    newLine: false,
    layers: [[]],
  };
}

/** Takes one element of a voice over. */
function readElement(reading: Reading, element: ParsedElement): void {
  switch (element.el_type) {
    case "note":
      reading.measure.layers[0].push(...eventsOf(reading, element));
      break;
    case "bar":
      readBar(reading, element);
      break;
    case "key":
      changeKey(reading, element);
      break;
    case "meter":
      changeMeter(reading, element);
      break;
    case "clef":
      changeClef(reading, element.type);
      break;
    case "tempo":
      if (element.bpm) {
        const field = `[Q:1/4=${quarters(element.duration, element.bpm)}]`;
        const started = reading.measure.layers[0].length > 0;
        (started ? reading.marks : reading.measure.fields).push(field);
      }
      break;
    default:
      break;
  }
}

/** A bar line closes the measure and says how the next one starts. */
function readBar(reading: Reading, bar: ParsedElement): void {
  const type = bar.type ?? "";
  if (reading.measure.layers[0].length > 0) {
    closeMeasure(reading, CLOSINGS[type] ?? "|");
  } else if (CLOSINGS[type] && reading.measures.length > 0) {
    // As in `|1 c4 :| |: d4`, where two bar lines follow each other.
    reading.measures[reading.measures.length - 1].closing = CLOSINGS[type];
  }
  for (const text of [
    ...(bar.decoration ?? []),
    ...(bar.chord ?? []).map(({ name }) => name),
  ]) {
    const sign = jumpSignOf(text);
    const measure = reading.measures.at(-1);
    if (sign && PLACE_SIGNS.includes(sign)) {
      reading.marks.push(`!${sign}!`);
    } else if (sign && measure) {
      measure.signs = [...(measure.signs ?? []), sign];
    }
  }
  reading.accidentals.clear();
  reading.measure.repeatStart ||= REPEAT_STARTS.includes(type);
  reading.measure.ending = bar.startEnding ?? reading.measure.ending;
}

function closeMeasure(reading: Reading, closing: string): void {
  reading.measure.closing = closing;
  reading.measures.push(reading.measure);
  reading.measure = emptyMeasure(fifthsOf(reading.signature));
}

/** Writes a chord symbol with the letters ABC and MusicXML know. */
function plainChord(symbol: string): string {
  return CHORD_SIGNS.reduce(
    (text, [sign, letters]) => text.replace(sign, letters),
    symbol,
  );
}

/** Reads a note, a chord or a rest - several measures of rest as such. */
function eventsOf(reading: Reading, element: ParsedElement): ScoreEvent[] {
  if (element.startTriplet) {
    reading.tuplet = {
      actual: element.startTriplet,
      normal: Math.round(
        element.startTriplet * (element.tripletMultiplier ?? 1),
      ),
    };
  }
  reading.beaming ||= element.startBeam === true;
  const parsed = element.pitches ?? [];
  const texts = element.chord ?? [];
  const event: ScoreEvent = {
    rest: element.rest !== undefined,
    hidden: HIDDEN_RESTS.includes(element.rest?.type ?? ""),
    // Grace notes come first: their accidentals hold for the note too.
    graces: (element.gracenotes ?? []).map((pitch) => pitchOf(reading, pitch)),
    pitches: parsed.map((pitch) => pitchOf(reading, pitch)),
    length: fraction(Number(element.duration ?? 0) * FINEST, FINEST),
    tuplet: reading.tuplet,
    tupletEnd: element.endTriplet === true,
    slurStarts: slurs(element.startSlur, parsed, "startSlur"),
    slurStops: slurs(element.endSlur, parsed, "endSlur"),
    marks: [
      ...reading.marks,
      ...texts
        .filter((text) => text.position !== "default")
        .map((text) => `"${TEXT_PLACES[text.position] ?? "^"}${text.name}"`),
      ...[...new Set(element.decoration)].map(
        (mark) => SHORT_MARKS[mark] ?? `!${mark}!`,
      ),
    ],
    chordSymbol: plainChord(
      texts.find((text) => text.position === "default")?.name ?? "",
    ),
    lyrics: lyricsOf(element),
    beamed: reading.beaming && element.endBeam !== true,
  };
  reading.marks = [];
  if (element.endTriplet) {
    reading.tuplet = null;
  }
  if (element.endBeam) {
    reading.beaming = false;
  }
  return [event];
}

/** A pitch with the accidental that holds for it. */
function pitchOf(reading: Reading, parsed: ParsedPitch): ScorePitch {
  const { pitch } = parsed;
  const step = LETTERS.at(pitch % LETTERS.length) ?? "C";
  const own = ALTERS[parsed.accidental ?? ""] ?? 0;
  if (parsed.accidental) {
    reading.accidentals.set(pitch, own);
  }
  return {
    step,
    // For drums an accidental is a part of the name: it never holds on.
    alter: reading.drums
      ? own
      : (reading.accidentals.get(pitch) ?? reading.signature.get(step) ?? 0),
    octave: MIDDLE_OCTAVE + Math.floor(pitch / LETTERS.length),
    marked: parsed.accidental !== undefined,
    tied: parsed.startTie !== undefined,
  };
}

function slurs(
  own: unknown[] | undefined,
  pitches: readonly ParsedPitch[],
  side: "startSlur" | "endSlur",
): number {
  return pitches.reduce(
    (sum, pitch) => sum + (pitch[side]?.length ?? 0),
    own?.length ?? 0,
  );
}

function lyricsOf(element: ParsedElement): Record<string, ScoreSyllable> {
  return Object.fromEntries(
    (element.lyric ?? []).flatMap(({ syllable, divider }, index) =>
      syllable
        ? [[String(index + 1), { text: syllable, joined: divider === "-" }]]
        : [],
    ),
  );
}

function changeKey(reading: Reading, key: ParsedKey | undefined): void {
  const name = keyName(key ?? {});
  if (key && name !== reading.key) {
    reading.key = name;
    setSignature(reading, key);
    reading.measure.fields.push(`[K:${name}]`);
    if (reading.measure.layers[0].length === 0) {
      reading.measure.fifths = fifthsOf(reading.signature);
    }
  }
}

function changeMeter(reading: Reading, meter: ParsedMeter | undefined): void {
  const name = meterName(meter ?? {});
  if (name && name !== reading.meter) {
    reading.meter = name;
    reading.measure.fields.push(`[M:${name}]`);
  }
}

function changeClef(reading: Reading, type: string | undefined): void {
  const name = clefName(type);
  if (type && name !== reading.clef) {
    reading.clef = name;
    reading.measure.fields.push(`[K:clef=${name}]`);
  }
}

function setSignature(reading: Reading, key: ParsedKey): void {
  reading.signature = new Map(
    (key.accidentals ?? []).map(({ note, acc }) => [
      note.toUpperCase(),
      ALTERS[acc] ?? 0,
    ]),
  );
  reading.accidentals.clear();
  if (reading.measures.length === 0 && reading.measure.layers[0].length === 0) {
    reading.measure.fifths = fifthsOf(reading.signature);
  }
}

/** The sharps (positive) or flats of a signature. */
function fifthsOf(signature: ReadonlyMap<string, number>): number {
  return [...signature.values()].reduce((sum, alter) => sum + alter, 0);
}

function keyName(key: ParsedKey): string {
  return `${key.root ?? ""}${key.acc ?? ""}${key.mode ?? ""}`;
}

function meterName(meter: ParsedMeter): string {
  return (
    METER_SIGNS[meter.type ?? ""] ??
    (meter.value ?? [])
      .map(({ num, den }) => (den ? `${num}/${den}` : num))
      .join("+")
  );
}

function clefName(type: string | undefined): string {
  return type || "treble";
}

/** A tempo in quarter notes a minute. */
function quarters(
  beat: number | readonly number[] | undefined,
  bpm: number,
): number {
  const lengths = typeof beat === "number" ? [beat] : (beat ?? []);
  const length = lengths.reduce((sum, part) => sum + part, 0) || 1 / QUARTERS;
  return Math.round(bpm * length * QUARTERS);
}
