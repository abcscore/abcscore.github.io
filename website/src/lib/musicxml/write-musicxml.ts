/**
 * Writing a score as MusicXML, for MuseScore and other programs.
 *
 * @module
 */
import type { JumpSign } from "../jump-signs";
import { jumpSignOf, jumpText, PLACE_SIGNS } from "../jump-signs";
import { writtenLengths } from "./note-lengths";
import { drumName } from "./score";
import type {
  DrumMap,
  Fraction,
  Score,
  ScoreEvent,
  ScoreMeasure,
  ScorePitch,
  ScoreVoice,
} from "./score";

/** How many parts a quarter note has: enough for tuplets of 3, 5 and 7. */
const DIVISIONS = 3360;

/** Quarter notes in a whole note. */
const QUARTERS = 4;

/** The names of the note values. */
const VALUES: Readonly<Record<number, string>> = {
  1: "whole",
  2: "half",
  4: "quarter",
  8: "eighth",
  16: "16th",
  32: "32nd",
  64: "64th",
  128: "128th",
};

/** The clefs: sign and line. */
const CLEFS: Readonly<Record<string, readonly [string, string]>> = {
  treble: ["G", "2"],
  bass: ["F", "4"],
  alto: ["C", "3"],
  tenor: ["C", "4"],
};

/** The bar lines that are not a plain one. */
const BAR_STYLES: Readonly<Record<string, string>> = {
  "||": "light-light",
  "|]": "light-heavy",
  ":|": "light-heavy",
};

/** The signs at a note, by what ABC writes: their group and their name. */
const SIGNS: Readonly<Record<string, readonly [string, string]>> = {
  ".": ["articulations", "staccato"],
  "!>!": ["articulations", "accent"],
  "!accent!": ["articulations", "accent"],
  "!tenuto!": ["articulations", "tenuto"],
  "!breath!": ["articulations", "breath-mark"],
  "!trill!": ["ornaments", "trill-mark"],
  "!mordent!": ["ornaments", "mordent"],
  "!turn!": ["ornaments", "turn"],
  "!fermata!": ["", "fermata"],
};

/** The hairpins, by what ABC writes. */
const WEDGES: Readonly<Record<string, string>> = {
  "!<(!": "crescendo",
  "!crescendo(!": "crescendo",
  "!>(!": "diminuendo",
  "!diminuendo(!": "diminuendo",
  "!<)!": "stop",
  "!crescendo)!": "stop",
  "!>)!": "stop",
  "!diminuendo)!": "stop",
};

/** A dynamic sign. */
const DYNAMIC = /^!(p{1,4}|f{1,4}|mp|mf|sfz)!$/;

/** What stands around the name of a sign or a text in ABC. */
const MARK_FRAME = /^!|!$|^"[\^_<>@]?|"$/g;

/** The root of a chord symbol, the rest and the bass note. */
const CHORD = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/;

/** The kinds of chords, by what stands behind the root. */
const CHORD_KINDS: Readonly<Record<string, string>> = {
  "": "major",
  m: "minor",
  aug: "augmented",
  dim: "diminished",
  "7": "dominant",
  maj7: "major-seventh",
  m7: "minor-seventh",
  dim7: "diminished-seventh",
  m7b5: "half-diminished",
  "6": "major-sixth",
  m6: "minor-sixth",
  "9": "dominant-ninth",
  sus2: "suspended-second",
  sus4: "suspended-fourth",
};

const SIGN_ALTERS: Readonly<Record<string, number>> = { "#": 1, b: -1 };

/** A new tempo, as it stands in ABC in front of a note or a measure. */
const TEMPO = /^\[Q:1\/4=(\d+)\]$/;

/** The channel of the drums in MIDI. */
const DRUM_CHANNEL = 10;

/** The note heads of drums, by what ABC calls them. */
const DRUM_HEADS: Readonly<Record<string, string>> = {
  x: "x",
  triangle: "triangle",
  harmonic: "diamond",
};

/** How far the letters lie above C, in half steps. */
const HALF_STEPS: Readonly<Record<string, number>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const OCTAVE = 12;

