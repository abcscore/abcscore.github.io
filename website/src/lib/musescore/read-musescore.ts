/**
 * Reading a score out of a MuseScore file: its staves with their measures
 * of notes, chords and rests, as they sound.
 *
 * @module
 */
import type { JumpSign } from "../jump-signs";
import { jumpSignOf, PLACE_SIGNS } from "../jump-signs";
import { difference, size, sum } from "../musicxml/note-lengths";
import { DYNAMICS, keyName, WEDGES } from "../musicxml/read-score";
import { emptyEvent, fraction, placeDrum } from "../musicxml/score";
import type {
  DrumMap,
  Fraction,
  Score,
  ScoreEvent,
  ScoreMeasure,
  ScorePitch,
  ScoreVoice,
} from "../musicxml/score";
import type { Transposition } from "../musicxml/transpose";
import { soundingKey } from "../musicxml/transpose";
import type { XmlNode } from "../musicxml/xml";
import { child, childrenOf, numberOf, textOf } from "../musicxml/xml";
import type { PlacedDrum } from "./pitches";
import {
  clefOf,
  drumsOf,
  pitchOf,
  rootName,
  transpositionOf,
  unknownDrum,
} from "./pitches";

/** How many notes sound in the time of how many. */
type Ratio = { actual: number; normal: number };

/** What is known while a staff is read from its first measure to its last. */
type StaffState = {
  transposition: Transposition;
  /** Whether it is a staff of drums, and which drums it knows. */
  percussion: boolean;
  drums: Map<number, PlacedDrum>;
  /** The drums of the whole score so far - all staves share them. */
  used: DrumMap;
  /** Whether changes of the tempo are read: one staff tells them for all. */
  leads: boolean;
  clef: string;
  /** The key right now: sharps (positive) or flats, and its ABC name. */
  fifths: number;
  key: string;
  meter: string;
  /** How long a measure is right now. */
  measure: Fraction;
  /** The key and the meter the staff starts with. */
  firstKey: string;
  firstMeter: string;
  /** The first tempo, and the one right now - 0 as long as none was given. */
  firstTempo: number;
  tempo: number;
  /** Whether nothing was played yet: the fields belong to the header. */
  untouched: boolean;
  /** What waits for the next event: fields, then dynamics and signs. */
  fields: string[];
  marks: string[];
  chordSymbol: string;
  /** The kind of hairpin that is open, empty for none. */
  wedge: string;
};

/** What is known while one layer of a measure is read. */
type LayerState = {
  events: PlacedEvent[];
  /** The place in the measure, and where the last event ended. */
  cursor: Fraction;
  reached: Fraction;
  /** The tuplets that are open, the innermost last. */
  tuplets: Ratio[];
  graces: ScorePitch[];
  /** The grace notes that stand behind the next event. */
  after: ScorePitch[];
  /** How many slurs start at a grace note. */
  graceSlurs: number;
};

/** An event with what tells whether a beam joins it to the next one. */
type PlacedEvent = {
  event: ScoreEvent;
  start: Fraction;
  /** Whether its note value has a beam at all. */
  short: boolean;
  /** What the file says about its beam, empty for the usual one. */
  beam: string;
};

/** The start of a measure. */
const START: Fraction = { num: 0, den: 1 };

/** The note values by their names. */
const VALUES: Readonly<Record<string, Fraction | undefined>> = {
  longa: { num: 4, den: 1 },
  breve: { num: 2, den: 1 },
  whole: { num: 1, den: 1 },
  half: { num: 1, den: 2 },
  quarter: { num: 1, den: 4 },
  eighth: { num: 1, den: 8 },
  "16th": { num: 1, den: 16 },
  "32nd": { num: 1, den: 32 },
  "64th": { num: 1, den: 64 },
  "128th": { num: 1, den: 128 },
};

/** The places a player jumps to or leaves at, by their names in the file. */
const MARKERS: Readonly<Record<string, JumpSign | undefined>> = {
  segno: "segno",
  varsegno: "segno",
  codab: "coda",
  varcoda: "coda",
  codetta: "coda",
  coda: "dacoda",
  fine: "fine",
};

/** Up to where it is played after a jump, by the names in the file. */
const JUMP_ENDS: Readonly<Record<string, string | undefined>> = {
  coda: "al Coda",
  fine: "al Fine",
};

