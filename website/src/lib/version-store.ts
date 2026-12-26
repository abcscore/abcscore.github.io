/**
 * Earlier states of the files, kept on the device with every saving, so
 * that one of them can be brought back.
 *
 * @remarks
 * Nothing here fails: without a database, e.g. in private mode, there are
 * just no earlier states.
 *
 * @module
 */

/** A state of a file. */
export type Version = {
  /** What the file is remembered under. */
  file: string;
  /** When it was saved, in milliseconds since 1970. */
  savedAt: number;
  text: string;
};

const DATABASE = "abcscore-versions";
const STORE = "versions";
/** Finds the states of one file. */
const FILE_INDEX = "file";

const HOUR = 3_600_000;
const HOURS_PER_DAY = 24;
const DAY = HOURS_PER_DAY * HOUR;

/** The most states that are kept of a file. */
const MOST_VERSIONS = 100;

/**
 * Says which states of a file are worth keeping.
 *
 * @remarks
 * All of the last hour, then the last one of every hour, and after a day the
 * last one of every day - else saving by itself would push the old ones out
 * soon.
 *
 * @param versions - the states of one file, the newest first
 * @param now - the time, in milliseconds since 1970
 * @returns the states to keep, the newest first
 */
export function thinned(versions: readonly Version[], now: number): Version[] {
  const taken = new Set<string>();
  return versions
    .filter(({ savedAt }) => {
      const age = now - savedAt;
      let slot = String(savedAt);
      if (age > DAY) {
        slot = `day ${Math.floor(savedAt / DAY)}`;
      } else if (age > HOUR) {
        slot = `hour ${Math.floor(savedAt / HOUR)}`;
      }
      const free = !taken.has(slot);
      taken.add(slot);
      return free;
    })
    .slice(0, MOST_VERSIONS);
}

/**
 * Keeps what is saved, and what was there before if that is not known yet.
 *
 * @param file - what the file is remembered under
 * @param before - its text before the saving
 * @param text - its text now
 */
export async function keepVersion(
  file: string,
  before: string,
  text: string,
): Promise<void> {
  const now = Date.now();
  await inStore((store, stored) => {
    const known = newestFirst(stored);
    const added = [text, before].filter(
      (state, index, all) =>
        state.trim() !== "" &&
        all.indexOf(state) === index &&
        known[0]?.text !== state &&
        // The state before is new only if something else has changed it.
        (index === 0 || !known.some((version) => version.text === state)),
    );
    const versions = [
      ...added.map((state) => ({
        file,
        text: state,
        savedAt: state === text ? now : now - 1,
      })),
      ...known,
    ];
    const kept = new Set(thinned(versions, now));
    for (const version of versions) {
      if (kept.has(version)) {
        store.put(version, keyOf(version));
      } else {
        store.delete(keyOf(version));
      }
    }
  }, file);
}

/**
 * The states of a file.
 *
 * @param file - what the file is remembered under
 * @returns the states, the newest first
 */
export async function versionsOf(file: string): Promise<Version[]> {
  let versions: Version[] = [];
  await inStore((_store, stored) => {
    versions = newestFirst(stored);
  }, file);
  return versions;
}

/**
 * Takes the states of a file along to its new name.
 *
 * @param from - what the file was remembered under
 * @param to - what it is remembered under now
 */
export async function moveVersions(from: string, to: string): Promise<void> {
  await inStore((store, stored) => {
    for (const version of stored) {
      store.delete(keyOf(version));
      store.put({ ...version, file: to }, keyOf({ ...version, file: to }));
    }
  }, from);
}

function newestFirst(versions: readonly Version[]): Version[] {
  return versions.toSorted((one, other) => other.savedAt - one.savedAt);
}

function keyOf({ file, savedAt }: Version): string {
  return `${file}|${savedAt}`;
}

/** Changes the states of one file in one go: all of it happens, or nothing. */
async function inStore(
  change: (store: IDBObjectStore, stored: Version[]) => void,
  file: string,
): Promise<void> {
  try {
    const database = await openDatabase();
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(STORE, "readwrite");
        const store = transaction.objectStore(STORE);
        const request = store.index(FILE_INDEX).getAll(file);
        request.onsuccess = () => change(store, request.result as Version[]);
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
    } finally {
      database.close();
    }
  } catch {
    // No database or no room: there are just no earlier states.
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE).createIndex(FILE_INDEX, "file");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
