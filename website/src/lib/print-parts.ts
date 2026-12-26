/**
 * What goes on paper when a tune is exported: the full score, single
 * voices, or both - each as an ABC text of its own.
 *
 * @module
 */
import { parseAbcHeader } from "./abc-header";
import { applyVoiceChoices, resolveVoices } from "./abc-voices";
import type { Contents } from "./pdf-contents";
import type { Valves } from "./preferences";
import type { Notations, Tuning } from "./transposition";
import { AS_WRITTEN, notateVoices } from "./transposition";
import { withValves } from "./valves";

/** What the user wants on paper. */
export type PrintChoice = {
  /** Whether the score with all voices is printed. */
  score: boolean;
  /** The ids of the voices that are printed alone, each on its own pages. */
  voiceIds: readonly string[];
  /** Whether the score and every voice get a file of their own. */
  separate: boolean;
  /** The tuning and clef every voice is written in, by voice id. */
  notations: Notations;
  /** The tuning of the instrument whose valves are printed - none at first. */
  valves?: Valves;
};

/** One PDF file to write. */
export type PrintFile = {
  /** What the file is called, without an ending. */
  name: string;
  /** The ABC texts in it, each starting on a new page. */
  parts: string[];
  /** The table of contents of a songbook, with an entry for every text. */
  contents?: Contents;
};

/** The words the names of separate files are made with. */
export type PrintLabels = {
  /** What the file of the score is called, e.g. "Partitur". */
  score: string;
  /** What a voice without a name is called, by its number from 1. */
  unnamed: (number: number) => string;
  /** A voice for a tuning other than C, e.g. "Trompete in B". */
  inTuning: (name: string, tuning: Tuning) => string;
};

/** What a file name must not contain on some computer. */
const FORBIDDEN = /[\\/:*?"<>|]+/g;

/** Dots and blanks at the end of a file name, which Windows drops. */
const LOOSE_END = /[. ]+$/;

/** A `V:` field, as a line of its own or inline. */
const VOICE_FIELD = /^\[?V:.*$/gm;

/** The short name of a voice, which is drawn in front of every line. */
const SHORT_NAME = /\s+(?:snm|sname|subname)="[^"]*"/g;

/** The id of the voice a `V:` field belongs to. */
const VOICE_ID = /^\[?V:\s*([^\s\]]+)/;

/** The name of a voice inside its `V:` field. */
const VOICE_NAME = /\b(name|nm)="([^"]*)"/;

/** What stands between the name of the tune and that of the voice. */
const NAME_JOINT = " - ";

/**
 * Makes the files to write.
 *
 * @param abc - the ABC text of one tune
 * @param choice - what the user wants on paper
 * @param name - what the file of the tune is called, without an ending
 * @param labels - the words for the names of separate files
 * @returns one file with everything, or one per score and voice - their
 *   names end in " - Partitur" or the name of the voice; none if nothing
 *   is chosen
 */
export function printFiles(
  abc: string,
  choice: PrintChoice,
  name: string,
  labels: PrintLabels,
): PrintFile[] {
  const parts = printParts(abc, choice, labels);
  let files: PrintFile[] = parts.length > 0 ? [{ name, parts }] : [];
  if (choice.separate && parts.length > 1) {
    const voices = parseAbcHeader(abc).voices;
    const names = [
      ...(choice.score ? [labels.score] : []),
      ...voices
        .map((voice, index) => ({
          id: voice.id,
          label: tuningName(
            voice.name || labels.unnamed(index + 1),
            choice.notations[voice.id]?.tuning ?? AS_WRITTEN.tuning,
            labels,
          ),
        }))
        .filter((voice) => choice.voiceIds.includes(voice.id))
        .map((voice) => voice.label),
    ];
    files = parts.map((part, index) => ({
      name: voiceFileName(name, names[index]),
      parts: [part],
    }));
  }
  return files;
}

/**
 * Makes the texts to print.
 *
 * @param abc - the ABC text of one tune
 * @param choice - what the user wants on paper
 * @param labels - the words for voices in a tuning other than C
 * @returns the score first, then the single voices in the order of the
 *   tune, each voice written in its tuning and clef - voices the tune
 *   does not have are left out
 */
export function printParts(
  abc: string,
  choice: PrintChoice,
  labels: PrintLabels,
): string[] {
  const voices = resolveVoices(parseAbcHeader(abc).voices, {});
  // First, as the valves go by the sound and not by how it is written.
  const { valves = "off" } = choice;
  const fingered =
    valves === "off" ? abc : withValves({ abc, stretches: [] }, valves).abc;
  const named = withTuningNames(fingered, choice.notations, labels);
  const single = voices
    .filter((voice) => choice.voiceIds.includes(voice.id))
    .map((voice) =>
      notateVoices(
        withoutShortNames(
          applyVoiceChoices(
            named,
            voices.map((other) => ({
              ...other,
              hidden: other.id !== voice.id,
            })),
          ),
        ),
        choice.notations,
      ),
    );
  return [
    ...(choice.score ? [notateVoices(named, choice.notations)] : []),
    ...single,
  ];
}

/**
 * Names the file that holds a single voice of a tune.
 *
 * @param name - what the file of the tune is called, without an ending
 * @param voice - the name of the voice, empty for the tune as a whole
 * @returns e.g. "Stille Nacht - 1. Stimme"
 */
export function voiceFileName(name: string, voice: string): string {
  return voice ? `${name}${NAME_JOINT}${fileSafe(voice)}` : name;
}

/**
 * Makes a text fit for a file name.
 *
 * @param text - any text, e.g. the name of a voice
 * @returns the text without what file names must not contain
 */
function fileSafe(text: string): string {
  return text.replace(FORBIDDEN, "-").replace(LOOSE_END, "").trim();
}

/**
 * The name of a voice with its tuning.
 *
 * @param name - the name of the voice
 * @param tuning - what it is written in
 * @param labels - the words for a tuning other than C
 * @returns the name alone in C or if it tells the tuning already
 */
function tuningName(name: string, tuning: Tuning, labels: PrintLabels): string {
  const told = labels.inTuning("", tuning).trim();
  return tuning === AS_WRITTEN.tuning || name.endsWith(told)
    ? name
    : labels.inTuning(name, tuning);
}

/**
 * Writes the tuning behind the names of the voices that are not in C.
 *
 * @param abc - the ABC text of one tune
 * @param notations - the tuning of every voice, by voice id
 * @param labels - the words for a tuning other than C
 * @returns the text with `name="Trompete in B"` and the like
 */
function withTuningNames(
  abc: string,
  notations: Notations,
  labels: PrintLabels,
): string {
  return abc.replace(VOICE_FIELD, (field) => {
    const id = VOICE_ID.exec(field)?.[1] ?? "";
    const tuning = notations[id]?.tuning ?? AS_WRITTEN.tuning;
    return field.replace(
      VOICE_NAME,
      (_whole, word: string, name: string) =>
        `${word}="${tuningName(name, tuning, labels)}"`,
    );
  });
}

/**
 * Takes the short names of the voices out of a tune.
 *
 * @remarks
 * In a score they tell the staves apart on every line. A single voice
 * needs its name once, in front of its first line.
 *
 * @param abc - the ABC text of one tune
 * @returns the text without `snm="..."` in its `V:` fields
 */
function withoutShortNames(abc: string): string {
  return abc.replace(VOICE_FIELD, (field) => field.replace(SHORT_NAME, ""));
}
