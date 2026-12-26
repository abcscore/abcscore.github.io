/**
 * What the note editor can do to a tune: every command changes the ABC text
 * at the selected element and says what to select afterwards.
 *
 * @module
 */
import { measureRest, unitLength } from "./abc-fields";
import type { JumpSign } from "../jump-signs";
import type { Fraction, NotePitch, NoteToken } from "./abc-note";
import {
  asNote,
  asRest,
  divided,
  dotToggled,
  formatLength,
  formatNote,
  nearestStep,
  parseNote,
  shifted,
  withAccidental,
  withPitch,
  withTieToggled,
} from "./abc-note";
import { chordSymbolAt, withChordSymbol } from "./chord-symbols";
import type { Mark, Span } from "./marks";
import { withJumpToggled, withMarkToggled } from "./marks";

/** A stretch of the ABC text, the end not included. */
export type TextRange = {
  start: number;
  end: number;
};

/** A changed tune. */
export type Edit = {
  abc: string;
  /** A place inside the element to select next. */
  cursor: number;
};

/** Something the user wants done to the selected element. */
export type Command =
  /** Move the note up or down the staff. */
  | { kind: "pitch"; steps: number }
  /** Write a note: over a rest, behind a note, or into it as a chord. */
  | { kind: "letter"; letter: string; chord: boolean; near: number | null }
  /** The same for a pitch that is known, as from a MIDI keyboard. */
  | { kind: "note"; pitch: NotePitch; chord: boolean }
  /** Set the note value, as a fraction of a whole note. */
  | { kind: "length"; value: Fraction }
  | { kind: "dot" }
  | { kind: "accidental"; accidental: string }
  /** Turn a note into a rest - or put a rest behind a rest. */
  | { kind: "rest" }
  | { kind: "tie" }
  /** Join the note with the next one under a beam, or part them. */
  | { kind: "beam" }
  /** Put a sign at the note, or take it away. */
  | { kind: "mark"; mark: Mark }
  /** Put a sign like "Fine" at the note or the bar line. */
  | { kind: "jump"; sign: JumpSign }
  /** Put a chord symbol above the note, or take it away. */
  | { kind: "chordSymbol"; symbol: string }
  /** Put a sign from the first to the last selected note. */
  | { kind: "span"; span: Span }
  /** Put a bar line behind the element. */
  | { kind: "bar" }
  /** Put a measure of rest behind a bar line. */
  | { kind: "measure" }
  | { kind: "delete" };

/** The pitch a first note is written close to: the middle of the staff. */
export const MIDDLE_STEP = 6;
/** The note value of a note written where nothing gives one. */
const QUARTER: Fraction = { numerator: 1, denominator: 4 };
/** The bar line that ends a tune. */
const FINAL_BAR = "|]";
/** A token with nothing around it. */
const EMPTY_TOKEN: NoteToken = {
  prefix: "",
  kind: "note",
  pitches: [],
  rest: "",
  length: { numerator: 1, denominator: 1 },
  suffix: "",
};

/**
 * Carries out a command on the selected element.
 *
 * @param abc - the ABC text of one tune
 * @param range - where the selected element stands in it
 * @param command - what to do
 * @returns the changed tune - null if the command does not fit the element
 */
export function runCommand(
  abc: string,
  range: TextRange,
  command: Command,
): Edit | null {
  const text = abc.slice(range.start, range.end);
  const token = parseNote(text);
  const sounding = token !== null && token.kind !== "rest";
  let edit: Edit | null = null;
  switch (command.kind) {
    case "pitch":
      edit = sounding
        ? rewritten(abc, range, shifted(token, command.steps))
        : null;
      break;
    case "letter":
      edit = written(abc, range, token, command);
      break;
    case "note":
      edit = noteWritten(abc, range, token, command.pitch, command.chord);
      break;
    case "length":
      edit = token
        ? rewritten(abc, range, {
            ...token,
            length: divided(command.value, unitLength(abc)),
          })
        : null;
      break;
    case "dot":
      edit = token
        ? rewritten(abc, range, { ...token, length: dotToggled(token.length) })
        : null;
      break;
    case "accidental":
      edit = sounding
        ? rewritten(abc, range, withAccidental(token, command.accidental))
        : null;
      break;
    case "rest":
      edit = sounding
        ? rewritten(abc, range, asRest(token))
        : inserted(abc, range, `z${lengthLike(abc, token)}`);
      break;
    case "tie":
      edit = sounding ? rewritten(abc, range, withTieToggled(token)) : null;
      break;
    case "mark":
      edit = token
        ? rewritten(abc, range, withMarkToggled(token, command.mark))
        : null;
      break;
    case "jump":
      edit = {
        abc: spliced(
          abc,
          range.start,
          range.end,
          withJumpToggled(text, command.sign),
        ),
        cursor: range.start,
      };
      break;
    case "chordSymbol":
      edit = token
        ? withChordSymbol(
            abc,
            range,
            chordSymbolAt(abc, range) === command.symbol ? "" : command.symbol,
          )
        : null;
      break;
    case "span":
      // One element alone spans nothing: see withSpanToggled().
      break;
    case "beam":
      edit = token ? beamed(abc, range, text) : null;
      break;
    case "bar":
      edit = inserted(abc, range, "|");
      break;
    case "measure":
      edit = withMeasure(abc, range, text);
      break;
    case "delete":
      edit = removed(abc, range, text);
      break;
  }
  return edit;
}

