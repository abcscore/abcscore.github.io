/**
 * Writing a score as ABC text: the header, then every staff as a voice
 * with its measures and the words sung to them.
 *
 * @module
 */
import { ACCIDENTALS, drumName, fraction, letterOf } from "./score";
import type {
  Fraction,
  Score,
  ScoreEvent,
  ScoreMeasure,
  ScorePitch,
  ScoreVoice,
} from "./score";

/** Which pitches are raised or lowered right now, by letter and octave. */
type Accidentals = Map<string, number>;

/** How many unit note lengths make a whole note: the unit is an eighth. */
const UNITS = 8;

/** How many measures stand on a line if the file does not say. */
const MEASURES_PER_LINE = 4;

/** The order in which keys take their sharps - flats come the other way. */
const SHARP_ORDER = "FCGDAEB";

/** The clef of the drums. */
const DRUM_CLEF = "perc";

/** The most notes one tuplet sign of ABC can span. */
const LONGEST_TUPLET = 9;

/** The rest that is drawn and the one that only fills time. */
const REST = "z";
const HIDDEN_REST = "x";

/** The rest that fills a measure without any note. */
const EMPTY_MEASURE = "Z";

/** The start of a repeat, and how it merges with the bar line before it. */
const REPEAT_START = "|:";
const REPEAT_JOINTS: Readonly<Record<string, string>> = {
  "|": REPEAT_START,
  ":|": "::",
  "||": "||:",
  "|]": `|] ${REPEAT_START}`,
};

/** A syllable that goes on, in front of the blank to the next one. */
const OPEN_SYLLABLE = /- /g;

/** What joins the layers of a measure that sound at the same time. */
const LAYER_JOINT = " & ";

/** The tie behind a pitch, or just its end - where the length goes. */
const TIE_AT_END = /-?$/;

/** A note without a syllable, in a line of words. */
const NO_SYLLABLE = "*";

/** What must not stand in a syllable as it is: ABC reads it as a sign. */
const SYLLABLE_SIGNS = /[-_*~|\\]/g;

/** A blank inside a syllable, and how ABC writes it. */
const BLANK = / +/g;
const KEPT_BLANK = "~";

/** A quote inside a name, which would end the name early. */
const QUOTE = /"/g;

/**
 * Writes a score as ABC text.
 *
 * @param score - the score as it was read
 * @returns the ABC text of one tune, ending in a line break
 */
export function writeAbc(score: Score): string {
  const voices = score.voices.filter((voice) => voice.measures.length > 0);
  // The longest one, so that every line of the sheet gets its break.
  const breaks = lineBreaks(
    voices.reduce<readonly ScoreMeasure[]>(
      (longest, { measures }) =>
        measures.length > longest.length ? measures : longest,
      [],
    ),
  );
  const lines = [
    "X:1",
    `T:${score.title || "Ohne Titel"}`,
    ...(score.composer ? [`C:${score.composer}`] : []),
    ...(score.meter ? [`M:${score.meter}`] : []),
    `L:1/${UNITS}`,
    ...(score.tempo > 0 ? [`Q:1/4=${score.tempo}`] : []),
    ...Object.entries(score.drums ?? {}).map(([name, { sound, head }]) =>
      `%%percmap ${name} ${sound} ${head}`.trimEnd(),
    ),
    ...staffGroups(voices),
    ...voices.map((voice, index) => voiceField(voice, index + 1)),
    `K:${score.key}`,
  ];
  voices.forEach((voice, index) => {
    if (voices.length > 1) {
      lines.push(`V:${index + 1}`);
    }
    lines.push(...voiceLines(voice, breaks));
  });
  return `${lines.join("\n")}\n`;
}

/**
 * Tells how a key changes a note.
 *
 * @param step - the letter of the note
 * @param fifths - the sharps (positive) or flats (negative) of the key
 * @returns 1 for a note the key raises, -1 for one it lowers, else 0
 */
export function keyAlter(step: string, fifths: number): number {
  const sharp = SHARP_ORDER.indexOf(step);
  const flat = SHARP_ORDER.length - 1 - sharp;
  let alter = 0;
  if (sharp >= 0 && sharp < fifths) {
    alter = 1;
  } else if (sharp >= 0 && flat < -fifths) {
    alter = -1;
  }
  return alter;
}

/**
 * Finds the measures a new line of the sheet starts with.
 *
 * @param measures - the measures of the longest staff, the first of equals
 * @returns the numbers of those measures, from 0 - as the file breaks its
 *   lines, else one after every few measures
 */
