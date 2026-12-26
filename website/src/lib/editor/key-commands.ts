/**
 * The keyboard of the note editor: which key means which command.
 *
 * @module
 */
import type { Command } from "./score-commands";

/** The staff steps of an octave. */
const OCTAVE = 7;

/** The keys that write a note - the German H is the B of ABC. */
const LETTER_KEYS: Record<string, string> = {
  a: "A",
  b: "B",
  c: "C",
  d: "D",
  e: "E",
  f: "F",
  g: "G",
  h: "B",
};

/** The keys that set a note value, by the part of a whole note. */
const LENGTH_KEYS: Record<string, number> = {
  "3": 16,
  "4": 8,
  "5": 4,
  "6": 2,
  "7": 1,
};

/** The keys that do the same whatever else is held. */
const PLAIN_KEYS: Record<string, Command> = {
  ".": { kind: "dot" },
  "#": { kind: "accidental", accidental: "^" },
  "+": { kind: "accidental", accidental: "^" },
  "-": { kind: "accidental", accidental: "_" },
  n: { kind: "accidental", accidental: "=" },
  "=": { kind: "accidental", accidental: "=" },
  "0": { kind: "rest" },
  p: { kind: "rest" },
  t: { kind: "tie" },
  j: { kind: "beam" },
  "|": { kind: "bar" },
  m: { kind: "measure" },
  delete: { kind: "delete" },
  backspace: { kind: "delete" },
};

/** How far the arrow keys move a note, in staff steps. */
const ARROW_KEYS: Record<string, number> = {
  arrowup: 1,
  arrowdown: -1,
};

/**
 * The command a key stands for.
 *
 * @param key - the key as the browser names it, e.g. `a`, `ArrowUp`, `#`
 * @param control - whether Ctrl (or Cmd) is held: arrows move by octaves
 * @param shift - whether Shift is held: letters go into the chord
 * @returns the command - null for a key the editor does not use
 */
export function commandForKey(
  key: string,
  control: boolean,
  shift: boolean,
): Command | null {
  const name = key.toLowerCase();
  let command: Command | null = null;
  if (name in ARROW_KEYS) {
    const steps = ARROW_KEYS[name] * (control ? OCTAVE : 1);
    command = { kind: "pitch", steps };
  } else if (control) {
    command = null;
  } else if (name in LETTER_KEYS) {
    command = {
      kind: "letter",
      letter: LETTER_KEYS[name],
      chord: shift,
      near: null,
    };
  } else if (name in LENGTH_KEYS) {
    command = {
      kind: "length",
      value: { numerator: 1, denominator: LENGTH_KEYS[name] },
    };
  } else {
    command = PLAIN_KEYS[name] ?? null;
  }
  return command;
}
