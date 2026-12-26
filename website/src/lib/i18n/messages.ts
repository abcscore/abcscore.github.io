/**
 * All texts of the note editor in German, the language they are written
 * in, and how a text is filled with values.
 *
 * @module
 */
import { COMMON_DE } from "./de/common";
import { EDITOR_DE } from "./de/editor";
import { GENERAL_MIDI_DE } from "./de/general-midi";
import { LIBRARY_DE } from "./de/library";
import { SETTINGS_DE } from "./de/settings";
import { SHELL_DE } from "./de/shell";

/** Every German text, by its key. */
export const DE = {
  ...COMMON_DE,
  ...EDITOR_DE,
  ...GENERAL_MIDI_DE,
  ...LIBRARY_DE,
  ...SETTINGS_DE,
  ...SHELL_DE,
} as const;

/** The key of a text. */
export type MessageKey = keyof typeof DE;

/** The texts of one language - those it lacks are taken from German. */
export type Messages = Readonly<Record<MessageKey, string>>;

/** What fills the gaps of a text, by the name of the gap. */
export type MessageValues = Readonly<Record<string, string | number>>;

/** Gives the text of a key in one language. */
export type Translate = (key: MessageKey, values?: MessageValues) => string;

/** A gap in a text: a name in braces, as in "Datei {name} löschen?". */
const GAP = /\{(\w+)\}/g;

/**
 * Fills the gaps of a text.
 *
 * @param text - the text with gaps like `{name}`
 * @param values - what to put into the gaps
 * @returns the text - gaps without a value stay as they are
 */
export function fillText(text: string, values: MessageValues = {}): string {
  return text.replace(GAP, (gap, name: string) =>
    name in values ? String(values[name]) : gap,
  );
}

/**
 * The texts of a language, with German for everything it lacks.
 *
 * @param loaded - what the file of the language holds
 * @returns a text for every key
 */
export function completeMessages(
  loaded: Readonly<Record<string, string>>,
): Messages {
  const messages: Record<string, string> = { ...DE };
  for (const key of Object.keys(DE)) {
    if (typeof loaded[key] === "string" && loaded[key] !== "") {
      messages[key] = loaded[key];
    }
  }
  return messages as Messages;
}

/**
 * Makes the function that gives the texts of one language.
 *
 * @param messages - the texts of the language
 * @returns the function to translate with
 */
export function translator(messages: Messages): Translate {
  return (key, values) => fillText(messages[key], values);
}
