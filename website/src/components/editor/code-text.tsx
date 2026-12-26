/**
 * A text field as in a code editor: coloured text, line numbers beside it,
 * marks and a list of what is wrong.
 *
 * @module
 */
"use client";

import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { CSSProperties, ReactElement } from "react";
import { ProblemList } from "@/components/editor/problem-list";
import { fixAbcProblems } from "@/lib/editor/abc-problems";
import type {
  AbcFix,
  AbcProblem,
  AbcProblemSeverity,
} from "@/lib/editor/abc-problems";
import type { TextRange } from "@/lib/editor/score-commands";
import { changeEnd, markedLines } from "@/lib/editor/text-marks";
import type {
  MarkedLine,
  SoundingRange,
  TextMark,
} from "@/lib/editor/text-marks";

/** How the text field is shown, as set by the user. */
export type CodeTextView = {
  /** Whether the number of every line stands beside the text. */
  lineNumbers: boolean;
  /** Whether lines that are too long go on below, or the text scrolls. */
  wrapped: boolean;
  /** Whether the parts of the text are coloured by what they are. */
  coloured: boolean;
  /** Whether the text scrolls to what sounds. */
  following: boolean;
};

/** What the text field tells and shows, whatever is written in it. */
export type CodeTextEvents = {
  /** What is wrong with the text, to be underlined and listed. */
  problems: readonly AbcProblem[];
  /** Whether the problems belong to the text as it is right now. */
  problemsFresh: boolean;
  /** The user typed: the new text. */
  onChange: (text: string) => void;
  /** The user chose a fix: the text with it. */
  onFix: (text: string) => void;
  /** The user clicked into the text: the position of the caret. */
  onCaret: (position: number) => void;
};

/** A part of a line and the class that colours it. */
type ColouredPart = { look: string; text: string };

type CodeTextProps = CodeTextView &
  CodeTextEvents & {
    text: string;
    /** What the text field is called. */
    label: string;
    /** The coloured parts of every line - not read if nothing is coloured. */
    lines: readonly (readonly ColouredPart[])[];
    /** Whether the lines stand closer and one with a problem is tinted. */
    dense: boolean;
    /** The parts that sound right now, to be marked. */
    sounding: readonly SoundingRange[];
    /** The parts selected elsewhere, to be marked. */
    selected: readonly TextRange[];
  };

/** What separates two lines of the text. */
const LINE_BREAK = "\n";

/** All layers lie in the same cell of a grid, which grows with the text. */
const CELL = "col-start-1 row-start-1 m-0 min-w-0 font-mono text-sm";

/**
 * Makes every letter a whole number of eighths of a pixel wide. Browsers
 * round the width of each coloured part, which would add up in a long line
 * until the layers part.
 */
const LETTER_SPACING = "calc(round(up, 1ch, 0.125px) - 1ch)";

/** How every layer breaks the lines - the same, or they part. */
const WRAPPED = "whitespace-pre-wrap wrap-anywhere";
const UNWRAPPED = "whitespace-pre";

/** The look of the marks. */
const SOUNDING_LOOK = "bg-accent/30 rounded-sm";
const SELECTED_LOOK = "outline-accent rounded-sm outline-1";

/** The room around the text, in rem. */
const PADDING = 0.5;

/** The room around the numbers, in rem. */
const NUMBER_PADDING = 1;

/** No problems to mark. */
const NO_PROBLEMS: readonly AbcProblem[] = [];

/** Keeps an empty line as high as the others. */
const LINE_END = "\u200b";

/** What is underlined where a problem has no letters of its own. */
const UNDERLINED_BLANK = "\u00a0";

/**
 * A text field between a layer with the colours and one with the numbers
 * and marks, and the list of what is wrong below.
 *
 * @remarks
 * Only the frame around the layers scrolls, so they never part. The upper
 * layer has the text once more, unseen: thus a number stands beside the
 * first row of its line and a mark over its letters, wherever lines wrap.
 */