/** What it takes to write the notes of the drums. */
type Drums = {
  /** The part they belong to, which their sounds are named after. */
  part: string;
  map: DrumMap;
};

const PROLOGUE =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n';

/** The characters XML writes by name. */
const NAMED: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

/**
 * Writes a score as MusicXML.
 *
 * @param score - the score
 * @returns the text of a `.musicxml` file, every voice a part of its own
 */
export function writeMusicXml(score: Score): string {
  const parts = score.voices.map((voice, index) => ({
    voice,
    id: `P${index + 1}`,
  }));
  return (
    PROLOGUE +
    element(
      "score-partwise",
      element("work", element("work-title", escaped(score.title))) +
        (score.composer
          ? element(
              "identification",
              element("creator", escaped(score.composer), {
                type: "composer",
              }),
            )
          : "") +
        element(
          "part-list",
          parts
            .map(({ voice, id }) =>
              element(
                "score-part",
                element("part-name", escaped(voice.name)) +
                  drumSounds(voice, { part: id, map: score.drums ?? {} }),
                { id },
              ),
            )
            .join(""),
        ) +
        parts
          .map(({ voice, id }) =>
            element("part", partText(score, voice, id), { id }),
          )
          .join(""),
      { version: "4.0" },
    ) +
    "\n"
  );
}

/** Writes all measures of a voice. */
function partText(score: Score, voice: ScoreVoice, part: string): string {
  const drums = isDrums(voice) ? { part, map: score.drums ?? {} } : null;
  let ending = "";
  let fifths = voice.measures[0]?.fifths ?? 0;
  return voice.measures
    .map((measure, index) => {
      const next = voice.measures[index + 1];
      ending = measure.ending || ending;
      const ends =
        ending !== "" &&
        (!next || next.ending !== "" || measure.closing !== "|");
      const text = element(
        "measure",
        leftBar(measure) +
          attributes(score, voice, measure, index === 0, fifths) +
          tempoText(score, measure, index === 0) +
          layersText(measure, drums) +
          (measure.signs ?? []).map((sign) => signText(`!${sign}!`)).join("") +
          rightBar(measure, ends ? ending : ""),
        { number: String(index + 1) },
      );
      fifths = measure.fifths;
      ending = ends ? "" : ending;
      return text;
    })
    .join("");
}

function isDrums(voice: ScoreVoice): boolean {
  return voice.clef === "perc";
}

/** Lists the drums a voice plays, so that other programs know their sound. */
function drumSounds(voice: ScoreVoice, drums: Drums): string {
  const events = isDrums(voice)
    ? voice.measures.flatMap((measure) => measure.layers.flat())
    : [];
  const sounds = new Set(
    events
      .flatMap(({ graces, pitches }) => [...graces, ...pitches])
      .map((pitch) => soundOf(pitch, drums)),
  );
  return (
    [...sounds]
      .map((sound) =>
        element("score-instrument", element("instrument-name", String(sound)), {
          id: soundId(sound, drums),
        }),
      )
      .join("") +
    [...sounds]
      .map((sound) =>
        element(
          "midi-instrument",
          element("midi-channel", String(DRUM_CHANNEL)) +
            // The file counts the sounds from one.
            element("midi-unpitched", String(sound + 1)),
          { id: soundId(sound, drums) },
        ),
      )
      .join("")
  );
}

/** The number of a drum in MIDI - its place on the staff if it has none. */
function soundOf(pitch: ScorePitch, { map }: Drums): number {
  return (
    map[drumName(pitch)]?.sound ??
    (pitch.octave + 1) * OCTAVE + HALF_STEPS[pitch.step] + pitch.alter
  );
}

function soundId(sound: number, { part }: Drums): string {
  return `${part}-I${sound}`;
}

