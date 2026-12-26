/**
 * Where a field beside a note lies on the sheet.
 *
 * @module
 */
"use client";

import type { RefObject } from "react";
import { useEffect, useState } from "react";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import { itemAt } from "@/lib/editor/score-items";

/** Half the width of the field, to keep it on the sheet, in pixels. */
const FIELD_HALF = 52;

/** The height of the field with a little room, in pixels. */
const FIELD_HEIGHT = 36;

/** The middle of a note and its upper and lower end, in pixels. */
export type NoteSpot = { left: number; top: number; bottom: number };

/**
 * Finds the place for a field. To be called behind the drawing of the
 * sheet: the field goes where the note is now.
 *
 * @param place - where the note stands in the ABC text, null for no field
 * @param sheetText - what is drawn
 * @param selecting - the elements of the sheet
 * @param paperRef - where the sheet is drawn
 * @returns the place on the sheet
 */
export function useNoteSpot(
  place: number | null,
  { drawn }: SheetText,
  { itemsRef }: Selecting,
  paperRef: RefObject<HTMLDivElement | null>,
): NoteSpot {
  const [spot, setSpot] = useState<NoteSpot>({ left: 0, top: 0, bottom: 0 });

  useEffect(() => {
    const [element] = itemAt(itemsRef.current, place)?.elements ?? [];
    const sheet = paperRef.current?.getBoundingClientRect();
    if (element && sheet) {
      const note = element.getBoundingClientRect();
      const middle = (note.left + note.right) / 2 - sheet.left;
      setSpot({
        left: Math.max(FIELD_HALF, Math.min(sheet.width - FIELD_HALF, middle)),
        top: Math.max(FIELD_HEIGHT, note.top - sheet.top),
        bottom: note.bottom - sheet.top,
      });
    }
  }, [place, drawn, itemsRef, paperRef]);

  return spot;
}