/** The value of a rest that fills its measure. */
const WHOLE_MEASURE = "measure";

/** The longest value with a beam. */
const LONGEST_BEAMED = 0.125;

/** The parts of a measure whose notes stand under one beam. */
const BEAT: Fraction = { num: 1, den: 4 };
const EIGHTHS = 8;
const EIGHTHS_BEAT: Fraction = { num: 3, den: 8 };

/** What the file says of a beam that starts, goes on or is not there. */
const BEAM_STARTS = "begin";
const BEAM_GOES_ON = "mid";
const NO_BEAM = "no";

/** The kinds of grace notes in front of a note, and behind it. */
const GRACES = ["acciaccatura", "appoggiatura", "grace4", "grace16", "grace32"];
const AFTER_GRACES = ["grace8after", "grace16after", "grace32after"];

/** The meters written as a sign, by their number in the file. */
const METER_SIGNS: Readonly<Record<string, string>> = { 1: "C", 2: "C|" };

/** The clef of the drums in ABC. */
const CLEF_OF_DRUMS = "perc";

/** The bar lines, as ABC writes them. */
const BAR = "|";
const FINAL_BAR = "|]";
const REPEAT_END = ":|";
const BARS: Readonly<Record<string, string>> = {
  double: "||",
  end: FINAL_BAR,
};

/** The kinds of hairpins, by their number in the file. */
const HAIRPINS: Readonly<Record<string, string>> = {
  0: "crescendo",
  1: "diminuendo",
};

/** The signs at a note by a part of their names, as ABC writes them. */
const SIGNS: readonly [RegExp, string][] = [
  [/^artic.*Staccato/, "."],
  [/^articAccent/, "!>!"],
  [/^artic(?:Tenuto|LoureA|LoureB)/, "!tenuto!"],
  [/^ornamentTrill/, "!trill!"],
];
const FERMATA = "!fermata!";

/** The elements that repeat the measure before, in both versions. */
const MEASURE_REPEATS = ["MeasureRepeat", "RepeatMeasure"];

/** What starts a new line of the sheet behind a measure. */
const LINE_BREAKS = ["line", "page", "section"];

/** The parts of a word that go on in the next syllable. */
const JOINED_SYLLABLES = ["begin", "middle"];

const SECONDS_PER_MINUTE = 60;

/** How the changes of the tempo start. */
const TEMPO_FIELD = "[Q:";

/** A note value with one dot is half as long again, and so on. */
const HALF = 2;

/**
 * Reads the score of a MuseScore file.
 *
 * @param score - the score of the file, written by MuseScore 3 or later
 * @returns the score with all notes as they sound - key and meter are those
 *   of its first staff that is not one of the drums
 */
export function readMuseScore(score: XmlNode): Score {
  const staves = childrenOf(score, "Staff");
  const leader = staves.find((staff) => holds(staff, "Tempo"));
  const drums: DrumMap = {};
  let next = 0;
  const read = childrenOf(score, "Part").flatMap((part) =>
    childrenOf(part, "Staff").map((info, index, all) => {
      const staff = staves[next++];
      const state = startOf(part, info, index, drums, staff === leader);
      const measures = readMeasures(staff, state);
      const instrument = child(part, "Instrument");
      const voice: ScoreVoice = {
        // Only the first staff of an instrument carries its name.
        name:
          index === 0
            ? fullText(child(instrument, "longName")) ||
              textOf(part, "trackName")
            : "",
        shortName: index === 0 ? fullText(child(instrument, "shortName")) : "",
        clef: state.clef,
        staves: index === 0 ? all.length : 0,
        measures,
      };
      return { voice, state };
    }),
  );
  shareRepeats(read.map(({ voice }) => voice.measures));
  const main = (read.find(({ state }) => !state.percussion) ?? read[0])?.state;
  for (const { voice, state } of read) {
    if (!state.percussion && state.firstKey !== main.firstKey) {
      voice.measures[0]?.fields.unshift(`[K:${state.firstKey}]`);
    }
  }
  return {
    title: titleOf(staves[0], "title") || metaOf(score, "workTitle"),
    composer: titleOf(staves[0], "composer") || metaOf(score, "composer"),
    meter: main?.firstMeter ?? "",
    key: main?.firstKey ?? "C",
    tempo: Math.max(0, ...read.map(({ state }) => state.firstTempo)),
    drums,
    voices: read.map(({ voice }) => voice),
  };
}

