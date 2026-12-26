/**
 * What the entries of the menus do to the selected note.
 *
 * @module
 */

import type { Command } from "@/lib/editor/score-commands";

/** Staff steps in an octave. */
const OCTAVE = 7;

/** What the entries of the menus do to the selected note, by their id. */
export const EDIT_COMMANDS: Record<string, Command | undefined> = {
  delete: { kind: "delete" },
  rest: { kind: "rest" },
  bar: { kind: "bar" },
  measure: { kind: "measure" },
  up: { kind: "pitch", steps: 1 },
  down: { kind: "pitch", steps: -1 },
  octaveUp: { kind: "pitch", steps: OCTAVE },
  octaveDown: { kind: "pitch", steps: -OCTAVE },
  sharp: { kind: "accidental", accidental: "^" },
  flat: { kind: "accidental", accidental: "_" },
  natural: { kind: "accidental", accidental: "=" },
  dot: { kind: "dot" },
  tie: { kind: "tie" },
  beam: { kind: "beam" },
};