function lineBreaks(measures: readonly ScoreMeasure[]): Set<number> {
  const given = measures.flatMap((measure, index) =>
    measure.newLine && index > 0 ? [index] : [],
  );
  const even = measures.flatMap((_measure, index) =>
    index > 0 && index % MEASURES_PER_LINE === 0 ? [index] : [],
  );
  return new Set(given.length > 0 ? given : even);
}

/**
 * Writes which staves belong to one instrument, as a piano's two.
 *
 * @param voices - all staves of the score
 * @returns the `%%score` line - none if every instrument has one staff
 */
function staffGroups(voices: readonly ScoreVoice[]): string[] {
  const groups: string[] = [];
  voices.forEach((voice, index) => {
    if (voice.staves > 1) {
      const numbers = Array.from(
        { length: voice.staves },
        (_staff, offset) => index + offset + 1,
      );
      groups.push(`{ ${numbers.join(" ")} }`);
    } else if (voice.staves === 1) {
      groups.push(String(index + 1));
    }
  });
  return voices.some((voice) => voice.staves > 1)
    ? [`%%score ${groups.join(" ")}`]
    : [];
}

/**
 * Writes the field that introduces a voice.
 *
 * @param voice - the staff
 * @param number - its number among the voices, from 1
 * @returns the `V:` line with clef and names
 */
function voiceField(voice: ScoreVoice, number: number): string {
  const name = voice.name.replace(QUOTE, "'");
  const shortName = voice.shortName.replace(QUOTE, "'");
  return (
    `V:${number} clef=${voice.clef}` +
    (name ? ` name="${name}"` : "") +
    (shortName ? ` snm="${shortName}"` : "")
  );
}

/**
 * Writes the measures of a voice, line by line, with their words.
 *
 * @param voice - the staff
 * @param breaks - the numbers of the measures a new line starts with
 * @returns the lines of music, each followed by its lines of words
 */
function voiceLines(voice: ScoreVoice, breaks: ReadonlySet<number>): string[] {
  const lines: string[] = [];
  let music: string[] = [];
  let sung: ScoreEvent[] = [];
  voice.measures.forEach((measure, index) => {
    const next = voice.measures[index + 1];
    music.push(
      (index === 0 && measure.repeatStart ? `${REPEAT_START} ` : "") +
        measureText(
          measure,
          next?.repeatStart ?? false,
          voice.clef === DRUM_CLEF,
        ),
    );
    sung.push(...(measure.layers[0] ?? []));
    if (!next || breaks.has(index + 1)) {
      lines.push(music.join(" "), ...wordLines(sung));
      music = [];
      sung = [];
    }
  });
  return lines;
}

/**
 * Writes one measure with the bar line at its end.
 *
 * @param measure - the measure
 * @param repeatNext - whether a repeat starts with the next measure
 * @param drums - whether it is one of the drums
 * @returns its fields, its layers and its bar line
 */
function measureText(
  measure: ScoreMeasure,
  repeatNext: boolean,
  drums: boolean,
): string {
  const layers = measure.layers
    .map((layer) => layerText(layer, measure.fifths, drums))
    .filter((text) => text !== "");
  // A repeat that starts at once is written into the bar line.
  const closing = repeatNext
    ? (REPEAT_JOINTS[measure.closing] ?? measure.closing)
    : measure.closing;
  return [
    // First, or a second ending would be played without its fields.
    ...(measure.ending ? [`[${measure.ending}`] : []),
    ...measure.fields,
    layers.length > 0 ? layers.join(LAYER_JOINT) : EMPTY_MEASURE,
    `${(measure.signs ?? []).map((sign) => `!${sign}!`).join("")}${closing}`,
  ].join(" ");
}

/**
 * Writes the events of one layer of a measure.
 *
 * @param events - the notes, chords and rests in their order
 * @param fifths - the key of the measure, as sharps or flats
 * @param drums - whether the events are those of the drums
 * @returns the ABC text - notes under one beam stand without a blank
 */
function layerText(
  events: readonly ScoreEvent[],
  fifths: number,
  drums: boolean,
): string {
  const accidentals: Accidentals | null = drums ? null : new Map();
  /** How many events the running tuplet sign still spans. */
  let spanned = 0;
  let text = "";
  events.forEach((event, index) => {
    let sign = "";
    if (event.tuplet && spanned === 0) {
      spanned = tupletLength(events, index);
      sign = `(${event.tuplet.actual}:${event.tuplet.normal}:${spanned}`;
    }
    spanned = Math.max(0, spanned - 1);
    text +=
      sign + eventText(event, fifths, accidentals) + (event.beamed ? "" : " ");
  });
  return text.trim();
}