/** Takes over what the file only says at the first staff: repeats, breaks. */
function shareRepeats([first, ...others]: readonly ScoreMeasure[][]): void {
  for (const measures of others) {
    measures.forEach((measure, index) => {
      const told = first[index];
      if (told) {
        measure.repeatStart = told.repeatStart;
        measure.newLine = told.newLine;
        measure.ending ||= told.ending;
        measure.closing =
          told.closing === REPEAT_END ? REPEAT_END : measure.closing;
      }
    });
  }
}

/** What is known of a staff before its first measure. */
function startOf(
  part: XmlNode,
  info: XmlNode,
  index: number,
  used: DrumMap,
  leads: boolean,
): StaffState {
  const instrument = child(part, "Instrument");
  const percussion =
    child(info, "StaffType")?.attributes.group === "percussion";
  const clef =
    textOf(info, "defaultConcertClef") ||
    textOf(info, "defaultClef") ||
    childrenOf(instrument, "clef")
      .find((other) => (Number(other.attributes.staff) || 1) === index + 1)
      ?.text.trim() ||
    "";
  return {
    transposition: transpositionOf(instrument),
    percussion,
    drums: drumsOf(instrument),
    used,
    leads,
    clef: percussion ? CLEF_OF_DRUMS : clefOf(clef),
    fifths: 0,
    key: "C",
    meter: "",
    measure: { num: 1, den: 1 },
    firstKey: "C",
    firstMeter: "",
    firstTempo: 0,
    tempo: 0,
    untouched: true,
    fields: [],
    marks: [],
    chordSymbol: "",
    wedge: "",
  };
}

/** Reads all measures of a staff. */
function readMeasures(
  staff: XmlNode | undefined,
  state: StaffState,
): ScoreMeasure[] {
  const measures: ScoreMeasure[] = [];
  let newLine = false;
  for (const node of childrenOf(staff, "Measure")) {
    // Rests over several measures are there a second time, one by one.
    if (!child(node, "multiMeasureRest")) {
      measures.push({ ...readMeasure(node, state, measures.at(-1)), newLine });
      newLine = childrenOf(node, "LayoutBreak").some((mark) =>
        LINE_BREAKS.includes(textOf(mark, "subtype")),
      );
    }
  }
  const last = measures.at(-1);
  if (last) {
    last.closing = last.closing === BAR ? FINAL_BAR : last.closing;
    // A hairpin up to the end of the tune has no event to end at.
    const ending = last.layers.flat().at(-1);
    ending?.marks.push(...state.marks.filter((mark) => isWedgeEnd(mark)));
  }
  return measures;
}

/** Reads one measure of a staff, which may repeat the one before. */
function readMeasure(
  node: XmlNode,
  state: StaffState,
  before: ScoreMeasure | undefined,
): ScoreMeasure {
  const measure: ScoreMeasure = {
    fifths: state.fifths,
    fields: [],
    repeatStart: child(node, "startRepeat") !== undefined,
    ending: "",
    closing: BAR,
    newLine: false,
    layers: [],
  };
  for (const voice of childrenOf(node, "voice")) {
    const layer = readLayer(voice, state, measure);
    if (layer.length > 0) {
      measure.layers.push(layer);
    }
  }
  if (before && MEASURE_REPEATS.some((name) => holds(node, name))) {
    measure.layers = structuredClone(before.layers);
  }
  const [first] = measure.layers[0] ?? [];
  for (const sign of jumpsOf(node)) {
    if (!PLACE_SIGNS.includes(sign)) {
      measure.signs = [...(measure.signs ?? []), sign];
    } else if (first) {
      first.marks = [`!${sign}!`, ...first.marks];
    }
  }
  if (child(node, "endRepeat")) {
    measure.closing = REPEAT_END;
  }
  return measure;
}

/** The signs of a measure that send the player elsewhere. */
function jumpsOf(node: XmlNode): JumpSign[] {
  const markers = childrenOf(node, "Marker").map(
    (marker) => MARKERS[textOf(marker, "label")] ?? null,
  );
  const jumps = childrenOf(node, "Jump").map((jump) => {
    const start = textOf(jump, "jumpTo") === "segno" ? "D.S." : "D.C.";
    const until = textOf(jump, "playUntil");
    const ending = JUMP_ENDS[until] ?? "";
    return jumpSignOf(`${start} ${ending}`);
  });
  return [...markers, ...jumps].filter((sign) => sign !== null);
}

