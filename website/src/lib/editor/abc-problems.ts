/**
 * What is wrong with an ABC text: the places the notation library cannot
 * read and the measures that are longer or shorter than their meter.
 *
 * @module
 */
import * as abcjs from "abcjs";

/** What kind of problem a place has. */
export type AbcProblemKind =
  | "syntax"
  | "measureLong"
  | "measureShort"
  // Those of the instruments, see instrument-range.ts.
  | "tooHigh"
  | "tooLow"
  // Those of ringtones, see lib/rtttl/problems.ts.
  | "rtttlUnreadable"
  | "rtttlUncommon"
  | "rtttlTempo"
  | "rtttlStructure";

/** How bad a problem is: an error is not read at all, a warning is. */
export type AbcProblemSeverity = "error" | "warning";

/** What a suggested fix does. */
export type AbcFixKind = "remove" | "replace" | "fillRest" | "splitBar";

/** A suggested fix: a part of the text and what to put in its place. */
export type AbcFix = {
  kind: AbcFixKind;
  start: number;
  end: number;
  text: string;
};

/** One place of the text that is not in order. */
export type AbcProblem = {
  kind: AbcProblemKind;
  severity: AbcProblemSeverity;
  /** What would put the place in order, null without a suggestion. */
  fix: AbcFix | null;
  /** Where the place starts in the text. */
  start: number;
  /** Where the place ends in the text. */
  end: number;
  /** The line of the place, counted from 1. */
  line: number;
  /** The column of the place in its line, counted from 1. */
  column: number;
  /** What the notation library says, in its own words - for "syntax". */
  detail: string;
  /** The length of the measure as a fraction, or the text of the place. */
  found: string;
  /**
   * The length the meter asks for as a fraction - for the measure kinds. For
   * a note out of range the number of the instrument in General MIDI.
   */
  expected: string;
};

/** A part of a voice as the notation library hands it out. */
type ParsedElement = {
  el_type: string;
  type?: string;
  duration?: number;
  startChar?: number;
  endChar?: number;
  rest?: { type: string };
  startTriplet?: number;
  tripletMultiplier?: number;
  endTriplet?: boolean;
  startEnding?: string;
  value?: { num: string; den: string }[];
};

/** A meter as the notation library hands it out. */
type ParsedMeter = Pick<ParsedElement, "type" | "value">;

/** A line of the sheet as the notation library hands it out. */
type ParsedLine = {
  staff?: { meter?: ParsedMeter; voices?: ParsedElement[][] }[];
};

/** A measure of the wrong length, with what a fix needs to know. */
type Counted = AbcProblem & {
  /** What the measure lacks, in whole notes - negative if too long. */
  missing: number;
  /** Where the note starts with which the measure is full, -1 for none. */
  fullAt: number;
};

/** A meter: the length of a measure in whole notes and its note value. */
type Meter = { length: number; unit: number };

/** The measure of a voice that is being counted. */
type Counting = {
  meter: Meter | null;
  /** The length of the notes so far, in whole notes. */
  length: number;
  /** Where the first note of the measure starts, -1 without a note. */
  start: number;
  /** Where the last note of the measure ends. */
  end: number;
  /** Whether the measure may not be judged, as with a rest of many bars. */
  free: boolean;
  /** Whether the measure is the first of its voice - it may be a pickup. */
  first: boolean;
  /** Whether a repeat, a double bar or an ending opened the measure. */
  opened: boolean;
  /** What the lengths of a running tuplet are multiplied with. */
  tuplet: number;
  /** Where the note starts with which the measure is full, -1 for none. */
  fullAt: number;
};

/** How a warning of the notation library starts: line and column. */
const WARNING = /^Music Line:(\d+):(\d+): ([\s\S]*)$/;

/** Where a warning repeats the line it is about. */
const WARNING_ECHO = /:\s{2}[\s\S]*$/;

/** A tune in free meter, in a field or inline - its measures have no length. */
const FREE_METER = /(^|\[)M:\s*(none)?\s*(\]|$)/m;

