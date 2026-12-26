/**
 * What reading and writing RTTTL - the ringtone format of old phones, one
 * line of text such as `Name:d=4,o=5,b=110:8c,d#,2p` - have in common.
 *
 * @remarks
 * A ringtone has one voice. A tune with several is a file with a ringtone
 * on every line, which sound together.
 *
 * @module
 */
import type { TextRange } from "../editor/score-commands";

/** The endings of files that hold a ringtone. */
export const RTTTL_ENDINGS = [".rtttl", ".rtx"];

/** What an exported ringtone ends in. */
export const RTTTL_EXTENSION = ".rtttl";

/** What stands between name, defaults and notes. */
export const SECTION_JOINT = ":";

/** What stands between two notes or two defaults. */
export const ITEM_JOINT = ",";

/** The letter of a rest. */
export const REST = "p";

/** The names of the twelve half steps - RTTTL knows sharps only. */
export const NOTE_NAMES = [
  "c",
  "c#",
  "d",
  "d#",
  "e",
  "f",
  "f#",
  "g",
  "g#",
  "a",
  "a#",
  "b",
];

/** The note lengths there are, as parts of a whole note: 1, 2, 4 to 32. */
export const DURATIONS = Array.from(
  { length: 6 },
  (_duration, halvings) => 2 ** halvings,
);

/** Half steps in an octave. */
export const OCTAVE = 12;

/** The octaves every player has. */
export const OCTAVES = { lowest: 4, highest: 7 };

/** What stands between the title and the voice in a ringtone's name. */
export const NAME_JOINT = " - ";

/** How many joints a ringtone has that stands on one line. */
const JOINTS = 2;

/** A line the ringtone goes on after, and one that goes on itself. */
const OPEN_END = /[:,]\s*$/;
const OPEN_START = /^\s*,/;

/** Quarter notes in a whole note: the tempo counts quarters. */
export const QUARTERS = 4;

/**
 * Whether a file is opened as a ringtone.
 *
 * @param name - the name of the file
 */
export function isRtttlFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return RTTTL_ENDINGS.some(
    (ending) => lower.endsWith(ending) && lower.length > ending.length,
  );
}

/**
 * Finds the ringtones of a file, one for every voice.
 *
 * @remarks
 * Each starts on a line of its own. The notes of one may go on over several
 * lines, as long as a comma or colon stands at the break.
 *
 * @param text - the whole text of the file
 * @returns where each stands, blanks behind it included - joined they give
 *   the text again
 */
export function ringtonesIn(text: string): TextRange[] {
  const starts = [0];
  let position = 0;
  let previous = "";
  /** Whether the current ringtone has all its sections on its first line. */
  let complete = false;
  for (const line of text.split("\n")) {
    const joints = line.split(SECTION_JOINT).length - 1;
    const goesOn =
      joints === 0 && (OPEN_END.test(previous) || OPEN_START.test(line));
    if (line.trim() !== "") {
      if (previous === "") {
        complete = joints >= JOINTS;
      } else if (joints >= JOINTS || (complete && !goesOn)) {
        starts.push(position);
        complete = joints >= JOINTS;
      }
      previous = line;
    }
    position += line.length + 1;
  }
  return starts.map((start, index) => ({
    start,
    end: starts[index + 1] ?? text.length,
  }));
}