/** Reads one of the layers that sound at the same time in a measure. */
function readLayer(
  voice: XmlNode,
  state: StaffState,
  measure: ScoreMeasure,
): ScoreEvent[] {
  const now: LayerState = {
    events: [],
    cursor: START,
    reached: START,
    tuplets: [],
    graces: [],
    after: [],
    graceSlurs: 0,
  };
  for (const node of voice.children) {
    switch (node.name) {
      case "Chord":
        readChord(node, state, now, measure);
        break;
      case "Rest":
        addEvent(node, { rest: true, pitches: [] }, state, now, measure);
        break;
      case "location":
        now.cursor = sum(now.cursor, fractionOf(textOf(node, "fractions")));
        break;
      case "Tuplet":
        now.tuplets.push({
          actual: numberOf(node, "actualNotes", 1),
          normal: numberOf(node, "normalNotes", 1),
        });
        break;
      case "endTuplet":
        now.tuplets.pop();
        if (now.events.length > 0) {
          now.events[now.events.length - 1].event.tupletEnd = true;
        }
        break;
      case "BarLine":
        measure.closing = BARS[textOf(node, "subtype")] ?? measure.closing;
        break;
      default:
        readSign(node, state, measure);
        break;
    }
  }
  joinBeams(now.events, state.meter);
  return now.events.map(({ event }) => event);
}

/** Reads what stands between the notes and belongs to the next of them. */
function readSign(
  node: XmlNode,
  state: StaffState,
  measure: ScoreMeasure,
): void {
  switch (node.name) {
    case "KeySig":
      readKey(node, state);
      measure.fifths = state.fifths;
      break;
    case "TimeSig":
      readMeter(node, state);
      break;
    case "Clef":
      readClef(node, state);
      break;
    case "Tempo":
      readTempo(node, state);
      break;
    case "Dynamic":
      if (DYNAMICS.includes(textOf(node, "subtype"))) {
        state.marks.push(`!${textOf(node, "subtype")}!`);
      }
      break;
    case "Fermata":
      state.marks.push(FERMATA);
      break;
    case "Harmony":
      state.chordSymbol = chordSymbolOf(node);
      break;
    case "Spanner":
      readSpanner(node, state, measure);
      break;
    default:
      break;
  }
}

function readKey(node: XmlNode, state: StaffState): void {
  const concert = textOf(node, "concertKey");
  state.fifths =
    concert === ""
      ? soundingKey(numberOf(node, "accidental", 0), state.transposition)
      : Number(concert);
  state.key = keyName(state.fifths, textOf(node, "mode"));
  if (state.untouched) {
    state.firstKey = state.key;
  } else if (!state.percussion) {
    state.fields.push(`[K:${state.key}]`);
  }
}

function readMeter(node: XmlNode, state: StaffState): void {
  const top = numberOf(node, "sigN", 1);
  const bottom = numberOf(node, "sigD", 1);
  state.meter = METER_SIGNS[textOf(node, "subtype")] ?? `${top}/${bottom}`;
  state.measure = { num: top, den: bottom };
  if (state.untouched) {
    state.firstMeter = state.meter;
  } else {
    state.fields.push(`[M:${state.meter}]`);
  }
}

function readClef(node: XmlNode, state: StaffState): void {
  const clef = clefOf(textOf(node, "concertClefType"));
  if (state.percussion) {
    // Drums keep the clef that tells ABC they are drums.
    state.clef = CLEF_OF_DRUMS;
  } else if (state.untouched) {
    state.clef = clef;
  } else {
    state.fields.push(`[K:${state.key} clef=${clef}]`);
  }
}

function readTempo(node: XmlNode, state: StaffState): void {
  const tempo = Math.round(numberOf(node, "tempo", 0) * SECONDS_PER_MINUTE);
  if (state.leads && tempo > 0 && tempo !== state.tempo) {
    if (state.firstTempo === 0) {
      state.firstTempo = tempo;
    } else {
      state.fields.push(`${TEMPO_FIELD}1/4=${tempo}]`);
    }
    state.tempo = tempo;
  }
}

