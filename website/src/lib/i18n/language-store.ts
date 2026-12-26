/**
 * The language the program speaks right now: it follows the setting and
 * fetches the texts of a language when it is chosen.
 *
 * @module
 */
import { readPreferences, subscribePreferences } from "@/lib/preferences";
import type { Language } from "./languages";
import { pickLanguage, SOURCE_LANGUAGE } from "./languages";
import { LOADERS } from "./loaders";
import type { Messages, Translate } from "./messages";
import { completeMessages, DE, translator } from "./messages";

/** A language with its texts, ready to speak. */
export type ActiveLanguage = {
  /** The tag of the language, e.g. "fr". */
  code: string;
  /** Gives the text of a key. */
  t: Translate;
};

/** German - spoken until another language is there, and without a browser. */
const GERMAN: ActiveLanguage = {
  code: SOURCE_LANGUAGE,
  t: translator(DE),
};

let active = GERMAN;
/** The tag of the language whose texts are on their way. */
let wanted = SOURCE_LANGUAGE;
/** The texts fetched so far, by the name of their file. */
const fetched = new Map<string, Messages>();
const listeners = new Set<() => void>();

/**
 * Registers for changes of the language - for `useSyncExternalStore`.
 *
 * @param listener - called when another language is spoken
 * @returns a function that ends the registration
 */
export function subscribeLanguage(listener: () => void): () => void {
  listeners.add(listener);
  const release = subscribePreferences(follow);
  follow();
  return () => {
    listeners.delete(listener);
    release();
  };
}

/**
 * The language spoken right now - for `useSyncExternalStore`.
 *
 * @returns the same object until another language is spoken
 */
export function readLanguage(): ActiveLanguage {
  return active;
}

/**
 * The language where there is no browser.
 *
 * @returns German
 */
export function serverLanguage(): ActiveLanguage {
  return GERMAN;
}

/** Looks at the setting and changes to its language, fetching its texts. */
function follow(): void {
  const language = pickLanguage(
    readPreferences().language,
    window.navigator.languages,
  );
  if (language.code !== wanted) {
    wanted = language.code;
    void fetchMessages(language.file).then((messages) => {
      // Only if nothing else was chosen while the texts were on their way.
      if (wanted === language.code) {
        speak(language, messages);
      }
    });
  }
}

/** The texts of a file - German if the file is missing or cannot be read. */
async function fetchMessages(file: string): Promise<Messages> {
  let messages = fetched.get(file) ?? DE;
  const loader = LOADERS[file];
  if (!fetched.has(file) && loader) {
    try {
      messages = completeMessages((await loader()).default);
      fetched.set(file, messages);
    } catch {
      // No connection - German stays, the next choice tries again.
    }
  }
  return messages;
}

function speak(language: Language, messages: Messages): void {
  active = { code: language.code, t: translator(messages) };
  document.documentElement.lang = language.code;
  listeners.forEach((listener) => listener());
}
