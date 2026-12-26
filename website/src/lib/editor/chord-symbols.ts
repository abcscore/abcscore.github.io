/**
 * The chord symbols above the notes: reading and writing one, and
 * suggesting them for a whole melody.
 *
 * @module
 */
import { jumpSignOf } from "../jump-signs";
import { formatNote, parseNote } from "./abc-note";
import type { Chord } from "./harmony";
import {
  CHORD_SYMBOL,
  chordAbove,
  likelyChord,
  melodyOf,
  modeOf,
  nameOf,
  scaleOf,
} from "./harmony";
import { piecesOf } from "./marks";
import type { Edit, TextRange } from "./score-commands";
import type { ScoreItem } from "./score-items";

/** A text above a note that has no place of its own, as chords are written. */
const SYMBOL = /^"([^"^_<>@][^"]*)"$/;

/** What would end the text or put it elsewhere. */
const UNFIT = /^[\^_<>@\s]+|"/g;

/** The German name of the note B, as the root or the bass of a chord. */
const GERMAN_B = /(^|\/)[Hh]/g;

/** How much shorter a pickup is than a full measure, at least. */
const PICKUP = 0.95;

/**
 * The chord symbol above a note.
 *
 * @param abc - the ABC text of one tune
 * @param range - where the note stands
 * @returns the symbol - empty if there is none
 */
export function chordSymbolAt(abc: string, range: TextRange): string {
  const token = parseNote(abc.slice(range.start, range.end));
  const piece = piecesOf(token?.prefix ?? "").find(isSymbol);
  return SYMBOL.exec(piece ?? "")?.[1] ?? "";
}

/**
 * Writes a chord symbol above a note, in place of the one there is.
 *
 * @param abc - the ABC text of one tune
 * @param range - where the note stands
 * @param symbol - the symbol, empty to take it away
 * @returns the changed tune - null for a bar line, which has none
 */
export function withChordSymbol(
  abc: string,
  range: TextRange,
  symbol: string,
): Edit | null {
  const token = parseNote(abc.slice(range.start, range.end));
  let edit: Edit | null = null;
  if (token) {
    const lead = /^\s*/.exec(token.prefix)?.[0] ?? "";
    const kept = piecesOf(token.prefix.slice(lead.length))
      .filter((piece) => !isSymbol(piece))
      .join("");
    const prefix = `${lead}${symbol && `"${symbol}"`}${kept}`;
    edit = {
      abc:
        abc.slice(0, range.start) +
        formatNote({ ...token, prefix }) +
        abc.slice(range.end),
      cursor: range.start + prefix.length,
    };
  }
  return edit;
}

/**
 * Makes a chord symbol of what was typed.
 *
 * @param typed - e.g. `am`, `F#7` or the German `Hm`
 * @returns the symbol as ABC knows it, e.g. `Am` - other words as they are
 */
export function typedSymbol(typed: string): string {
  const text = typed.replace(UNFIT, "").trim();
  const english = text.replace(GERMAN_B, "$1B");
  const symbol = english.charAt(0).toUpperCase() + english.slice(1);
  return CHORD_SYMBOL.test(symbol) ? symbol : text;
}

/**
 * Suggests chords for a melody: one for every measure where another one
 * fits better than before.
 *
 * @remarks
 * Measures that have chord symbols keep them, a pickup gets none.
 *
 * @param abc - the ABC text of one tune
 * @param items - everything selectable of the sheet
 * @param cursor - a place in the melody - null takes the first voice
 * @returns the ABC text with the chord symbols
 */
export function withSuggestedChords(
  abc: string,
  items: readonly ScoreItem[],
  cursor: number | null,
): string {
  const { voice, measures } = melodyOf(abc, items, cursor);
  const mode = modeOf(abc, voice[0]?.key ?? {});
  const lengths = measures.map((steps) =>
    steps.reduce((sum, { token }) => {
      const { numerator = 0, denominator = 1 } = token?.length ?? {};
      return sum + numerator / denominator;
    }, 0),
  );
  const pickup = lengths.length > 1 && lengths[0] < lengths[1] * PICKUP;
  const places: { item: ScoreItem; symbol: string }[] = [];
  let before: Chord | null = null;
  measures.forEach((steps, index) => {
    const written = steps
      .map(({ token }) => chordAbove(token))
      .filter((chord) => chord !== null);
    const silent = steps.every(({ sound }) => sound === null);
    if (written.length > 0) {
      before = written.at(-1) ?? before;
    } else if (!silent && !(pickup && index === 0)) {
      const outer = index === Number(pickup) || index === measures.length - 1;
      const [{ item }] = steps;
      const chord = likelyChord(steps, scaleOf(item.key, mode), outer);
      if (before === null || nameOf(chord) !== nameOf(before)) {
        places.push({ item, symbol: nameOf(chord) });
      }
      before = chord;
    }
  });
  // From the end on, so that the places in front stay where they are.
  return places.reduceRight(
    (text, { item, symbol }) =>
      withChordSymbol(text, item, symbol)?.abc ?? text,
    abc,
  );
}

/** Whether a piece in front of a note is a chord symbol or meant as one. */
function isSymbol(piece: string): boolean {
  const text = SYMBOL.exec(piece)?.[1];
  return text !== undefined && jumpSignOf(text) === null;
}
