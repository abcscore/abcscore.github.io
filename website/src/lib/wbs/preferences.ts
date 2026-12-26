/**
 * What the user last chose in the simulator - the tune, the instruments and
 * all the sliders: kept in the browser, on this device.
 *
 * @module
 */
import type { Conditions } from "./performance";
import { DEFAULT_CONDITIONS } from "./performance";

/** The remembered choices of the simulator. */
export type Preferences = {
  /** The id of the tune, empty for the first one on offer. */
  tuneId: string;
  /** The program of the instrument of each voice, null for the usual one. */
  instruments: readonly (number | null)[];
  /** Speed in percent of the tempo of the tune. */
  tempo: number;
  conditions: Conditions;
};

const STORAGE_KEY = "wbs-preferences";
const USUAL_TEMPO = 100;

/** What a visitor starts with: the first carol, played at its best. */
export const DEFAULT_PREFERENCES: Preferences = {
  tuneId: "",
  instruments: [],
  tempo: USUAL_TEMPO,
  conditions: DEFAULT_CONDITIONS,
};

let cached: Preferences | null = null;
const listeners = new Set<() => void>();

/**
 * Registers for changes of the preferences.
 *
 * @param listener - called after every change
 * @returns a function that ends the registration
 */
export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The preferences as stored in the browser.
 *
 * @returns the same object until the preferences change
 */
export function readPreferences(): Preferences {
  cached ??= load();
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
 * Remembers some choices and keeps the others.
 *
 * @param part - the choices that changed
 */
export function remember(part: Partial<Preferences>): void {
  cached = { ...readPreferences(), ...part };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached));
  } catch {
    // Storage full or blocked - the choices still hold until the page closes.
  }
  listeners.forEach((listener) => listener());
}

/**
 * Reads stored preferences, whatever state they are in.
 *
 * @param text - what was stored, or null
 * @returns the preferences - the default for everything missing or broken
 */
export function parsePreferences(text: string | null): Preferences {
  let preferences = DEFAULT_PREFERENCES;
  try {
    const data: unknown = JSON.parse(text ?? "null");
    if (isRecord(data)) {
      const stored = isRecord(data.conditions) ? data.conditions : {};
      const usual = DEFAULT_CONDITIONS;
      preferences = {
        tuneId: typeof data.tuneId === "string" ? data.tuneId : "",
        instruments: Array.isArray(data.instruments)
          ? data.instruments.map((program) =>
              isNumber(program) ? program : null,
            )
          : [],
        tempo: numberOr(data.tempo, USUAL_TEMPO),
        conditions: {
          pressure: numberOr(stored.pressure, usual.pressure),
          practice: numberOr(stored.practice, usual.practice),
          alcohol: numberOr(stored.alcohol, usual.alcohol),
          temperature: numberOr(stored.temperature, usual.temperature),
          precipitation: numberOr(stored.precipitation, usual.precipitation),
          wind: numberOr(stored.wind, usual.wind),
          intonation: Array.isArray(stored.intonation)
            ? stored.intonation.filter(isNumber)
            : [],
        },
      };
    }
  } catch {
    // Damaged - start with the defaults.
  }
  return preferences;
}

function load(): Preferences {
  let text: string | null = null;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked - start with the defaults.
  }
  return parsePreferences(text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function numberOr(value: unknown, fallback: number): number {
  return isNumber(value) ? value : fallback;
}