/**
 * The pitch of the element at a place, to write the next note close to.
 *
 * @param abc - the ABC text of one tune
 * @param range - where the element stands
 * @returns the highest pitch in staff steps - null for a rest or bar line
 */
export function pitchAt(abc: string, range: TextRange): number | null {
  const token = parseNote(abc.slice(range.start, range.end));
  return token?.pitches.at(-1)?.step ?? null;
}

/**
 * Whether the element at a place is a rest.
 *
 * @param abc - the ABC text of one tune
 * @param range - where the element stands
 * @returns false for notes, chords and bar lines
 */
export function restAt(abc: string, range: TextRange): boolean {
  return parseNote(abc.slice(range.start, range.end))?.kind === "rest";
}

/** A letter was typed: what that does depends on the selected element. */
function written(
  abc: string,
  range: TextRange,
  token: NoteToken | null,
  command: { letter: string; chord: boolean; near: number | null },
): Edit {
  const own = token?.pitches.at(-1)?.step ?? null;
  const step = nearestStep(command.letter, own ?? command.near ?? MIDDLE_STEP);
  return noteWritten(
    abc,
    range,
    token,
    { step, accidental: "" },
    command.chord,
  );
}

/** Writes a note: over a rest, behind a note, or into it as a chord. */
function noteWritten(
  abc: string,
  range: TextRange,
  token: NoteToken | null,
  { step, accidental }: NotePitch,
  chord: boolean,
): Edit {
  let edit: Edit;
  if (token && chord) {
    edit = rewritten(abc, range, withPitch(token, step, accidental));
  } else if (token?.kind === "rest") {
    edit = rewritten(abc, range, asNote(token, step, accidental));
  } else {
    const note = formatNote(asNote(EMPTY_TOKEN, step, accidental));
    edit = inserted(abc, range, `${note}${lengthLike(abc, token)}`);
  }
  return edit;
}

/** The length to write behind a new note: that of the token, or a quarter. */
function lengthLike(abc: string, token: NoteToken | null): string {
  return formatLength(token?.length ?? divided(QUARTER, unitLength(abc)));
}

/** Replaces the selected element by a changed token. */
function rewritten(abc: string, range: TextRange, token: NoteToken): Edit {
  return {
    abc: spliced(abc, range.start, range.end, formatNote(token)),
    cursor: range.start + token.prefix.length,
  };
}

/** Puts new text behind the selected element, parted by a space. */
function inserted(abc: string, range: TextRange, text: string): Edit {
  const at = contentEnd(abc, range);
  const gap = /\s/.test(abc[at] ?? "") ? "" : " ";
  return {
    abc: spliced(abc, at, at, ` ${text}${gap}`),
    cursor: at + 1,
  };
}

/** Joins the element with the next one under a beam, or parts them. */
function beamed(abc: string, range: TextRange, text: string): Edit | null {
  const at = contentEnd(abc, range);
  const gap = /^[ \t]*/.exec(abc.slice(at))?.[0] ?? "";
  const cursor = range.start + (text.length - text.trimStart().length);
  return {
    abc: spliced(abc, at, at + gap.length, gap ? "" : " "),
    cursor,
  };
}

/** Puts a measure of rest behind a bar line - or in front of the last one. */
function withMeasure(abc: string, range: TextRange, text: string): Edit {
  const rest = measureRest(abc);
  const bar = text.trim();
  const start = range.start + (text.length - text.trimStart().length);
  let edit: Edit;
  if (bar === FINAL_BAR) {
    edit = {
      abc: spliced(abc, start, start + bar.length, `| ${rest} ${FINAL_BAR}`),
      cursor: start + 2,
    };
  } else if (parseNote(text)) {
    const behind = inserted(abc, range, `| ${rest}`);
    edit = { abc: behind.abc, cursor: behind.cursor + 2 };
  } else {
    const behind = inserted(abc, range, `${rest} |`);
    edit = behind;
  }
  return edit;
}

/** Takes the selected element out of the text. */
function removed(abc: string, range: TextRange, text: string): Edit {
  const lead = /^\s*/.exec(text)?.[0] ?? "";
  const trail = /\s*$/.exec(text.slice(lead.length))?.[0] ?? "";
  const both = `${lead}${trail}`;
  const parted = /\s/.test(abc[range.start - 1] ?? " ");
  let gap = parted ? "" : " ";
  if (both.includes("\n") || both === "") {
    gap = both;
  }
  return {
    abc: spliced(abc, range.start, range.end, gap),
    cursor: range.start + gap.length,
  };
}

/** Where the element ends, not counting the space behind it. */
function contentEnd(abc: string, range: TextRange): number {
  const text = abc.slice(range.start, range.end);
  return range.start + text.trimEnd().length;
}

function spliced(
  abc: string,
  start: number,
  end: number,
  text: string,
): string {
  return `${abc.slice(0, start)}${text}${abc.slice(end)}`;
}
