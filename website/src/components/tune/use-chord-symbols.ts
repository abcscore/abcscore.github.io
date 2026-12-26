/**
 * Typing the chord symbols above the notes, right on the sheet.
 *
 * @module
 */
"use client";

import { useState } from "react";
import type { ChordEntry } from "@/components/editor/chord-input";
import type { Editing } from "@/components/tune/use-editing";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import {
  chordSymbolAt,
  typedSymbol,
  withChordSymbol,
} from "@/lib/editor/chord-symbols";
import type { ScoreItem } from "@/lib/editor/score-items";
import { itemAt } from "@/lib/editor/score-items";

/** The chord symbol that is being typed. */
export type ChordTyping = {
  /** The symbol above a note, null while none is typed. */
  chord: ChordEntry | null;
  setChord: (chord: ChordEntry | null) => void;
  /** Opens the field above a note, the selected one if none is given. */
  openChord: (on?: ScoreItem) => void;
  /** A symbol was typed: it is written, and the note `step` notes on may
   * follow - null to end typing. */
  writeChord: (value: string, step: 1 | -1 | null) => void;
};

/** Lets the user type chord symbols above the notes. */
export function useChordSymbols(
  { abc, isRingtone }: SheetText,
  { cursor, itemsRef, select }: Selecting,
  { commit }: Editing,
): ChordTyping {
  const [chord, setChord] = useState<ChordEntry | null>(null);

  function openChord(on?: ScoreItem): void {
    const items = itemsRef.current;
    const item = on ?? itemAt(items, cursor);
    // A bar line stands for the note behind it.
    const note = item?.kind === "bar" ? noteBeside(item, 1) : item;
    if (note && !isRingtone) {
      select(note.start);
      setChord({ place: note.start, value: chordSymbolAt(abc, note) });
    }
  }

  function writeChord(value: string, step: 1 | -1 | null): void {
    const item = chord ? itemAt(itemsRef.current, chord.place) : null;
    const symbol = typedSymbol(value);
    const edit = item ? withChordSymbol(abc, item, symbol) : null;
    if (item && edit) {
      const changed = symbol !== chordSymbolAt(abc, item);
      const next = step && noteBeside(item, step);
      const longer = changed ? edit.abc.length - abc.length : 0;
      const place = next
        ? next.start + (next.start > item.start ? longer : 0)
        : item.start;
      if (changed) {
        commit(edit.abc, place);
      } else {
        select(place);
      }
      setChord(next ? { place, value: chordSymbolAt(abc, next) } : null);
    }
  }

  /** The next note or rest of the voice, or the one before. */
  function noteBeside(item: ScoreItem, step: 1 | -1): ScoreItem | null {
    const notes = itemsRef.current.filter(
      ({ voice, kind }) => voice === item.voice && kind === "note",
    );
    return (
      (step > 0
        ? notes.find(({ start }) => start > item.start)
        : notes.findLast(({ start }) => start < item.start)) ?? null
    );
  }

  return { chord, setChord, openChord, writeChord };
}