/** Reads the start or the end of a hairpin or of a first or second ending. */
function readSpanner(
  node: XmlNode,
  state: StaffState,
  measure: ScoreMeasure,
): void {
  const starts = child(node, "next") !== undefined;
  const hairpin = child(node, "HairPin");
  if (node.attributes.type === "Volta" && starts) {
    measure.ending = textOf(child(node, "Volta"), "endings").replace(/\s/g, "");
  } else if (node.attributes.type === "HairPin" && starts) {
    state.wedge = HAIRPINS[textOf(hairpin, "subtype") || "0"] ?? "";
    state.marks.push(
      ...(WEDGES[state.wedge] ? [WEDGES[state.wedge].start] : []),
    );
  } else if (node.attributes.type === "HairPin" && WEDGES[state.wedge]) {
    // In front of the dynamic it leads to.
    state.marks.unshift(WEDGES[state.wedge].end);
    state.wedge = "";
  }
}

/** Reads a chord of one or more notes, or the grace notes at one. */
function readChord(
  node: XmlNode,
  state: StaffState,
  now: LayerState,
  measure: ScoreMeasure,
): void {
  const pitches = childrenOf(node, "Note").map((note) => pitchFor(note, state));
  if (GRACES.some((name) => child(node, name))) {
    now.graces.push(...pitches);
    now.graceSlurs += slursOf(node, "next");
  } else if (AFTER_GRACES.some((name) => child(node, name))) {
    now.after.push(...pitches);
  } else {
    addEvent(
      node,
      { rest: pitches.length === 0, pitches },
      state,
      now,
      measure,
    );
    // ABC has no grace notes behind a note: they go to the next one.
    now.graces = now.after;
    now.after = [];
  }
}

/** The pitch of a note - of a drum its place on the staff. */
function pitchFor(note: XmlNode, state: StaffState): ScorePitch {
  const sound = numberOf(note, "pitch", 0);
  let pitch = pitchOf(note);
  if (state.percussion) {
    const { place, drum } = state.drums.get(sound) ?? unknownDrum(sound);
    pitch = { ...(placeDrum(state.used, place, drum) ?? place) };
  }
  return pitch;
}

/** Puts a chord or a rest at the end of a layer. */
function addEvent(
  node: XmlNode,
  sound: Pick<ScoreEvent, "rest" | "pitches">,
  state: StaffState,
  now: LayerState,
  measure: ScoreMeasure,
): void {
  const gap = difference(now.cursor, now.reached);
  const ratio = now.tuplets.reduce<Ratio>(
    (all, { actual, normal }) => ({
      actual: all.actual * actual,
      normal: all.normal * normal,
    }),
    { actual: 1, normal: 1 },
  );
  const length = lengthOf(node, state.measure);
  const starts = slursOf(node, "next");
  const stops = slursOf(node, "prev");
  // A slur from a grace note to its own note is none in ABC.
  const own = Math.min(now.graceSlurs, stops);
  if (size(gap) > 0) {
    const filler = { ...emptyEvent(), hidden: true, length: gap };
    now.events.push({
      event: filler,
      start: now.reached,
      short: false,
      beam: NO_BEAM,
    });
  }
  if (now.events.length === 0 && measure.layers.length === 0) {
    measure.fields.push(...state.fields);
  } else {
    state.marks.unshift(...state.fields);
  }
  now.events.push({
    event: {
      ...emptyEvent(),
      ...sound,
      hidden: sound.rest && textOf(node, "visible") === "0",
      length,
      tuplet: now.tuplets.length > 0 ? ratio : null,
      graces: now.graces,
      slurStarts: starts + now.graceSlurs - own,
      slurStops: stops - own,
      marks: [...state.marks, ...signsOf(node)],
      chordSymbol: state.chordSymbol,
      lyrics: lyricsOf(node),
    },
    start: now.cursor,
    short:
      size(VALUES[textOf(node, "durationType")] ?? START) <= LONGEST_BEAMED,
    beam: textOf(node, "BeamMode"),
  });
  now.cursor = sum(
    now.cursor,
    fraction(length.num * ratio.normal, length.den * ratio.actual),
  );
  now.reached = now.cursor;
  now.graces = [];
  now.graceSlurs = 0;
  state.fields = [];
  state.marks = [];
  state.chordSymbol = "";
  state.untouched = false;
}