/** Key, meter and clef: all of them at the start, then what changes. */
function attributes(
  score: Score,
  voice: ScoreVoice,
  measure: ScoreMeasure,
  first: boolean,
  fifths: number,
): string {
  const meter = fieldOf(measure, /^\[M:(.*)\]$/) ?? (first ? score.meter : "");
  const clef =
    fieldOf(measure, /^\[K:clef=(.*)\]$/) ?? (first ? voice.clef : "");
  const parts =
    (first ? element("divisions", String(DIVISIONS)) : "") +
    (first || fifths !== measure.fifths
      ? element("key", element("fifths", String(measure.fifths)))
      : "") +
    meterText(meter) +
    clefText(clef);
  return parts ? element("attributes", parts) : "";
}

function fieldOf(measure: ScoreMeasure, pattern: RegExp): string | undefined {
  return measure.fields
    .map((field) => pattern.exec(field)?.[1])
    .find((value) => value !== undefined);
}

function meterText(meter: string): string {
  const [beats, type] = meter
    .replace(/^C\|$/, "2/2")
    .replace(/^C$/, "4/4")
    .split("/");
  return beats && type
    ? element("time", element("beats", beats) + element("beat-type", type))
    : "";
}

function clefText(clef: string): string {
  let text = "";
  if (clef === "perc") {
    text = element("clef", element("sign", "percussion"));
  } else if (clef) {
    const name = Object.keys(CLEFS).find((known) => clef.startsWith(known));
    const [sign, line] = CLEFS[name ?? "treble"];
    text = element("clef", element("sign", sign) + element("line", line));
  }
  return text;
}

function tempoText(
  score: Score,
  measure: ScoreMeasure,
  first: boolean,
): string {
  const tempo = Number(fieldOf(measure, TEMPO)) || (first ? score.tempo : 0);
  return tempo > 0 ? tempoDirection(tempo) : "";
}

function tempoDirection(tempo: number): string {
  return element(
    "direction",
    element(
      "direction-type",
      element(
        "metronome",
        element("beat-unit", "quarter") + element("per-minute", String(tempo)),
      ),
    ) + element("sound", "", { tempo: String(tempo) }),
    { placement: "above" },
  );
}

function leftBar(measure: ScoreMeasure): string {
  return barText("left", {
    style: measure.repeatStart ? "heavy-light" : "",
    ending: measure.ending,
    endingType: "start",
    repeat: measure.repeatStart ? "forward" : "",
  });
}

function rightBar(measure: ScoreMeasure, ending: string): string {
  return barText("right", {
    style: BAR_STYLES[measure.closing] ?? "",
    ending,
    endingType: "stop",
    repeat: measure.closing === ":|" ? "backward" : "",
  });
}

function barText(
  location: string,
  bar: { style: string; ending: string; endingType: string; repeat: string },
): string {
  const content =
    (bar.style ? element("bar-style", bar.style) : "") +
    (bar.ending
      ? element("ending", "", { number: bar.ending, type: bar.endingType })
      : "") +
    (bar.repeat ? element("repeat", "", { direction: bar.repeat }) : "");
  return content ? element("barline", content, { location }) : "";
}

/** Writes the layers one after another, going back between them. */
function layersText(measure: ScoreMeasure, drums: Drums | null): string {
  return measure.layers
    .map((events, index) => {
      const duration = events.reduce(
        (total, event) => total + playedLength(event),
        0,
      );
      const back =
        index < measure.layers.length - 1
          ? element("backup", element("duration", String(duration)))
          : "";
      return (
        events
          .map((event, at) =>
            eventText(event, events[at - 1] ?? null, index + 1, drums),
          )
          .join("") + back
      );
    })
    .join("");
}

/** The length of an event as it sounds, in divisions. */
function playedLength(event: ScoreEvent): number {
  return writtenLengths(event.length).reduce(
    (total, { length }) => total + ticks(length, event.tuplet),
    0,
  );
}

function ticks(length: Fraction, tuplet: ScoreEvent["tuplet"]): number {
  const shrunk = tuplet ? tuplet.normal / tuplet.actual : 1;
  return Math.round(
    ((length.num * QUARTERS * DIVISIONS) / length.den) * shrunk,
  );
}

