/**
 * Several selected elements at once: which they are, and commands that go
 * to all of them.
 *
 * @module
 */
import { parseNote, withGraces } from "./abc-note";
import { hasMark, isDynamic } from "./marks";
import type { Command, TextRange } from "./score-commands";
import { runCommand } from "./score-commands";
import type { ScoreItem } from "./score-items";
import { itemAt } from "./score-items";

/** Where the selected elements are: one, or all from one to the other. */
export type Selection = {
  /** A place in the element that moves when the selection grows. */
  cursor: number;
  /** A place in the element at the other end - null for only one. */
  anchor: number | null;
};

/** A changed tune with what is selected in it. */
export type SelectionEdit = Selection & { abc: string };

/** The commands that go to every selected element. */
const FOR_ALL: readonly Command["kind"][] = [
  "pitch",
  "length",
  "dot",
  "accidental",
  "rest",
  "tie",
  "beam",
  "mark",
  "delete",
];

/** The commands that join an element with the next one. */
const JOINING: readonly Command["kind"][] = ["tie", "beam"];

/** How much longer a dot makes a note: a length with it divides by this. */
const DOTTED = 3;

const LINE_BREAKS = /\s*\n\s*/g;

/**
 * The selected elements.
 *
 * @param items - everything selectable of the sheet
 * @param selection - where they are, null for nothing
 * @returns the elements in reading order, all of the voice of the cursor
 */
export function selectedItems(
  items: readonly ScoreItem[],
  selection: Selection | null,
): ScoreItem[] {
  const last = itemAt(items, selection?.cursor ?? null);
  const voice = items.filter((item) => item.voice === last?.voice);
  const from = itemAt(voice, selection?.anchor ?? null) ?? last;
  const ends = [from, last].map((item) => (item ? voice.indexOf(item) : -1));
  return last ? voice.slice(Math.min(...ends), Math.max(...ends) + 1) : [];
}

/** Whether a command goes to all selected elements, not just to the last. */
export function isForAll(command: Command): boolean {
  return FOR_ALL.includes(command.kind);
}

/**
 * Carries out a command on several elements.
 *
 * @remarks
 * What can be switched on and off - dots, accidentals, ties and beams - is
 * switched on everywhere, unless all elements have it already. How loud it
 * is stands at the first one alone.
 *
 * @param abc - the ABC text of one tune
 * @param items - the selected elements in reading order, at least two
 * @param command - one that goes to all
 * @returns the changed tune with the same elements selected - null if the
 *   command fits none of them
 */
export function runOnAll(
  abc: string,
  items: readonly ScoreItem[],
  command: Command,
): SelectionEdit | null {
  const notes = items.filter((item) => item.kind === "note");
  const inner =
    command.kind === "rest"
      ? notes.filter(sounds)
      : command.kind === "mark" && isDynamic(command.mark)
        ? notes.slice(0, 1)
        : notes;
  // The last one has nothing selected behind it to be joined with.
  const fitting = JOINING.includes(command.kind) ? inner.slice(0, -1) : inner;
  const without = fitting.filter((item) => !hasIt(abc, item, command));
  const wanted = without.length > 0 ? without : fitting;
  const targets = command.kind === "delete" ? items : wanted;
  let next = abc;
  let cursor = items[items.length - 1].start;
  let anchor = items[0].start;
  // From the end on, so that the places in front of a change stay right.
  for (const item of [...targets].reverse()) {
    const edit = runCommand(next, item, command);
    if (edit && command.kind === "pitch") {
      const text = withMovedGraces(edit.abc, item, command.steps);
      edit.cursor += text.length - edit.abc.length;
      edit.abc = text;
    }
    if (edit) {
      const grown = edit.abc.length - next.length;
      next = edit.abc;
      anchor = item === items[0] ? edit.cursor : anchor;
      cursor = item === items[items.length - 1] ? edit.cursor : cursor + grown;
    }
  }
  const edited = { abc: next, cursor, anchor };
  return next === abc
    ? null
    : command.kind === "delete"
      ? { ...edited, cursor: anchor, anchor: null }
      : edited;

  function sounds(item: ScoreItem): boolean {
    return parseNote(textOf(abc, item))?.kind !== "rest";
  }
}

/**
 * The text of several elements, to be written somewhere else.
 *
 * @param abc - the ABC text of one tune
 * @param items - the elements in reading order
 * @returns their text on one line, without what stands between them, such
 *   as the lines of another voice
 */
export function textOfItems(abc: string, items: readonly TextRange[]): string {
  return items
    .map(
      (item, index) =>
        (index > 0 && items[index - 1].end !== item.start ? " " : "") +
        textOf(abc, item),
    )
    .join("")
    .replace(LINE_BREAKS, " ")
    .trim();
}

/** Moves the grace notes of an element, which follow their note. */
function withMovedGraces(abc: string, item: TextRange, steps: number): string {
  const rest = abc.slice(item.start);
  const token = parseNote(rest);
  const prefix = token
    ? withGraces(token, ({ step }) => ({ accidental: "", step: step + steps }))
        .prefix
    : "";
  return token
    ? abc.slice(0, item.start) + prefix + rest.slice(token.prefix.length)
    : abc;
}

/** Whether an element has already what a command would switch on. */
function hasIt(abc: string, item: ScoreItem, command: Command): boolean {
  const text = textOf(abc, item);
  const token = parseNote(text);
  let has = false;
  if (command.kind === "dot") {
    has = token !== null && token.length.numerator % DOTTED === 0;
  } else if (command.kind === "accidental") {
    has =
      token?.pitches.every(
        ({ accidental }) => accidental === command.accidental,
      ) ?? false;
  } else if (command.kind === "tie") {
    has = token?.suffix.startsWith("-") ?? false;
  } else if (command.kind === "mark") {
    has = token !== null && hasMark(token, command.mark);
  } else if (command.kind === "beam") {
    has = text === text.trimEnd() && !/\s/.test(abc[item.end] ?? " ");
  }
  return has;
}

function textOf(abc: string, { start, end }: TextRange): string {
  return abc.slice(start, end);
}
