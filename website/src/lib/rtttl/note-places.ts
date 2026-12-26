/**
 * Which notes of a ringtone belong to parts of the ABC text made of it.
 *
 * @module
 */

import type { TextRange } from "@/lib/editor/score-commands";
import type { Selection } from "@/lib/editor/selection";
import type { SoundingRange } from "@/lib/editor/text-marks";
import type { Ringtone } from "./import";

/** The notes of a ringtone that sound, and which of them is followed. */
export function soundingWithin(
  ringtone: Ringtone,
  sounding: readonly SoundingRange[],
): SoundingRange[] {
  const leading = notesWithin(
    ringtone,
    sounding.filter(({ leads }) => leads),
  );
  return notesWithin(ringtone, sounding).map((note) => ({
    start: note.start,
    end: note.end,
    leads: leading.includes(note),
  }));
}

/** The notes of a ringtone that are written within parts of its ABC text. */
export function notesWithin(
  ringtone: Ringtone,
  parts: readonly TextRange[],
): TextRange[] {
  return ringtone.notes.filter(({ places }) =>
    places.some((place) =>
      parts.some((part) => part.start < place.end && place.start < part.end),
    ),
  );
}

/** The part of the text from one end of a selection to the other. */
export function placesOf({ cursor, anchor }: Selection): TextRange {
  return {
    start: Math.min(cursor, anchor ?? cursor),
    end: Math.max(cursor, anchor ?? cursor) + 1,
  };
}