/** A unit note length, in a field or inline, as in "L:1/8". */
const UNIT_LENGTH = /(?:^|\[)L:\s*(\d+)\/(\d+)/gm;

/** The first meter of a tune as a fraction, as in "M:6/8". */
const FIRST_METER = /^M:\s*(\d+)\/(\d+)/m;

/** Below this meter the unit note length is a sixteenth, else an eighth. */
const SHORT_METER = 0.75;

/** The unit note lengths ABC takes without an "L:" field. */
const DEFAULT_UNITS = { short: 16, other: 8 };

/** The finest fraction of the unit note length a rest is suggested in. */
const FINEST_REST = 8;

/** The rest and the bar line a fix writes. */
const REST = "z";
const BAR_LINE = "| ";

/** What separates two lines of the text. */
const LINE_BREAK = "\n";

/** The bar line that only separates two measures. */
const PLAIN_BAR = "bar_thin";

/** Rests that take time but show nothing: the library also fills with them. */
const HIDDEN_RESTS: readonly string[] = ["invisible", "spacer"];

/** The rest over several measures - its measure cannot be counted. */
const MANY_BARS_REST = "multimeasure";

/** The meters written as a sign: "C" is 4/4, "C|" is 2/2. */
const SIGN_METERS: Readonly<Record<string, Meter>> = {
  common_time: { length: 1, unit: 4 },
  cut_time: { length: 1, unit: 2 },
};

/** How far two lengths may differ and still count as the same. */
const TOLERANCE = 1e-6;

/** The shortest note value a length is written in. */
const SMALLEST_UNIT = 64;

/**
 * Finds what is wrong with an ABC text.
 *
 * @param abc - the whole text of a tune
 * @returns the problems in the order of the text - none for a sound tune
 */
export function findAbcProblems(abc: string): AbcProblem[] {
  let problems: AbcProblem[] = [];
  const tune = parsed(abc);
  if (tune) {
    const lines = tune.lines as unknown as ParsedLine[];
    problems = [
      ...syntaxProblems(abc, tune.warnings ?? []),
      ...(FREE_METER.test(abc) ? [] : measureProblems(abc, lines)),
    ].sort((one, other) => one.start - other.start);
  }
  return problems;
}

/**
 * Puts every suggested fix into the text at once.
 *
 * @remarks
 * A split measure may leave a rest that is wrong again - then the next
 * check reports it anew.
 *
 * @param abc - the whole text
 * @param problems - the problems of exactly this text
 * @returns the text with all fixes
 */
export function fixAbcProblems(
  abc: string,
  problems: readonly AbcProblem[],
): string {
  // From the end, so that the places before a fix stay where they are.
  return problems
    .flatMap((problem) => (problem.fix ? [problem.fix] : []))
    .sort((one, other) => other.start - one.start)
    .reduce(
      (text, fix) => text.slice(0, fix.start) + fix.text + text.slice(fix.end),
      abc,
    );
}

/**
 * Reads a text with the notation library.
 *
 * @param abc - the whole text
 * @returns the tune, null for an empty text or one the library gives up on
 */
function parsed(abc: string): abcjs.TuneObject | null {
  let tune: abcjs.TuneObject | null = null;
  if (abc.trim()) {
    try {
      tune = abcjs.parseOnly(abc)[0] ?? null;
    } catch {
      tune = null;
    }
  }
  return tune;
}

/**
 * Turns the warnings of the notation library into problems.
 *
 * @param abc - the whole text
 * @param warnings - the warnings: place, message and the line as HTML
 * @returns one problem per warning with a place
 */
function syntaxProblems(abc: string, warnings: string[]): AbcProblem[] {
  const starts = lineStarts(abc);
  const problems: AbcProblem[] = [];
  for (const warning of warnings) {
    const match = WARNING.exec(warning);
    if (match) {
      const line = Math.min(Number(match[1]), starts.length);
      const column = Number(match[2]);
      const start = Math.min(starts[line - 1] + column - 1, abc.length);
      const end = Math.min(start + 1, abc.length);
      problems.push({
        kind: "syntax",
        severity: "error",
        fix: end > start ? { kind: "remove", start, end, text: "" } : null,
        start,
        end,
        line,
        column,
        detail: match[3].replace(WARNING_ECHO, "").trim(),
        found: "",
        expected: "",
      });
    }
  }
  return problems;
}

/**
 * Counts every measure of every voice against its meter.
 *
 * @remarks
 * A short measure is no problem where music leaves measures open on
 * purpose: the first of a voice (pickup), the last without a bar line, and
 * those beside a repeat, a double bar or an ending.
 *
 * @param abc - the whole text
 * @param lines - the lines of the sheet
 * @returns the measures that are too long or too short
 */
function measureProblems(abc: string, lines: ParsedLine[]): AbcProblem[] {
  const starts = lineStarts(abc);
  const voices = new Map<string, Counting>();
  const problems: AbcProblem[] = [];
  for (const line of lines) {
    (line.staff ?? []).forEach((staff, staffIndex) => {
      (staff.voices ?? []).forEach((elements, voiceIndex) => {
        const key = `${staffIndex}:${voiceIndex}`;
        const counting = voices.get(key) ?? newCounting();
        voices.set(key, counting);
        counting.meter = meterOf(staff.meter) ?? counting.meter;
        for (const element of elements) {
          const problem = count(counting, element);
          if (problem) {
            problems.push(placed(abc, problem, starts));
          }
        }
      });
    });
  }
  for (const counting of voices.values()) {
    // What stands after the last bar line may be short, but not too long.
    const problem = judged(counting, true);
    if (problem) {
      problems.push(placed(abc, problem, starts));
    }
  }
  return problems;
}

/**
 * Takes one element of a voice into the count.
 *
 * @param counting - the measure that is being counted, changed here
 * @param element - a note, a bar line, a meter or anything else
 * @returns the problem of the measure a bar line closes, null without one
 */
function count(counting: Counting, element: ParsedElement): Counted | null {
  let problem: Counted | null = null;
  switch (element.el_type) {
    case "note":
      countNote(counting, element);
      break;
    case "meter":
      counting.meter = meterOf(element) ?? counting.meter;
      break;
    case "bar": {
      const marked =
        element.type !== PLAIN_BAR || element.startEnding !== undefined;
      problem = judged(counting, marked);
      Object.assign(counting, newCounting(), {
        meter: counting.meter,
        first: counting.first && counting.start < 0,
        opened: marked,
      });
      break;
    }
    default:
      break;
  }
  return problem;
}

/**
 * Adds a note or a rest to the measure.
 *
 * @param counting - the measure that is being counted, changed here
 * @param note - the note or rest
 */
function countNote(counting: Counting, note: ParsedElement): void {
  const rest = note.rest?.type ?? "";
  if (note.startTriplet) {
    counting.tuplet = note.tripletMultiplier ?? 1;
  }
  const full =
    counting.meter !== null &&
    Math.abs(counting.length - counting.meter.length) < TOLERANCE;
  if (full && counting.fullAt < 0 && note.startChar !== undefined) {
    counting.fullAt = note.startChar;
  }
  counting.length += (note.duration ?? 0) * counting.tuplet;
  if (note.endTriplet) {
    counting.tuplet = 1;
  }
  if (rest === MANY_BARS_REST) {
    counting.free = true;
  }
  if (!HIDDEN_RESTS.includes(rest) && note.startChar !== undefined) {
    counting.start = counting.start < 0 ? note.startChar : counting.start;
    counting.end = note.endChar ?? note.startChar + 1;
  }
}

/**
 * Compares a counted measure with its meter.
 *
 * @param counting - the measure
 * @param open - whether the measure may be short where it ends
 * @returns the problem, null for a measure that is in order
 */
function judged(counting: Counting, open: boolean): Counted | null {
  let problem: Counted | null = null;
  const { meter } = counting;
  if (meter && counting.start >= 0 && !counting.free) {
    const over = counting.length - meter.length;
    const mayBeShort = open || counting.first || counting.opened;
    let kind: AbcProblemKind | null = null;
    if (over > TOLERANCE) {
      kind = "measureLong";
    } else if (over < -TOLERANCE && !mayBeShort) {
      kind = "measureShort";
    }
    if (kind) {
      const unit = unitFor(counting.length, meter.unit);
      problem = {
        kind,
        severity: "warning",
        fix: null,
        missing: meter.length - counting.length,
        fullAt: counting.fullAt,
        start: counting.start,
        end: counting.end,
        line: 0,
        column: 0,
        detail: "",
        found: `${Math.round(counting.length * unit)}/${unit}`,
        expected: `${Math.round(meter.length * unit)}/${unit}`,
      };
    }
  }
  return problem;
}

/**
 * The note value a length can be written in without a rest.
 *
 * @param length - the length in whole notes
 * @param unit - the note value of the meter, the coarsest to use
 * @returns the note value, e.g. 8 for a length of 7/8
 */
function unitFor(length: number, unit: number): number {
  let fine = unit;
  while (
    fine < SMALLEST_UNIT &&
    Math.abs(length * fine - Math.round(length * fine)) > TOLERANCE
  ) {
    fine *= 2;
  }
  return fine;
}

/**
 * Reads a meter.
 *
 * @param meter - the meter of the notation library, if there is one
 * @returns the meter, null for none or one without a length
 */
function meterOf(meter: ParsedMeter | undefined): Meter | null {
  let result: Meter | null = SIGN_METERS[meter?.type ?? ""] ?? null;
  const parts = meter?.value ?? [];
  if (!result && parts.length > 0) {
    let length = 0;
    let unit = 1;
    for (const part of parts) {
      const beats = part.num
        .split("+")
        .reduce((sum, beat) => sum + Number(beat), 0);
      const value = Number(part.den);
      length += beats / value;
      unit = Math.max(unit, value);
    }
    result = Number.isFinite(length) && length > 0 ? { length, unit } : null;
  }
  return result;
}

/**
 * Gives the problem of a measure its line, its column and its fix.
 *
 * @param abc - the whole text
 * @param counted - the problem with its place, blanks around it included
 * @param starts - where every line of the text starts
 * @returns the problem without the blanks, line and column counted from 1
 */
function placed(abc: string, counted: Counted, starts: number[]): AbcProblem {
  const { missing, fullAt, ...problem } = counted;
  const part = abc.slice(problem.start, problem.end);
  const start = problem.start + part.length - part.trimStart().length;
  const end = start + part.trim().length;
  let line = starts.findIndex((lineStart) => lineStart > start);
  line = line < 0 ? starts.length : line;
  return {
    ...problem,
    start,
    end,
    line,
    column: start - starts[line - 1] + 1,
    fix:
      problem.kind === "measureShort"
        ? restFix(abc, end, missing)
        : barFix(abc, fullAt),
  };
}

/**
 * Suggests the rest that fills a short measure.
 *
 * @param abc - the whole text
 * @param at - where the last note of the measure ends
 * @param missing - what the measure lacks, in whole notes
 * @returns the fix, null if the rest cannot be written plainly
 */
function restFix(abc: string, at: number, missing: number): AbcFix | null {
  const units = missing * unitLengthAt(abc, at);
  let parts = 1;
  while (
    parts < FINEST_REST &&
    Math.abs(units * parts - Math.round(units * parts)) > TOLERANCE
  ) {
    parts *= 2;
  }
  const count = Math.round(units * parts);
  const plain = Math.abs(units * parts - count) <= TOLERANCE && count > 0;
  let length = count === 1 ? "" : String(count);
  if (parts > 1) {
    length = `${count}/${parts}`;
  }
  return plain
    ? { kind: "fillRest", start: at, end: at, text: ` ${REST}${length}` }
    : null;
}

/**
 * Suggests the bar line that ends a long measure where it is full.
 *
 * @param abc - the whole text
 * @param fullAt - where the note starts with which the measure is full
 * @returns the fix, null if no note starts exactly there
 */
function barFix(abc: string, fullAt: number): AbcFix | null {
  let fix: AbcFix | null = null;
  if (fullAt >= 0) {
    const rest = abc.slice(fullAt);
    const at = fullAt + rest.length - rest.trimStart().length;
    fix = { kind: "splitBar", start: at, end: at, text: BAR_LINE };
  }
  return fix;
}

/**
 * Finds how many unit note lengths make a whole note at a place.
 *
 * @param abc - the whole text
 * @param at - the place
 * @returns e.g. 8 for "L:1/8" - without a field what the first meter sets
 */
function unitLengthAt(abc: string, at: number): number {
  const meter = FIRST_METER.exec(abc);
  const short = meter
    ? Number(meter[1]) / Number(meter[2]) < SHORT_METER
    : false;
  let units = short ? DEFAULT_UNITS.short : DEFAULT_UNITS.other;
  for (const field of abc.slice(0, at).matchAll(UNIT_LENGTH)) {
    units = Number(field[2]) / Number(field[1]);
  }
  return units;
}

/**
 * Finds where every line of a text starts.
 *
 * @param abc - the whole text
 * @returns the position of the first character of every line
 */
function lineStarts(abc: string): number[] {
  const starts = [0];
  for (let index = abc.indexOf(LINE_BREAK); index >= 0;) {
    starts.push(index + 1);
    index = abc.indexOf(LINE_BREAK, index + 1);
  }
  return starts;
}

/** A measure before its first note, of a voice that has not started. */
function newCounting(): Counting {
  return {
    meter: null,
    length: 0,
    start: -1,
    end: -1,
    free: false,
    first: true,
    opened: false,
    tuplet: 1,
    fullAt: -1,
  };
}