/**
 * Counts the events one tuplet sign spans.
 *
 * @param events - the events of the layer
 * @param from - the number of the first event of the tuplet
 * @returns how many events follow under the sign, the first included -
 *   up to where the file ends the tuplet, at most what ABC can span
 */
function tupletLength(events: readonly ScoreEvent[], from: number): number {
  let count = 1;
  while (
    !events[from + count - 1].tupletEnd &&
    count < LONGEST_TUPLET &&
    events[from + count]?.tuplet != null
  ) {
    count++;
  }
  return count;
}

/**
 * Writes one note, chord or rest with all that belongs to it.
 *
 * @param event - the event
 * @param fifths - the key of the measure
 * @param accidentals - the accidentals of the measure so far, changed here -
 *   null for drums, which know none
 * @returns the ABC text
 */
function eventText(
  event: ScoreEvent,
  fifths: number,
  accidentals: Accidentals | null,
): string {
  const length = lengthText(event.length);
  const nameOf = (pitch: ScorePitch): string =>
    accidentals ? pitchText(pitch, fifths, accidentals) : drumName(pitch);
  const graces = event.graces.map(nameOf).join("");
  const pitches = event.pitches.map(
    (pitch) => nameOf(pitch) + (pitch.tied ? "-" : ""),
  );
  let body = (event.hidden ? HIDDEN_REST : REST) + length;
  if (pitches.length === 1) {
    body = pitches[0].replace(TIE_AT_END, (tie) => length + tie);
  } else if (pitches.length > 1) {
    body = `[${pitches.join("")}]${length}`;
  }
  return (
    (event.chordSymbol ? `"${event.chordSymbol}"` : "") +
    event.marks.join("") +
    (graces ? `{${graces}}` : "") +
    "(".repeat(event.slurStarts) +
    body +
    ")".repeat(event.slurStops)
  );
}

/**
 * Writes a pitch, with an accidental where the measure needs one.
 *
 * @param pitch - the pitch
 * @param fifths - the key of the measure
 * @param accidentals - the accidentals of the measure so far, changed here
 * @returns e.g. "^f" or "B,"
 */
function pitchText(
  pitch: ScorePitch,
  fifths: number,
  accidentals: Accidentals,
): string {
  const place = `${pitch.step}${pitch.octave}`;
  const usual = accidentals.get(place) ?? keyAlter(pitch.step, fifths);
  const sign =
    pitch.marked || usual !== pitch.alter
      ? (ACCIDENTALS[pitch.alter] ?? "")
      : "";
  accidentals.set(place, pitch.alter);
  return sign + letterOf(pitch);
}

/**
 * Writes a length behind a note.
 *
 * @param length - the length as a fraction of a whole note
 * @returns what ABC writes for it: nothing for the unit, "2", "/", "3/2"
 */
function lengthText(length: Fraction): string {
  const { num, den } = fraction(length.num * UNITS, length.den);
  const top = num === 1 ? "" : String(num);
  const bottom = den === 2 ? "/" : `/${den}`;
  return den === 1 ? top : top + bottom;
}

/**
 * Writes the words sung to a line of music.
 *
 * @param events - the notes and rests of the line, of its first layer
 * @returns one `w:` line for every verse that has words in the line
 */
function wordLines(events: readonly ScoreEvent[]): string[] {
  const notes = events.filter((event) => !event.rest);
  const verses = [
    ...new Set(notes.flatMap((event) => Object.keys(event.lyrics))),
  ].sort((one, other) => Number(one) - Number(other));
  return verses.map((verse) => {
    const syllables = notes.map((event) => {
      const syllable = event.lyrics[verse];
      return syllable
        ? syllable.text
            .replace(SYLLABLE_SIGNS, (sign) => `\\${sign}`)
            .replace(BLANK, KEPT_BLANK) + (syllable.joined ? "-" : "")
        : NO_SYLLABLE;
    });
    // Notes without a syllable at the end of the line need no place.
    while (syllables.at(-1) === NO_SYLLABLE) {
      syllables.pop();
    }
    return `w: ${syllables.join(" ").replace(OPEN_SYLLABLE, "-")}`;
  });
}
