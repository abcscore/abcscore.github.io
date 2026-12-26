/**
 * What the user set in the settings window, kept in the browser's storage.
 *
 * @module
 */
import { LANGUAGES, SYSTEM_LANGUAGE } from "./i18n/languages";
import type { Tuning } from "./transposition";
import { TUNINGS } from "./transposition";

/** How the program starts: with the files of the last visit, or empty. */
export type Startup = "session" | "empty";

/** The colours the program can stress things with. */
export const ACCENTS = [
  "red",
  "rust",
  "gold",
  "teal",
  "blue",
  "violet",
  "pink",
] as const;

/** One of the colours to stress things with. */
export type Accent = (typeof ACCENTS)[number];

/** Everything that can be set in the settings window. */
export type Preferences = {
  /** The language of the program: a language tag, or "system". */
  language: string;
  /** What is open after the program started. */
  startup: Startup;
  /** The colour of buttons, marks and whatever else stands out. */
  accent: Accent;
  /** Whether the text of a file has the number of every line beside it. */
  lineNumbers: boolean;
  /** Whether lines too long for the text field go on below. */
  wrapLines: boolean;
  /** Whether the parts of the ABC text are coloured by what they are. */
  syntaxColors: boolean;
  /** Whether changed files are saved by themselves now and then. */
  autoSave: boolean;
  /** How often they are saved then, in minutes. */
  autoSaveMinutes: number;
  /** Whether sheet and text scroll along with what sounds. */
  followPlayback: boolean;
  /** Whether a metronome clicks along with the playback. */
  metronome: boolean;
  /** Whether a measure is counted in before the playback starts. */
  countIn: boolean;
  /** The tuning the notes are shown and typed in - files stay in C. */
  viewTuning: Tuning;
  /** The tuning of the instrument whose valves stand under the notes. */
  valves: Valves;
};

/** Valves for an instrument in one of the tunings, or none. */
export type Valves = Tuning | "off";

/** The shortest and the longest time between two automatic savings. */
export const AUTO_SAVE_MINUTES = { least: 1, most: 60, initial: 5 } as const;

/** What a browser without stored preferences starts with. */
export const DEFAULT_PREFERENCES: Preferences = {
  language: SYSTEM_LANGUAGE,
  startup: "session",
  accent: "rust",
  lineNumbers: true,
  wrapLines: true,
  syntaxColors: true,
  autoSave: false,
  autoSaveMinutes: AUTO_SAVE_MINUTES.initial,
  followPlayback: true,
  metronome: false,
  countIn: false,
  viewTuning: "c",
  valves: "off",
};

/** Name of the entry in the browser's storage. */
const STORAGE_KEY = "abcscore.preferences.v1";

/**
 * A script for the very start of the page: it applies the stored colour
 * before anything is painted, so the page does not flash in another one.
 */
export const PREFERENCES_SCRIPT = `try{var a=JSON.parse(localStorage.getItem("${STORAGE_KEY}")||"{}").accent;if(typeof a==="string")document.documentElement.dataset.accent=a}catch(e){}`;

/** The storage text the current snapshot was read from. */
let cachedText: string | null = null;
let cached = DEFAULT_PREFERENCES;
const listeners = new Set<() => void>();

/**
 * Reads preferences from their stored text, tolerating anything broken.
 *
 * @param text - the stored JSON, or null if nothing is stored
 * @returns the preferences, with the default for everything unusable
 */
export function parsePreferences(text: string | null): Preferences {
  let preferences = DEFAULT_PREFERENCES;
  try {
    const data: unknown = JSON.parse(text ?? "null");
    if (typeof data === "object" && data !== null) {
      const stored = data as Record<string, unknown>;
      preferences = {
        language:
          LANGUAGES.find((language) => language.code === stored.language)
            ?.code ?? preferences.language,
        startup: stored.startup === "empty" ? "empty" : preferences.startup,
        accent:
          ACCENTS.find((accent) => accent === stored.accent) ??
          preferences.accent,
        lineNumbers: readFlag(stored.lineNumbers, preferences.lineNumbers),
        wrapLines: readFlag(stored.wrapLines, preferences.wrapLines),
        syntaxColors: readFlag(stored.syntaxColors, preferences.syntaxColors),
        autoSave: readFlag(stored.autoSave, preferences.autoSave),
        autoSaveMinutes: limitedMinutes(stored.autoSaveMinutes),
        followPlayback: readFlag(
          stored.followPlayback,
          preferences.followPlayback,
        ),
        metronome: readFlag(stored.metronome, preferences.metronome),
        countIn: readFlag(stored.countIn, preferences.countIn),
        viewTuning:
          TUNINGS.find((tuning) => tuning === stored.viewTuning) ??
          preferences.viewTuning,
        valves:
          TUNINGS.find((tuning) => tuning === stored.valves) ??
          preferences.valves,
      };
    }
  } catch {
    // Not JSON - start over with the defaults.
  }
  return preferences;
}

/**
 * Brings a time between two automatic savings into what is allowed.
 *
 * @param minutes - what was typed or stored
 * @returns whole minutes within the limits - the default for no number
 */
export function limitedMinutes(minutes: unknown): number {
  const usable = typeof minutes === "number" && Number.isFinite(minutes);
  return usable
    ? Math.min(
        AUTO_SAVE_MINUTES.most,
        Math.max(AUTO_SAVE_MINUTES.least, Math.round(minutes)),
      )
    : AUTO_SAVE_MINUTES.initial;
}

/**
 * Registers for changes of the preferences - for `useSyncExternalStore`.
 *
 * @param listener - called after every change, also from other tabs
 * @returns a function that ends the registration
 */
export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The preferences as stored right now - for `useSyncExternalStore`.
 *
 * @returns the same object until the stored text changes
 */
export function readPreferences(): Preferences {
  let text = cachedText;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked, e.g. in private mode - keep what is in memory.
  }
  if (text !== cachedText) {
    cachedText = text;
    cached = parsePreferences(text);
  }
  return cached;
}

/**
 * The preferences where there is no browser.
 *
 * @returns the defaults
 */
export function serverPreferences(): Preferences {
  return DEFAULT_PREFERENCES;
}

/**
 * Changes preferences and tells everyone who registered.
 *
 * @param change - the preferences to set, the others stay
 */
export function updatePreferences(change: Partial<Preferences>): void {
  const next = { ...readPreferences(), ...change };
  const text = JSON.stringify(next);
  cachedText = text;
  cached = next;
  document.documentElement.dataset.accent = next.accent;
  try {
    window.localStorage.setItem(STORAGE_KEY, text);
  } catch {
    // Storage full or blocked - they still hold until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function readFlag(data: unknown, fallback: boolean): boolean {
  return typeof data === "boolean" ? data : fallback;
}