export function CodeText({
  text,
  label,
  lines,
  dense,
  lineNumbers,
  wrapped,
  coloured,
  following,
  sounding,
  selected,
  problems,
  problemsFresh,
  onChange,
  onFix,
  onCaret,
}: CodeTextProps): ReactElement {
  const frameRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  /** The text as the user last typed it here. */
  const typedRef = useRef(text);
  // Marks of an older text would stand at the wrong places.
  const marked = problemsFresh ? problems : NO_PROBLEMS;
  const severities = useMemo(() => lineSeverities(marked), [marked]);
  const rows = useMemo(
    () =>
      markedLines(text, [
        ...sounding.map((range): TextMark => ({
          ...range,
          look: SOUNDING_LOOK,
          sounds: true,
        })),
        ...selected.map((range): TextMark => ({
          ...range,
          look: SELECTED_LOOK,
        })),
        ...marked.map(({ start, end, severity }): TextMark => ({
          start,
          end,
          look: `abc-problem-${severity} abc-problem-wave`,
          problem: true,
        })),
      ]),
    [text, sounding, selected, marked],
  );
  const gutter = lineNumbers
    ? `calc(${String(rows.length).length}ch + ${NUMBER_PADDING}rem)`
    : "0rem";
  const type = `${CELL} ${dense ? "leading-5" : "leading-6"} ${
    wrapped ? WRAPPED : UNWRAPPED
  }`;
  const room: CSSProperties = {
    letterSpacing: LETTER_SPACING,
    padding: `${PADDING}rem`,
    paddingLeft: `calc(${gutter} + ${PADDING}rem)`,
  };

  // A text that changed without typing (undo, a fix, a tool) would leave
  // the caret at its end - it belongs where the change is.
  useLayoutEffect(() => {
    const field = textRef.current;
    if (field && text !== typedRef.current) {
      if (document.activeElement === field) {
        const at = changeEnd(typedRef.current, text);
        field.setSelectionRange(at, at);
      }
      typedRef.current = text;
    }
  }, [text]);

  useEffect(() => {
    if (following) {
      bringIntoView(frameRef.current, "[data-leading]");
    }
  }, [sounding, following]);

  /** Puts the fix of a problem into the text. */
  function applyFix(fix: AbcFix): void {
    onFix(text.slice(0, fix.start) + fix.text + text.slice(fix.end));
  }

  /** Selects a problem in the text and brings it into view. */
  function showProblem(problem: AbcProblem): void {
    const field = textRef.current;
    if (field) {
      field.focus({ preventScroll: true });
      field.setSelectionRange(problem.start, problem.end);
      bringIntoView(frameRef.current, `[data-problem="${problem.start}"]`);
      onCaret(problem.start);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1">
      <div
        ref={frameRef}
        dir="ltr"
        className="border-line focus-within:border-accent bg-paper isolate min-h-0 flex-1 overflow-auto rounded-md border font-mono text-sm"
        style={{ scrollPaddingLeft: `calc(${gutter} + ${PADDING}rem)` }}
      >
        <div className={`grid min-h-full ${wrapped ? "" : "w-max min-w-full"}`}>
          {coloured ? (
            <pre aria-hidden="true" className={type} style={room}>
              {lines.map((parts, row) => (
                <ColourLine key={row} parts={parts} />
              ))}
            </pre>
          ) : null}
          <textarea
            ref={textRef}
            value={text}
            wrap={wrapped ? "soft" : "off"}
            spellCheck={false}
            aria-label={label}
            data-abc-text=""
            onChange={(event) => {
              typedRef.current = event.target.value;
              onChange(event.target.value);
            }}
            onClick={(event) => onCaret(event.currentTarget.selectionStart)}
            className={`${type} caret-ink relative h-full w-full resize-none overflow-hidden bg-transparent outline-none ${
              coloured ? "text-transparent" : ""
            }`}
            style={room}
          />
          {lineNumbers ? (
            <div
              aria-hidden="true"
              className="border-line bg-paper pointer-events-none sticky left-0 col-start-1 row-start-1 justify-self-start border-r"
              style={{ width: gutter }}
            />
          ) : null}
          <div
            aria-hidden="true"
            className={`${type} pointer-events-none relative`}
            style={{
              letterSpacing: LETTER_SPACING,
              paddingBlock: `${PADDING}rem`,
            }}
          >
            {rows.map((row, index) => (
              <Row
                key={index}
                row={row}
                number={index + 1}
                gutter={lineNumbers ? gutter : null}
                severity={severities.get(index + 1) ?? null}
                tinted={dense}
              />
            ))}
          </div>
        </div>
      </div>
      {problems.length > 0 ? (
        <ProblemList
          problems={problems}
          fresh={problemsFresh}
          onPick={showProblem}
          onFix={applyFix}
          onFixAll={() => onFix(fixAbcProblems(text, problems))}
        />
      ) : null}
    </div>
  );
}

type ColourLineProps = {
  /** The parts of one line of the text. */
  parts: readonly ColouredPart[];
};

/**
 * One coloured line of the text.
 *
 * @remarks
 * Drawn anew only if its parts changed: while the user types, all other
 * lines stay as they are, which keeps typing quick in a long tune.
 */
const ColourLine = memo(function ColourLine({
  parts,
}: ColourLineProps): ReactElement {
  return (
    <span>
      {parts.map((part, column) =>
        part.look ? (
          <span key={column} className={part.look}>
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
      {LINE_BREAK}
    </span>
  );
}, sameWhenWritten);

type RowProps = {
  /** The line, cut wherever a mark starts or ends. */
  row: MarkedLine;
  /** The number of the line, from 1. */
  number: number;
  /** The width of the numbers, null if they are not shown. */
  gutter: string | null;
  /** The worst problem of the line, null for none. */
  severity: AbcProblemSeverity | null;
  /** Whether a line with a problem is tinted. */
  tinted: boolean;
};

/** One line of the upper layer: its number, and its text unseen. */
const Row = memo(function Row({
  row,
  number,
  gutter,
  severity,
  tinted,
}: RowProps): ReactElement {
  const colour = severity ? `abc-problem-${severity}` : "";
  return (
    <div className="flex">
      {gutter === null ? null : (
        <span
          className={`border-line bg-paper sticky left-0 z-10 shrink-0 border-r px-2 text-right whitespace-pre ${colour} ${
            severity ? "abc-problem-text font-bold" : "text-ink-soft/70"
          }`}
          style={{ width: gutter }}
        >
          {number}
        </span>
      )}
      <span
        className={`min-w-0 flex-1 px-2 text-transparent ${
          severity && tinted ? `${colour} abc-problem-band` : ""
        }`}
      >
        {row.map((piece, index) => (
          <span
            key={index}
            className={`${piece.look} ${piece.text === "" ? "absolute" : ""}`}
            data-sounding={piece.sounds ? "" : undefined}
            data-leading={piece.leads ? "" : undefined}
            data-problem={piece.problem ? piece.start : undefined}
          >
            {piece.text || (piece.look ? UNDERLINED_BLANK : "")}
          </span>
        ))}
        {LINE_END}
      </span>
    </div>
  );
}, sameWhenWritten);

/** Whether the properties of a line say the same as before. */
function sameWhenWritten(before: object, after: object): boolean {
  return JSON.stringify(before) === JSON.stringify(after);
}

/**
 * Scrolls the frame so that a mark is seen, unless it is in view already.
 *
 * @param frame - what scrolls
 * @param selector - finds the mark
 */
function bringIntoView(frame: HTMLElement | null, selector: string): void {
  const mark = frame?.querySelector<HTMLElement>(selector);
  if (frame && mark) {
    const place = mark.getBoundingClientRect();
    const view = frame.getBoundingClientRect();
    const left =
      view.left + parseFloat(getComputedStyle(frame).scrollPaddingLeft);
    if (place.top < view.top || place.bottom > view.bottom) {
      frame.scrollTop +=
        (place.top + place.bottom - view.top - view.bottom) / 2;
    }
    if (place.left < left || place.right > view.right) {
      frame.scrollLeft += (place.left + place.right - left - view.right) / 2;
    }
  }
}

/**
 * Finds the lines with a problem.
 *
 * @param problems - the problems of the text
 * @returns the worst severity of every such line, by its number from 1
 */
function lineSeverities(
  problems: readonly AbcProblem[],
): Map<number, AbcProblemSeverity> {
  const severities = new Map<number, AbcProblemSeverity>();
  for (const problem of problems) {
    if (severities.get(problem.line) !== "error") {
      severities.set(problem.line, problem.severity);
    }
  }
  return severities;
}
