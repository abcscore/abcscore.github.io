/**
 * Unsaved changes, kept on the device while they are being made: after a
 * crash or a power cut they are there again.
 *
 * @remarks
 * Every window keeps its own drafts and holds a lock as long as it lives.
 * Drafts whose window is gone were left behind and are taken over by the
 * next window that starts. Nothing here fails: without a database, e.g. in
 * private mode, there is just nothing to bring back.
 *
 * @module
 */
import type { SingleFileHandle } from "./single-file";

/** An open file with changes that are not saved. */
export type Draft = {
  /** Id of the tab that shows the file. */
  tabId: string;
  /** Id of the open folder the file lies in, null for any other file. */
  rootId: string | null;
  /** Id in the list the file was picked from, null for a single file. */
  libraryId: string | null;
  /** The single file saving writes back to, if there is one. */
  handle: SingleFileHandle | null;
  fileName: string;
  /** The text with the changes. */
  text: string;
  /** The text as it was opened or last saved. */
  saved: string;
};

/** A draft with the window it belongs to. */
type StoredDraft = Draft & { windowId: string };

/** What becomes of a draft that was left behind. */
export type DraftPlace =
  /** Its folder still waits to be opened. */
  | "wait"
  /** The file holds the changes already: nothing to bring back. */
  | "done"
  /** Into the file it belongs to. */
  | "file"
  /** Into the file, which was changed by something else in the meantime. */
  | "changedFile"
  /** Its file is not there: it opens on its own, without a place. */
  | "loose";

const DATABASE = "abcscore-drafts";
const STORE = "drafts";
/** How the names of the locks start that windows hold. */
const LOCK_PREFIX = "abcscore-window:";

/** Tells this window from the others - set as soon as it is needed. */
let ownWindow = "";

/**
 * Says where a draft goes that was left behind.
 *
 * @param draft - the draft
 * @param current - the text of its file as it is now, null if the file is
 *   not there
 * @param waiting - whether its folder still waits for the user to open it
 * @returns what to do with the draft
 */
export function placeOfDraft(
  draft: Draft,
  current: string | null,
  waiting: boolean,
): DraftPlace {
  let place: DraftPlace = "file";
  if (current === draft.text) {
    place = "done";
  } else if (current !== null && current !== draft.saved) {
    place = "changedFile";
  } else if (current === null && waiting) {
    place = "wait";
  } else if (current === null && draft.libraryId !== null) {
    place = "loose";
  }
  return place;
}

/**
 * Keeps the drafts of this window - instead of all it kept before.
 *
 * @param drafts - every open file with changes
 */
export async function keepDrafts(drafts: readonly Draft[]): Promise<void> {
  try {
    const own = claimWindow();
    await inStore((store, stored) => {
      const keys = new Set(drafts.map((draft) => keyOf(own, draft)));
      for (const draft of stored) {
        if (draft.windowId === own && !keys.has(keyOf(own, draft))) {
          store.delete(keyOf(own, draft));
        }
      }
      for (const draft of drafts) {
        store.put({ ...draft, windowId: own }, keyOf(own, draft));
      }
    });
  } catch {
    // No database or no room: the changes live in the window alone.
  }
}

/**
 * Takes over the drafts that windows left behind which are gone.
 *
 * @returns the drafts - from now on they belong to this window
 */
export async function takeDrafts(): Promise<Draft[]> {
  let taken: StoredDraft[] = [];
  try {
    const own = claimWindow();
    const alive = await openWindows();
    await inStore((store, stored) => {
      taken = stored.filter(
        ({ windowId }) => windowId === own || !alive.has(windowId),
      );
      for (const draft of taken) {
        store.delete(keyOf(draft.windowId, draft));
        store.put({ ...draft, windowId: own }, keyOf(own, draft));
      }
    });
  } catch {
    // Nothing to bring back.
  }
  return taken;
}

/** The id of this window - the first time it takes a lock for its life. */
function claimWindow(): string {
  if (ownWindow === "") {
    // Not randomUUID(), which plain http pages do not have.
    ownWindow = `${Date.now()}-${Math.random()}`;
    void navigator.locks
      ?.request(LOCK_PREFIX + ownWindow, () => new Promise(() => undefined))
      .catch(() => undefined);
  }
  return ownWindow;
}

/** The ids of the windows that are open now. */
async function openWindows(): Promise<Set<string>> {
  const { held = [] } = (await navigator.locks?.query()) ?? {};
  return new Set(held.map(({ name = "" }) => name.slice(LOCK_PREFIX.length)));
}

function keyOf(windowId: string, { tabId }: Draft): string {
  return `${windowId}|${tabId}`;
}

/** Changes the store in one go: all of it happens, or nothing. */
async function inStore(
  change: (store: IDBObjectStore, stored: StoredDraft[]) => void,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      const store = transaction.objectStore(STORE);
      const request = store.getAll();
      request.onsuccess = () => change(store, request.result as StoredDraft[]);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
