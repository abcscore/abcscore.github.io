/**
 * What is wrong with a ringtone: the parts that cannot be read, and those
 * that not every player knows - each with a suggestion where there is one.
 *
 * @module
 */
import {
  DURATIONS,
  ITEM_JOINT,
  NOTE_NAMES,
  OCTAVE,
  OCTAVES,
  REST,
  ringtonesIn,
  SECTION_JOINT,
} from "./format";
import type { AbcProblem } from "../editor/abc-problems";
import type { Defaults, Entry } from "./import";
import { entriesOf, readDefault, readNote, STANDARD } from "./import";

/** What a check found: the kind of problem and the text that is right. */
type Finding = {
  kind: "rtttlUnreadable" | "rtttlUncommon" | "rtttlTempo";
  /** What to write instead, null to take the part out. */
  better: string | null;
};

/** The sections of a ringtone: name, defaults and notes. */
const SECTIONS = 3;

/** A note as people write it who mean the right thing. */
const LOOSE_NOTE = /^(\d*)(\.?)(?:([a-h])(#|b|_|is|es)?|[pzr])(\.?)(\d*)(\.?)$/;

/** A default as people write it who mean the right thing. */
const LOOSE_DEFAULT = /^([dob])[^\d]*(\d*)$/;

/** By how many half steps a sign changes a note. */
const SIGNS: Readonly<Record<string, number>> = {
  "#": 1,
  is: 1,
  b: -1,
  _: -1,
  es: -1,
};

/** What the note `b` is called in German. */
const GERMAN_B = "h";

/** The notes that have a sharp of their own; `e#` and `b#` do not exist. */
const PLAYER_NOTE = /^\d*(?:p|[acdfg]#?|[be])\.?\d?\.?$/;

/** Two joints with nothing between them. */
const EMPTY_ENTRY = /,(?=\s*,)/g;

/**
 * Finds what is wrong with the ringtones of a file.
 *
 * @param text - the whole text of the file
 * @returns the problems in the order of the text - none for a sound one
 */
export function findRtttlProblems(text: string): AbcProblem[] {
  const ringtones = ringtonesIn(text).map(({ start, end }) => ({
    start,
    ringtone: text.slice(start, end),
  }));
  const [first] = ringtones;
  return ringtones.flatMap(({ start, ringtone }, index) =>
    [
      ...ringtoneProblems(ringtone),
      ...(index > 0 ? tempoProblems(ringtone, first.ringtone) : []),
    ]
      .sort((one, other) => one.start - other.start)
      .map((problem) => movedProblem(problem, text, start)),
  );
}

/** Finds what is wrong with one ringtone. */
function ringtoneProblems(text: string): AbcProblem[] {
  const [name, settings = "", notes = ""] = text.split(SECTION_JOINT);
  const problems: AbcProblem[] = [];
  if (text.split(SECTION_JOINT).length === SECTIONS) {
    const defaults = { ...STANDARD };
    const settingsStart = name.length + 1;
    const notesStart = settingsStart + settings.length + 1;
    const settingEntries = entriesOf(settings, settingsStart);
    settingEntries.forEach((entry) =>
      Object.assign(defaults, readDefault(entry.text)),
    );
    problems.push(
      ...entryProblems(text, settingEntries, checkedDefault),
      ...entryProblems(text, entriesOf(notes, notesStart), (entry) =>
        checkedNote(entry, defaults),
      ),
      ...emptyEntries(text, settingsStart),
    );
    if (!entriesOf(notes, 0).some(({ text: note }) => isTone(note, defaults))) {
      problems.push(structureProblem(text));
    }
  } else if (text.trim() !== "") {
    problems.push(structureProblem(text));
  }
  return problems;
}

/** A tempo that differs from the first voice: they could not play together. */
function tempoProblems(text: string, first: string): AbcProblem[] {
  const expected = tempoOf(first).tempo;
  const { tempo, entry, end } = tempoOf(text);
  const problems: AbcProblem[] = [];
  if (tempo !== null && expected !== null && tempo !== expected) {
    const place = entry ?? { start: end, end: end + SECTION_JOINT.length };
    const better = `b=${expected}`;
    const problem = problemOf(
      text,
      place,
      { kind: "rtttlTempo", better },
      entry ?? { start: end, end },
    );
    const joint = /[:,]\s*$/.test(text.slice(0, end)) ? "" : ITEM_JOINT;
    problems.push(
      entry || !problem.fix
        ? problem
        : { ...problem, fix: { ...problem.fix, text: joint + better } },
    );
  }
  return problems;
}

/**
 * The tempo of a ringtone.
 *
 * @returns the tempo, null if it cannot be read; the default that sets it,
 *   if there is one; and where the defaults end
 */
function tempoOf(text: string): {
  tempo: number | null;
  entry: Entry | undefined;
  end: number;
} {
  const sections = text.split(SECTION_JOINT);
  const [name, settings = ""] = sections;
  const start = name.length + SECTION_JOINT.length;
  const entry = entriesOf(settings, start).findLast(({ text: setting }) =>
    setting.startsWith("b"),
  );
  const read = entry ? readDefault(entry.text)?.tempo : STANDARD.tempo;
  return {
    tempo: sections.length === SECTIONS ? (read ?? null) : null,
    entry,
    end: start + settings.length,
  };
}

/** A problem of one ringtone, with its places in the whole file. */
function movedProblem(
  problem: AbcProblem,
  text: string,
  by: number,
): AbcProblem {
  const { fix } = problem;
  return {
    ...problem,
    start: problem.start + by,
    end: problem.end + by,
    // Every ringtone starts a line, so the columns stay.
    line: problem.line + text.slice(0, by).split("\n").length - 1,
    fix: fix && { ...fix, start: fix.start + by, end: fix.end + by },
  };
}

/** Checks the entries of a section. */
function entryProblems(
  text: string,
  entries: readonly Entry[],
  check: (entry: string) => Finding | null,
): AbcProblem[] {
  let kept = false;
  return entries.flatMap((entry, index) => {
    const finding = check(entry.text);
    const problem = finding
      ? [
          problemOf(text, entry, finding, {
            // Taken out together with one of the commas beside it.
            start:
              finding.better === null && index === entries.length - 1 && kept
                ? entries[index - 1].end
                : entry.start,
            end:
              finding.better === null
                ? (entries[index + 1]?.start ?? entry.end)
                : entry.end,
          }),
        ]
      : [];
    kept = finding?.better !== null;
    return problem;
  });
}

/** Checks a default. */
function checkedDefault(entry: string): Finding | null {
  const read = readDefault(entry);
  const match = LOOSE_DEFAULT.exec(entry);
  const value = Number(match?.[2] || Number.NaN);
  let better: string | null = null;
  switch (match?.[1]) {
    case "d":
      better = `d=${nearestDuration(value || STANDARD.duration)}`;
      break;
    case "o":
      better = `o=${playableOctave(Number.isNaN(value) ? STANDARD.octave : value)}`;
      break;
    case "b":
      better = `b=${value || STANDARD.tempo}`;
      break;
    default:
      break;
  }
  let finding: Finding | null = null;
  if (read === null) {
    finding = { kind: "rtttlUnreadable", better };
  } else if (read.octave !== undefined && better !== entry) {
    finding = { kind: "rtttlUncommon", better };
  }
  return finding;
}

/** Checks a note. */
function checkedNote(entry: string, defaults: Defaults): Finding | null {
  const octave = /[^\d](\d)\.?$/.exec(entry)?.[1];
  const common =
    PLAYER_NOTE.test(entry) &&
    (octave === undefined || playableOctave(Number(octave)) === Number(octave));
  let finding: Finding | null = null;
  if (readNote(entry, defaults) === null) {
    finding = { kind: "rtttlUnreadable", better: betterNote(entry, defaults) };
  } else if (!common) {
    finding = { kind: "rtttlUncommon", better: betterNote(entry, defaults) };
  }
  return finding;
}

/** Writes a note the way every player knows it - null if it is no note. */
function betterNote(entry: string, defaults: Defaults): string | null {
  const match = LOOSE_NOTE.exec(entry);
  let better: string | null = null;
  if (match) {
    const [, duration, early, letter, sign, before, octave, behind] = match;
    const length = duration ? nearestDuration(Number(duration)) : "";
    const dot = early || before || behind;
    if (letter) {
      const own = octave ? Number(octave) : defaults.octave;
      const step =
        NOTE_NAMES.indexOf(letter === GERMAN_B ? "b" : letter) +
        (SIGNS[sign] ?? 0);
      // A flat below c or a sharp above b leads into the next octave.
      const moved = playableOctave(own + Math.floor(step / OCTAVE));
      const name = NOTE_NAMES[(step + OCTAVE) % OCTAVE];
      better = `${length}${name}${dot}${octave || moved !== own ? moved : ""}`;
    } else {
      better = `${length}${REST}${dot}`;
    }
  }
  return better;
}

/** Commas with nothing between them. */
function emptyEntries(text: string, from: number): AbcProblem[] {
  return [...text.slice(from).matchAll(EMPTY_ENTRY)].map((match) => {
    const place = {
      start: from + match.index,
      end: from + match.index + ITEM_JOINT.length,
    };
    return problemOf(
      text,
      place,
      { kind: "rtttlUncommon", better: null },
      place,
    );
  });
}

/** The text has not the sections of a ringtone, or no note in them. */
function structureProblem(text: string): AbcProblem {
  const sections = text.split(SECTION_JOINT);
  const last = sections[sections.length - 1];
  const lacksDefaults =
    sections.length < SECTIONS &&
    entriesOf(last, 0).some((entry) => isTone(entry.text, STANDARD));
  const at = text.length - last.length;
  const { duration, octave, tempo } = STANDARD;
  const start = text.length - text.trimStart().length;
  return {
    ...problemOf(
      text,
      { start, end: Math.max(start, text.trimEnd().length) },
      { kind: "rtttlUnreadable", better: null },
      { start: at, end: at },
    ),
    kind: "rtttlStructure",
    fix: lacksDefaults
      ? {
          kind: "replace",
          start: at,
          end: at,
          text: `${sections.length === 1 ? SECTION_JOINT : ""}d=${duration},o=${octave},b=${tempo}${SECTION_JOINT}`,
        }
      : null,
  };
}

/** Whether an entry is a note that sounds. */
function isTone(entry: string, defaults: Defaults): boolean {
  return typeof readNote(entry, defaults)?.pitch === "number";
}

/** Makes a problem of a finding. */
function problemOf(
  text: string,
  place: { start: number; end: number },
  { kind, better }: Finding,
  fixed: { start: number; end: number },
): AbcProblem {
  const before = text.slice(0, place.start);
  return {
    kind,
    severity: kind === "rtttlUnreadable" ? "error" : "warning",
    start: place.start,
    end: place.end,
    line: before.split("\n").length,
    column: place.start - before.lastIndexOf("\n"),
    detail: "",
    found: text.slice(place.start, place.end),
    expected: "",
    fix: {
      kind: better === null ? "remove" : "replace",
      start: fixed.start,
      end: fixed.end,
      text: better ?? "",
    },
  };
}

/** The length RTTTL has that comes closest. */
function nearestDuration(value: number): number {
  const distance = (duration: number): number =>
    Math.abs(Math.log2(duration / value));
  return DURATIONS.reduce((best, duration) =>
    distance(duration) < distance(best) ? duration : best,
  );
}

/** The octave every player has that comes closest. */
function playableOctave(octave: number): number {
  return Math.min(OCTAVES.highest, Math.max(OCTAVES.lowest, octave));
}