/** Writes an event: its signs, grace notes and as many notes as it needs. */
function eventText(
  event: ScoreEvent,
  before: ScoreEvent | null,
  layer: number,
  drums: Drums | null,
): string {
  const parts = writtenLengths(event.length);
  const startsTuplet =
    event.tuplet !== null && (!before?.tuplet || before.tupletEnd);
  return (
    harmonyText(event.chordSymbol) +
    event.marks.map(directionText).join("") +
    event.graces
      .map((pitch) =>
        element(
          "note",
          element("grace", "") +
            pitchText(pitch, drums) +
            instrumentText(pitch, drums) +
            element("voice", String(layer)) +
            element("type", VALUES[8]),
        ),
      )
      .join("") +
    parts
      .map(({ value, dots, length }, index) => {
        const first = index === 0;
        const last = index === parts.length - 1;
        const heads = event.rest ? [null] : event.pitches;
        return heads
          .map((pitch, chord) => {
            const tiedOn = pitch !== null && (!last || pitch.tied);
            const tiedBack =
              pitch !== null &&
              (!first ||
                (before?.pitches.some(
                  (other) =>
                    other.tied &&
                    other.step === pitch.step &&
                    other.octave === pitch.octave,
                ) ??
                  false));
            return element(
              "note",
              (chord > 0 ? element("chord", "") : "") +
                (pitch ? pitchText(pitch, drums) : element("rest", "")) +
                element("duration", String(ticks(length, event.tuplet))) +
                (tiedBack ? element("tie", "", { type: "stop" }) : "") +
                (tiedOn ? element("tie", "", { type: "start" }) : "") +
                (pitch ? instrumentText(pitch, drums) : "") +
                element("voice", String(layer)) +
                element("type", VALUES[value]) +
                element("dot", "").repeat(dots) +
                tupletText(event) +
                (pitch ? headText(pitch, drums) : "") +
                (chord === 0 && parts.length === 1
                  ? beamText(event, before)
                  : "") +
                notations(event, {
                  tiedBack,
                  tiedOn,
                  first: first && chord === 0,
                  last: last && chord === 0,
                  startsTuplet,
                }) +
                (first && chord === 0 ? lyricText(event) : ""),
              event.hidden ? { "print-object": "no" } : {},
            );
          })
          .join("");
      })
      .join("")
  );
}

/** Which of the drums a note is. */
function instrumentText(pitch: ScorePitch, drums: Drums | null): string {
  return drums
    ? element("instrument", "", { id: soundId(soundOf(pitch, drums), drums) })
    : "";
}

/** The note head of a drum, if it is not the usual one. */
function headText(pitch: ScorePitch, drums: Drums | null): string {
  const head = DRUM_HEADS[drums?.map[drumName(pitch)]?.head ?? ""];
  return head ? element("notehead", head) : "";
}

function pitchText(pitch: ScorePitch, drums: Drums | null): string {
  return drums
    ? element(
        "unpitched",
        element("display-step", pitch.step) +
          element("display-octave", String(pitch.octave)),
      )
    : element(
        "pitch",
        element("step", pitch.step) +
          (pitch.alter ? element("alter", String(pitch.alter)) : "") +
          element("octave", String(pitch.octave)),
      );
}

function tupletText({ tuplet }: ScoreEvent): string {
  return tuplet
    ? element(
        "time-modification",
        element("actual-notes", String(tuplet.actual)) +
          element("normal-notes", String(tuplet.normal)),
      )
    : "";
}

/** The beam to the notes beside it. */
function beamText(event: ScoreEvent, before: ScoreEvent | null): string {
  const states = event.beamed ? ["begin", "continue"] : ["", "end"];
  const state = states[before?.beamed ? 1 : 0];
  return state ? element("beam", state, { number: "1" }) : "";
}

