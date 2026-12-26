/**
 * The words sung to the notes: reading and writing the syllable of a note
 * in the `w:` lines below its line of music.
 *
 * @remarks
 * The words are dealt out to the notes the way abcjs does it, as that is
 * what the sheet shows. There a sign for a note without a syllable also
 * goes to a rest - a blank syllable never does, so it is written instead
 * where a rest comes in between.
 *
 * @module
 */
import { parseNote } from "./abc-note";
import type { ScoreItem } from "./score-items";

/** What stands below a note, as it is typed. */
export type Syllable = {
  /**
   * The text - or a single "_" where the syllable before is held, "-"
   * where only its hyphen goes on; empty for nothing.
   */
  text: string;
  /** Whether the word goes on with the next syllable. */
  joined: boolean;
};

/** An element of a line of music, as far as the words are concerned. */
type Slot = { item: ScoreItem; kind: "note" | "rest" | "bar" };

/** A piece of a line of words: a syllable, or a sign with what it is for. */
type Word = { sign: ""; syllable: Syllable } | { sign: "_" | "-" | "*" | "|" };

/** A line of music in the text, with the lines of words below it. */
type Line = {
  slots: Slot[];
  /** Where the line of music ends, before its line break. */
  end: number;
  /** The lines of words: where each starts and ends. */
  verses: { start: number; end: number }[];
};

/** Nothing below a note. */
export const NO_SYLLABLE: Syllable = { text: "", joined: false };

/** How a line of words starts. */
const WORDS = "w:";
/** The hyphen between two syllables, the line that holds one on. */
const HYPHEN = "-";
const HOLD = "_";
/** A note without a syllable, and a syllable that is only a blank. */
const SKIP = "*";
const BLANK = "~";
/** Goes on with the next measure. */
const BAR = "|";

/**
 * The pieces of a line of words: signs, or a syllable with the hyphen that
 * ends it.
 */
const PIECE = /([-_*|])|((?:\\.|[^\s\\_*|-])+)(-?)/g;
/** The signs that need a stroke in front of them inside a syllable. */
const SIGNS = /[-_*|~]/g;
const STROKED = /\\(.)/g;
const SPACES = /[\s\\]+/g;

/**
 * Reads the syllable below a note.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param item - the note
 * @param verse - which of the lines of words, from 0
 * @returns the syllable, an empty one if there is none
 */
export function syllableAt(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
  verse: number,
): Syllable {
  const line = lineOf(abc, items, item);
  return syllablesOf(abc, line, verse).get(item.start) ?? NO_SYLLABLE;
}

/**
 * Writes a syllable below a note.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param item - the note
 * @param verse - which of the lines of words, from 0 - missing ones are
 *   added
 * @param syllable - what to write, an empty text for nothing
 * @returns the changed text, and where a place of the old text is in it
 */
export function withSyllable(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
  verse: number,
  syllable: Syllable,
): { abc: string; placeOf: (position: number) => number } {
  const line = lineOf(abc, items, item);
  const syllables = syllablesOf(abc, line, verse);
  const before = syllables.get(item.start) ?? NO_SYLLABLE;
  const same =
    before.text === syllable.text && before.joined === syllable.joined;
  syllables.set(item.start, syllable);
  const lines = line.verses.map(({ start, end }) => abc.slice(start, end));
  while (lines.length <= verse) {
    lines.push(WORDS);
  }
  lines[verse] = wordsText(line.slots, syllables);
  // Lines without words are only kept to count the verses behind them.
  while (lines.at(-1)?.trim() === WORDS) {
    lines.pop();
  }
  const end = line.verses.at(-1)?.end ?? line.end;
  const text = lines.map((words) => `\n${words}`).join("");
  const grown = same ? 0 : text.length - (end - line.end);
  return {
    abc: same ? abc : abc.slice(0, line.end) + text + abc.slice(end),
    placeOf: (position) => (position >= end ? position + grown : position),
  };
}

/**
 * The next note something can be sung to.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param item - where to start
 * @param direction - 1 for the note after it, -1 for the one before, 0 for
 *   the element itself if it is a note, else the one after
 * @returns the note - null at the ends of the voice
 */