/** The written length of a chord or a rest, without what a tuplet takes. */
function lengthOf(node: XmlNode, measure: Fraction): Fraction {
  const type = textOf(node, "durationType");
  const dots = numberOf(node, "dots", 0);
  let length = VALUES[type] ?? START;
  if (type === WHOLE_MEASURE) {
    const given = fractionOf(textOf(node, "duration"));
    length = given.num > 0 ? given : measure;
  }
  // One dot makes 3/2 of it, two make 7/4.
  const parts = HALF ** dots;
  return fraction(length.num * (HALF * parts - 1), length.den * parts);
}

/** Counts the slurs that start ("next") or end ("prev") at a chord. */
function slursOf(node: XmlNode, end: "next" | "prev"): number {
  return childrenOf(node, "Spanner").filter(
    (spanner) => spanner.attributes.type === "Slur" && child(spanner, end),
  ).length;
}

/** The signs at a chord, as ABC writes them. */
function signsOf(node: XmlNode): string[] {
  const names = [
    ...childrenOf(node, "Articulation"),
    ...childrenOf(node, "Ornament"),
  ].map((sign) => textOf(sign, "subtype"));
  return SIGNS.filter(([known]) => names.some((name) => known.test(name))).map(
    ([, mark]) => mark,
  );
}

/** The syllables below a chord, by the number of their verse. */
function lyricsOf(node: XmlNode): ScoreEvent["lyrics"] {
  return Object.fromEntries(
    childrenOf(node, "Lyrics")
      .map((lyric) => ({ lyric, text: fullText(child(lyric, "text")) }))
      .filter(({ text }) => text !== "")
      .map(({ lyric, text }) => [
        String(numberOf(lyric, "no", 0) + 1),
        { text, joined: JOINED_SYLLABLES.includes(textOf(lyric, "syllabic")) },
      ]),
  );
}

/** A chord symbol as it is written, e.g. "Bbm7/F" - empty without a root. */
function chordSymbolOf(node: XmlNode): string {
  const info = child(node, "harmonyInfo") ?? node;
  const root = textOf(info, "root");
  const bass = textOf(info, "bass") || textOf(info, "base");
  return root === ""
    ? ""
    : rootName(Number(root)) +
        textOf(info, "name") +
        (bass === "" ? "" : `/${rootName(Number(bass))}`);
}

/**
 * Joins the notes that stand under one beam. The file only tells where that
 * is not the usual way.
 */
function joinBeams(events: readonly PlacedEvent[], meter: string): void {
  const [top, bottom] = meter.split("/").map(Number);
  const beat =
    bottom === EIGHTHS && top % EIGHTHS_BEAT.num === 0 ? EIGHTHS_BEAT : BEAT;
  const beatOf = (start: Fraction): number =>
    Math.floor(size(start) / size(beat));
  events.forEach((one, index) => {
    const next = events[index + 1];
    const joinable =
      next !== undefined &&
      [one, next].every(({ event, short }) => short && !event.rest) &&
      one.beam !== NO_BEAM;
    one.event.beamed =
      joinable &&
      (next.beam === BEAM_GOES_ON ||
        (next.beam !== BEAM_STARTS &&
          next.beam !== NO_BEAM &&
          beatOf(one.start) === beatOf(next.start)));
  });
}

/** Reads a fraction such as "-1/4", 0 for anything else. */
function fractionOf(text: string): Fraction {
  const [num, den] = text.split("/").map(Number);
  return num && den ? fraction(num, den) : START;
}

/** The text of a style in the frames above the first measure. */
function titleOf(staff: XmlNode | undefined, style: string): string {
  const text = childrenOf(staff, "VBox")
    .flatMap((box) => childrenOf(box, "Text"))
    .find((other) => textOf(other, "style").toLowerCase() === style);
  return fullText(child(text, "text"));
}

/** What the file says about itself under a name. */
function metaOf(score: XmlNode, name: string): string {
  return (
    childrenOf(score, "metaTag")
      .find((tag) => tag.attributes.name === name)
      ?.text.trim() ?? ""
  );
}

/** The text of an element on one line. */
function fullText(node: XmlNode | undefined): string {
  return node?.text.replace(/\s+/g, " ").trim() ?? "";
}

/** Whether an element has another one somewhere in it. */
function holds(node: XmlNode, name: string): boolean {
  return node.children.some(
    (other) => other.name === name || holds(other, name),
  );
}

function isWedgeEnd(mark: string): boolean {
  return Object.values(WEDGES).some(({ end }) => end === mark);
}
