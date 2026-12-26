/**
 * How well somebody played along with the tunes so far, kept in the
 * browser's storage.
 *
 * @module
 */

/** How one try went. */
export type PracticeResult = {
  /** When it started, in milliseconds since 1970 - tells it from others. */
  at: number;
  /** How many notes were judged, and how many of them were right. */
  right: number;
  all: number;
  /** In beats per minute. */
  tempo: number;
  /** The measures that were repeated - null for the whole tune. */
  measures: { first: number; last: number } | null;
};

/** The tries by what the tune is remembered under, the newest first. */
export type PracticeLog = Readonly<Record<string, readonly PracticeResult[]>>;

/** Name of the entry in the browser's storage. */
const STORAGE_KEY = "abcscore.practice.v1";

/** The most tries that are kept of a tune. */
const MOST_RESULTS = 20;

/** The most tunes that are kept, those not played for longest go first. */
const MOST_TUNES = 200;

const EMPTY_LOG: PracticeLog = {};
const NO_RESULTS: readonly PracticeResult[] = [];

/** The storage text the current log was read from. */
let cachedText: string | null = null;
let cachedLog = EMPTY_LOG;
const listeners = new Set<() => void>();

/**
 * Reads a log from its stored text, tolerating anything broken.
 *
 * @param text - the stored JSON, or null if nothing is stored
 * @returns the log, with everything unusable left out
 */
export function parseLog(text: string | null): PracticeLog {
  let log = EMPTY_LOG;
  try {
    const data: unknown = JSON.parse(text ?? "null");
    if (isRecord(data)) {
      log = Object.fromEntries(
        Object.entries(data)
          .map(([tune, results]) => [
            tune,
            Array.isArray(results) ? results.flatMap(readResult) : [],
          ])
          .filter(([, results]) => results.length > 0),
      ) as PracticeLog;
    }
  } catch {
    // Not JSON - start over.
  }
  return log;
}

/**
 * Adds a try to a log - or more notes to one that is in it.
 *
 * @param log - the tries so far
 * @param tune - what the tune is remembered under
 * @param result - the try; of a known one only the notes are taken over
 * @returns the new log, without what is too old
 */
export function withResult(
  log: PracticeLog,
  tune: string,
  result: PracticeResult,
): PracticeLog {
  const known = log[tune] ?? NO_RESULTS;
  const same = known.find(({ at }) => at === result.at);
  const { right, all } = result;
  const results = same
    ? known.map((other) => (other === same ? { ...same, right, all } : other))
    : [result, ...known].slice(0, MOST_RESULTS);
  const others = Object.entries(log)
    .filter(([name]) => name !== tune)
    .sort(([, [one]], [, [other]]) => other.at - one.at)
    .slice(0, MOST_TUNES - 1);
  return Object.fromEntries([[tune, results], ...others]);
}

/**
 * Registers for changes of the log - for `useSyncExternalStore`.
 *
 * @param listener - called after every change, also from other tabs
 * @returns a function that ends the registration
 */
export function subscribeLog(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/**
 * The tries of a tune - for `useSyncExternalStore`.
 *
 * @param tune - what the tune is remembered under
 * @returns the tries, the newest first - the same list until it changes
 */
export function resultsOf(tune: string): readonly PracticeResult[] {
  return readLog()[tune] ?? NO_RESULTS;
}

/**
 * The tries where there is no browser.
 *
 * @returns none
 */
export function noResults(): readonly PracticeResult[] {
  return NO_RESULTS;
}

/**
 * Keeps how a try went.
 *
 * @param tune - what the tune is remembered under
 * @param result - the try
 */
export function keepResult(tune: string, result: PracticeResult): void {
  writeLog(withResult(readLog(), tune, result));
}

/**
 * Forgets the tries of a tune.
 *
 * @param tune - what the tune is remembered under
 */
export function forgetResults(tune: string): void {
  const log = { ...readLog() };
  delete log[tune];
  writeLog(log);
}

/**
 * Takes the tries of a tune along to its new name.
 *
 * @param from - what the tune was remembered under
 * @param to - what it is remembered under now
 */
export function moveResults(from: string, to: string): void {
  const { [from]: results, ...others } = readLog();
  if (results) {
    writeLog({ ...others, [to]: results });
  }
}

function readLog(): PracticeLog {
  let text = cachedText;
  try {
    text = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked, e.g. in private mode - keep what is in memory.
  }
  if (text !== cachedText) {
    cachedText = text;
    cachedLog = parseLog(text);
  }
  return cachedLog;
}

function writeLog(log: PracticeLog): void {
  const text = JSON.stringify(log);
  try {
    window.localStorage.setItem(STORAGE_KEY, text);
    cachedText = text;
  } catch {
    // Storage full or blocked - it still holds until the page closes.
  }
  cachedLog = log;
  listeners.forEach((listener) => listener());
}

/** A stored try - nothing if it is unusable. */
function readResult(data: unknown): PracticeResult[] {
  let results: PracticeResult[] = [];
  if (isRecord(data)) {
    const { at, right, all, tempo, measures } = data;
    if ([at, right, all, tempo].every(Number.isFinite) && Number(all) > 0) {
      const passage =
        isRecord(measures) &&
        [measures.first, measures.last].every(Number.isFinite)
          ? { first: Number(measures.first), last: Number(measures.last) }
          : null;
      results = [
        {
          at: Number(at),
          right: Number(right),
          all: Number(all),
          tempo: Number(tempo),
          measures: passage,
        },
      ];
    }
  }
  return results;
}

function isRecord(data: unknown): data is Record<string, unknown> {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
