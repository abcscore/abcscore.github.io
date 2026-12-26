/**
 * Where marks stand in a text: every line cut into pieces wherever a mark
 * starts or ends, so an editor can draw them.
 *
 * @module
 */
import type { TextRange } from "./score-commands";

/** A part of the text to be marked. */
export type TextMark = TextRange & {
  /** The classes that give the mark its look. */
  look: string;
  /** Whether the mark shows what sounds. */
  sounds?: boolean;
  /** Whether the text is to follow this mark. */
  leads?: boolean;
  /** Whether the mark shows a problem. */
  problem?: boolean;
};

/** A part of the text that sounds right now. */
export type SoundingRange = TextRange & {
  /** Whether it belongs to the voice that text and sheet follow. */
  leads: boolean;
};

/** A piece of a line with the looks of all marks on it. */
export type MarkedPiece = {
  /** Where the piece starts in the whole text. */
  start: number;
  /** Its letters - none for a mark at a place without any. */
  text: string;
  look: string;
  sounds: boolean;
  leads: boolean;
  /** Whether a problem starts here. */
  problem: boolean;
};

/** A line as pieces that joined give its text. */
export type MarkedLine = readonly MarkedPiece[];

/** What separates two lines of the text. */
const LINE_BREAK = "\n";

/**
 * Cuts the lines of a text wherever a mark starts or ends.
 *
 * @remarks
 * A mark is shown without the blanks around it and up to the end of its
 * first line. One that has no letters gets an empty piece.
 *
 * @param text - the whole text
 * @param marks - the marks, in any order
 * @returns one entry for every line, empty for one without letters or marks
 */
export function markedLines(
  text: string,
  marks: readonly TextMark[],
): MarkedLine[] {
  const placed = marks.map((mark) => ({ ...mark, ...shownPart(text, mark) }));
  let from = 0;
  return text.split(LINE_BREAK).map((line) => {
    const start = from;
    const end = start + line.length;
    from = end + LINE_BREAK.length;
    const own = placed.filter(
      (mark) => mark.start >= start && mark.start <= end,
    );
    return piecesOf(line, start, own);
  });
}

/**
 * Finds where a change of a text ends.
 *
 * @param before - the text before the change
 * @param after - the text after it
 * @returns the place in the new text behind what is new
 */
export function changeEnd(before: string, after: string): number {
  const shorter = Math.min(before.length, after.length);
  let same = 0;
  while (same < shorter && before[same] === after[same]) {
    same++;
  }
  let tail = 0;
  while (
    tail < shorter - same &&
    before[before.length - 1 - tail] === after[after.length - 1 - tail]
  ) {
    tail++;
  }
  return after.length - tail;
}

/** The part of a mark that is shown. */
function shownPart(text: string, range: TextRange): TextRange {
  const part = text.slice(range.start, range.end);
  const start = range.start + part.length - part.trimStart().length;
  const first = part.trim().split(LINE_BREAK)[0].trimEnd();
  // Nothing but blanks: the first of them, if it is no line break.
  const blank = first === "" && part !== "" && part[0] !== LINE_BREAK;
  return first === ""
    ? { start: range.start, end: range.start + (blank ? 1 : 0) }
    : { start, end: start + first.length };
}

/** Cuts one line. */
function piecesOf(
  line: string,
  offset: number,
  marks: readonly TextMark[],
): MarkedPiece[] {
  const end = offset + line.length;
  const cuts = marks.flatMap((mark) => [mark.start, mark.end]);
  const starts = [...new Set([offset, ...cuts])].sort(
    (one, other) => one - other,
  );
  const pieces = starts
    .filter((start) => start < end)
    .map((start, index) => ({
      start,
      text: line.slice(start - offset, (starts[index + 1] ?? end) - offset),
      ...looksOf(
        marks.filter((mark) => mark.start <= start && start < mark.end),
        start,
      ),
    }));
  const empty = marks
    .filter((mark) => mark.start === mark.end)
    .map((mark) => ({
      start: mark.start,
      text: "",
      ...looksOf([mark], mark.start),
    }));
  // An empty piece comes before the letters that start at its place.
  return [...empty, ...pieces].sort((one, other) => one.start - other.start);
}

/** Joins the looks of all marks on one piece. */
function looksOf(
  marks: readonly TextMark[],
  start: number,
): Pick<MarkedPiece, "look" | "sounds" | "leads" | "problem"> {
  return {
    look: marks.map((mark) => mark.look).join(" "),
    sounds: marks.some((mark) => mark.sounds),
    leads: marks.some((mark) => mark.leads),
    problem: marks.some((mark) => mark.problem && mark.start === start),
  };
}
