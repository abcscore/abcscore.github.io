/**
 * The states of a tune that can be undone and redone.
 *
 * @module
 */

/** A state of the tune the editor can go back to. */
export type Step = {
  /** The text of the file: ABC, or RTTTL for a ringtone. */
  abc: string;
  /** A place in the ABC text inside the selected element, null for none. */
  cursor: number | null;
};

/** The steps to undo and to redo, the nearest last and first. */
export type History = {
  past: Step[];
  future: Step[];
};

/** The history of a tune nobody has changed yet. */
export const NO_HISTORY: History = { past: [], future: [] };
