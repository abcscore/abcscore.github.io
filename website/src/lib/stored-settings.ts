/**
 * What the player remembers between visits, kept in the browser's storage.
 *
 * @module
 */
import type { VoiceChoice } from "./abc-voices";
import { DEFAULT_VOICE_CHOICE, FULL_VOLUME } from "./abc-voices";

/** Everything the player remembers. */
export type StoredSettings = {
  /** The choices per voice, by voice key - shared by all tunes. */
  voices: Readonly<Record<string, VoiceChoice>>;
  /** The tempo per tune in beats per minute, where the user changed it. */
  tempos: Readonly<Record<string, number>>;
  /** Instrument of every voice the user has not given one of its own. */
  defaultProgram: number;
};

/** What a browser without remembered settings starts with. */
export const EMPTY_SETTINGS: StoredSettings = {
  voices: {},
  tempos: {},
  defaultProgram: DEFAULT_VOICE_CHOICE.program,
};

/** Name of the entry in the browser's storage. */
const STORAGE_KEY = "abcscore.settings.v1";

/** The storage text the current snapshot was read from. */
let cachedText: string | null = null;
let cachedSettings = EMPTY_SETTINGS;
const listeners = new Set<() => void>();

/**
 * Reads settings from their stored text, tolerating anything broken.
 *
 * @param text - the stored JSON, or null if nothing is stored
 * @returns the settings, with everything unusable left out
 */
export function parseSettings(text: string | null): StoredSettings {
  let settings = EMPTY_SETTINGS;
  try {
    const data: unknown = JSON.parse(text ?? "null");
    if (isRecord(data)) {
      const defaultProgram = readProgram(data.defaultProgram);
      settings = {
        voices: readVoices(data.voices, defaultProgram),
        tempos: readTempos(data.tempos),
        defaultProgram,
      };
    }
  } catch {
    // Not JSON - start over with nothing remembered.
  }
  return settings;
}

/**
 * Registers for changes of the settings - for `useSyncExternalStore`.
 *
 * @param listener - called after every change, also from other tabs
 * @returns a function that ends the registration
 */
export function subscribeSettings(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The settings as stored right now - for `useSyncExternalStore`.
 *
 * @returns the same object until the stored text changes
 */
export function readSettings(): StoredSettings {
  const text = readStorage();
  if (text !== cachedText) {
    cachedText = text;
    cachedSettings = parseSettings(text);
  }
  return cachedSettings;
}

/**
 * Changes the settings and tells everyone who registered.
 *
 * @param change - makes the new settings from the current ones
 */
export function updateSettings(
  change: (settings: StoredSettings) => StoredSettings,
): void {
  const next = change(readSettings());
  const text = JSON.stringify(next);
  cachedText = text;
  cachedSettings = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, text);
  } catch {
    // Storage full or blocked - the settings still hold until the page closes.
  }
  listeners.forEach((listener) => listener());
}

/** The stored text - the cached one if the storage cannot be read. */
function readStorage(): string | null {
  let text = cachedText;
  try {
    text = window.localStorage.getItem(STORAGE_KEY) ?? cachedText;
  } catch {
    // Storage blocked, e.g. in private mode - keep what is in memory.
  }
  return text;
}

function readVoices(
  data: unknown,
  defaultProgram: number,
): Record<string, VoiceChoice> {
  const voices: Record<string, VoiceChoice> = {};
  if (isRecord(data)) {
    for (const [key, value] of Object.entries(data)) {
      if (isRecord(value)) {
        voices[key] = {
          hidden: value.hidden === true,
          muted: value.muted === true,
          program: readProgram(value.program, defaultProgram),
          volume: readVolume(value.volume),
        };
      }
    }
  }
  return voices;
}

/** A General MIDI program number, or the fallback for anything else. */
function readProgram(
  data: unknown,
  fallback: number = DEFAULT_VOICE_CHOICE.program,
): number {
  return typeof data === "number" && Number.isInteger(data) ? data : fallback;
}

/** A volume within its limits, or the full one for anything else. */
function readVolume(data: unknown): number {
  return typeof data === "number" && data >= 0 && data <= FULL_VOLUME
    ? data
    : FULL_VOLUME;
}

function readTempos(data: unknown): Record<string, number> {
  const tempos: Record<string, number> = {};
  if (isRecord(data)) {
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === "number" && value > 0) {
        tempos[key] = value;
      }
    }
  }
  return tempos;
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