/** Ties, slurs, tuplets and signs of a note. */
function notations(
  event: ScoreEvent,
  at: {
    tiedBack: boolean;
    tiedOn: boolean;
    first: boolean;
    last: boolean;
    startsTuplet: boolean;
  },
): string {
  const signs = at.first
    ? event.marks.flatMap((mark) => (SIGNS[mark] ? [SIGNS[mark]] : []))
    : [];
  const text =
    (at.tiedBack ? element("tied", "", { type: "stop" }) : "") +
    (at.tiedOn ? element("tied", "", { type: "start" }) : "") +
    (at.last ? numbered("slur", "stop", event.slurStops) : "") +
    (at.first ? numbered("slur", "start", event.slurStarts) : "") +
    (at.first && at.startsTuplet
      ? element("tuplet", "", { type: "start" })
      : "") +
    (at.last && event.tupletEnd
      ? element("tuplet", "", { type: "stop" })
      : "") +
    signs
      .map(([group, name]) =>
        group ? element(group, element(name, "")) : element(name, ""),
      )
      .join("");
  return text ? element("notations", text) : "";
}

function numbered(name: string, type: string, count: number): string {
  return Array.from({ length: count }, (_one, index) =>
    element(name, "", { type, number: String(index + 1) }),
  ).join("");
}

function lyricText(event: ScoreEvent): string {
  return Object.entries(event.lyrics)
    .map(([verse, syllable]) =>
      element(
        "lyric",
        element("syllabic", syllable.joined ? "begin" : "single") +
          element("text", escaped(syllable.text)),
        { number: verse },
      ),
    )
    .join("");
}

/** What stands above or below the staff: dynamics, hairpins and texts. */
function directionText(mark: string): string {
  const tempo = Number(TEMPO.exec(mark)?.[1]);
  return tempo > 0 ? tempoDirection(tempo) : signText(mark);
}

function signText(mark: string): string {
  const dynamic = DYNAMIC.exec(mark)?.[1];
  const jump = jumpSignOf(mark.replace(MARK_FRAME, ""));
  let content = "";
  if (jump && PLACE_SIGNS.includes(jump)) {
    content = element(jump, "");
  } else if (jump) {
    content = element("words", jumpText(jump));
  } else if (dynamic) {
    content = element("dynamics", element(dynamic, ""));
  } else if (WEDGES[mark]) {
    content = element("wedge", "", { type: WEDGES[mark] });
  } else if (!SIGNS[mark]) {
    content = element("words", escaped(mark.replace(MARK_FRAME, "")));
  }
  return content
    ? element(
        "direction",
        element("direction-type", content) + jumpSound(jump),
        {
          placement: mark.startsWith('"_') || dynamic ? "below" : "above",
        },
      )
    : "";
}

/** What tells the player of another program to jump. */
function jumpSound(sign: JumpSign | null): string {
  let told: Record<string, string> = {};
  if (sign?.startsWith("D.C.")) {
    told = { dacapo: "yes" };
  } else if (sign?.startsWith("D.S.")) {
    told = { dalsegno: "segno" };
  } else if (sign === "fine") {
    told = { fine: "yes" };
  } else if (sign === "dacoda") {
    told = { tocoda: "coda" };
  } else if (sign) {
    told = { [sign]: sign };
  }
  return sign ? element("sound", "", told) : "";
}

function harmonyText(symbol: string): string {
  const match = CHORD.exec(symbol);
  let text = "";
  if (match) {
    const [, root, sign, kind, bass, bassSign] = match;
    text = element(
      "harmony",
      element("root", noteName("root", root, sign)) +
        element("kind", CHORD_KINDS[kind] ?? "other", { text: escaped(kind) }) +
        (bass ? element("bass", noteName("bass", bass, bassSign)) : ""),
    );
  } else if (symbol) {
    text = directionText(`"^${symbol}"`);
  }
  return text;
}

function noteName(kind: string, step: string, sign: string): string {
  return (
    element(`${kind}-step`, step) +
    (sign ? element(`${kind}-alter`, String(SIGN_ALTERS[sign])) : "")
  );
}

function element(
  name: string,
  content: string,
  given: Readonly<Record<string, string>> = {},
): string {
  const start = Object.entries(given).reduce(
    (text, [key, value]) => `${text} ${key}="${value}"`,
    name,
  );
  return content === "" ? `<${start}/>` : `<${start}>${content}</${name}>`;
}

function escaped(text: string): string {
  return text.replace(/[&<>"]/g, (sign) => NAMED[sign]);
}
