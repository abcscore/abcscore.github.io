/**
 * Typing the words below the notes, right on the sheet.
 *
 * @module
 */
"use client";

import { useState } from "react";
import type { Lyric, LyricStep } from "@/components/editor/lyric-input";
import type { Editing } from "@/components/tune/use-editing";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import { sungNote, syllableAt, withSyllable } from "@/lib/editor/lyrics";
import type { ScoreItem } from "@/lib/editor/score-items";
import { itemAt } from "@/lib/editor/score-items";

/** The syllable that is being typed. */
export type Lyrics = {
  /** The syllable that is being typed below a note, if any. */
  lyric: Lyric | null;
  setLyric: (lyric: Lyric | null) => void;
  /** Opens the field for the syllable below a note, the selected one if none
   * is given. */
  sing: (on?: ScoreItem) => void;
  /** A syllable was typed: it is written, and the next one may follow. */
  writeLyric: (value: string, step: LyricStep | null) => void;
};

/** Lets the user type words below the notes. */
export function useLyrics(
  { abc, ringtone }: SheetText,
  { cursor, itemsRef, select }: Selecting,
  { commit }: Editing,
): Lyrics {
  /** The syllable that is being typed below a note, if any. */
  const [lyric, setLyric] = useState<Lyric | null>(null);

  /** Opens the field for the syllable below a note. */
  function sing(on?: ScoreItem): void {
    const items = itemsRef.current;
    const item = on ?? itemAt(items, cursor);
    const note = item ? sungNote(abc, items, item, 0) : null;
    if (note && !ringtone) {
      select(note.start);
      setLyric({
        place: note.start,
        verse: 0,
        value: syllableAt(abc, items, note, 0).text,
      });
    }
  }

  /** A syllable was typed: it is written, and the next one may follow. */
  function writeLyric(value: string, step: LyricStep | null): void {
    const items = itemsRef.current;
    const item = lyric ? itemAt(items, lyric.place) : null;
    if (lyric && item) {
      const text = value.trim();
      const before = syllableAt(abc, items, item, lyric.verse);
      const kept = text === before.text && before.joined;
      const edit = withSyllable(abc, items, item, lyric.verse, {
        text,
        joined: step?.joined ?? kept,
      });
      const next = step?.notes
        ? sungNote(abc, items, item, step.notes)
        : step && item;
      const verse = Math.max(0, lyric.verse + (step?.verses ?? 0));
      const place = edit.placeOf((next ?? item).start);
      if (edit.abc === abc) {
        select(place);
      } else {
        commit(edit.abc, place);
      }
      setLyric(
        next
          ? { place, verse, value: syllableAt(abc, items, next, verse).text }
          : null,
      );
    }
  }

  return { lyric, setLyric, sing, writeLyric };
}