export function sungNote(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
  direction: -1 | 0 | 1,
): ScoreItem | null {
  const voice = items.filter((other) => other.voice === item.voice);
  const step = direction || 1;
  let at = voice.indexOf(item) + direction;
  while (voice[at] && kindOf(abc, voice[at]) !== "note") {
    at += step;
  }
  return voice[at] ?? null;
}

/** The line of music an element stands on. */
function lineOf(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
): Line {
  const place = contentOf(abc, item);
  const start = abc.lastIndexOf("\n", place - 1) + 1;
  const end = endOfLine(abc, place);
  const slots = items
    .filter((other) => {
      const at = contentOf(abc, other);
      return other.voice === item.voice && at >= start && at < end;
    })
    .map((own) => ({ item: own, kind: kindOf(abc, own) }));
  const verses: Line["verses"] = [];
  let next = end + 1;
  while (abc.startsWith(WORDS, next)) {
    verses.push({ start: next, end: endOfLine(abc, next) });
    next = endOfLine(abc, next) + 1;
  }
  return { slots, end, verses };
}

/** Deals the words of a verse out to the notes of its line, by their place. */
function syllablesOf(
  abc: string,
  { slots, verses }: Line,
  verse: number,
): Map<number, Syllable> {
  const own = verses[verse];
  const words = own
    ? wordsOf(abc.slice(own.start + WORDS.length, own.end))
    : [];
  const syllables = new Map<number, Syllable>();
  for (const { item, kind } of slots) {
    const [word] = words;
    if (word?.sign === "") {
      if (kind === "note") {
        syllables.set(item.start, word.syllable);
        words.shift();
      }
    } else if (word?.sign === BAR) {
      if (kind === "bar") {
        words.shift();
      }
    } else if (word && kind !== "bar") {
      if (word.sign !== SKIP) {
        syllables.set(item.start, { text: word.sign, joined: false });
      }
      words.shift();
    }
  }
  return syllables;
}

/** Takes a line of words apart. */
function wordsOf(text: string): Word[] {
  return [...text.matchAll(PIECE)].map(([, sign, syllable, hyphen]): Word =>
    sign
      ? { sign: sign as "_" | "-" | "*" | "|" }
      : {
          sign: "",
          syllable: {
            text: syllable.replaceAll(BLANK, " ").replace(STROKED, "$1").trim(),
            joined: hyphen !== "",
          },
        },
  );
}

/** Writes a line of words. */
function wordsText(
  slots: readonly Slot[],
  syllables: ReadonlyMap<number, Syllable>,
): string {
  const last = slots.findLastIndex(
    ({ item }) => syllables.get(item.start)?.text,
  );
  let text = "";
  let rested = false;
  for (const { item, kind } of slots.slice(0, last + 1)) {
    if (kind === "note") {
      text += pieceOf(syllables.get(item.start) ?? NO_SYLLABLE, rested);
      rested = false;
    }
    rested ||= kind === "rest";
  }
  // A sign belongs right behind the syllable it goes on with.
  return `${WORDS} ${text.replace(/ (?=[-_])/g, "").trim()}`.trim();
}

function pieceOf({ text, joined }: Syllable, rested: boolean): string {
  let piece = `${rested ? BLANK : SKIP} `;
  if (text === HOLD || text === HYPHEN) {
    piece = rested ? piece : `${text} `;
  } else if (text) {
    const safe = text
      .replace(SPACES, " ")
      .replace(SIGNS, (sign) => `\\${sign}`)
      .replaceAll(" ", BLANK);
    piece = safe + (joined ? HYPHEN : " ");
  }
  return piece;
}

function kindOf(abc: string, item: ScoreItem): Slot["kind"] {
  const token = parseNote(abc.slice(item.start, item.end));
  let kind: Slot["kind"] = "bar";
  if (item.kind === "note") {
    kind = token && token.kind !== "rest" ? "note" : "rest";
  }
  return kind;
}

/** Where an element starts, without the blanks in front of it. */
function contentOf(abc: string, { start, end }: ScoreItem): number {
  const text = abc.slice(start, end);
  return start + text.length - text.trimStart().length;
}

function endOfLine(abc: string, from: number): number {
  const end = abc.indexOf("\n", from);
  return end < 0 ? abc.length : end;
}
