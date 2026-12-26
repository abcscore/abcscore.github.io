/**
 * A folder on the user's own computer as the collection of tunes: picking
 * it, reading its ABC files and ringtones, writing them back and remembering the folder.
 *
 * @remarks
 * Uses the File System Access API, which Chrome and Edge on a computer
 * offer. Nothing leaves the device.
 *
 * @module
 */
import { isTuneFileName } from "./single-file";

/** A file of the folder, as the browser hands it out. */
type FileHandle = {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (text: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
};

/** A folder the user gave the page access to. */
export type FolderHandle = {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<FileHandle | FolderHandle>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FileHandle>;
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<FolderHandle>;
  isSameEntry?: (other: FolderHandle) => Promise<boolean>;
  removeEntry: (name: string) => Promise<void>;
  queryPermission?: (options: { mode: "readwrite" }) => Promise<string>;
  requestPermission?: (options: { mode: "readwrite" }) => Promise<string>;
};

/** One ABC file or ringtone of the folder. */
export type FolderFile = {
  /** Path inside the folder, with forward slashes. */
  path: string;
  text: string;
  /** When the file was last written, in milliseconds since 1970. */
  modified: number;
  /** Its size in bytes. */
  size: number;
};

/** What a folder holds, as far as the editor shows it. */
export type FolderContent = {
  /** The ABC files and ringtones, sorted by path. */
  files: FolderFile[];
  /** Every sub folder, also the empty ones - paths ending in a slash. */
  folders: string[];
};

/** The window of a browser that can open folders. */
type FolderWindow = {
  showDirectoryPicker?: (options: {
    id: string;
    mode: "readwrite";
  }) => Promise<FolderHandle>;
};

/** What the browser remembers the picked folder under. */
const PICKER_ID = "abcscore-tunes";
const DATABASE = "abcscore";
const STORE = "handles";
const HANDLE_KEY = "folder";
/** Folders that hold no tunes of the user: hidden ones and packages. */
const SKIPPED_FOLDER = /^\.|^node_modules$/;
/** How deep sub folders are looked into. */
const MAX_DEPTH = 4;
/** How many files of a folder are read at most. */
const MAX_FILES = 1000;
const GRANTED = "granted";

/**
 * Whether this browser can open a folder of the computer.
 *
 * @returns false e.g. in Firefox, Safari and on phones
 */
export function supportsFolders(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as FolderWindow).showDirectoryPicker === "function"
  );
}

/**
 * Lets the user pick a folder.
 *
 * @returns the folder - null if the user changed their mind
 */
export async function pickFolder(): Promise<FolderHandle | null> {
  let folder: FolderHandle | null = null;
  try {
    folder =
      (await (window as FolderWindow).showDirectoryPicker?.({
        id: PICKER_ID,
        mode: "readwrite",
      })) ?? null;
  } catch {
    // The user closed the dialog.
  }
  return folder;
}

/**
 * Whether the page may read and write the folder.
 *
 * @param folder - the folder
 * @param ask - whether to ask the user if it may not - needs a click
 * @returns whether access is granted now
 */
export async function hasAccess(
  folder: FolderHandle,
  ask: boolean,
): Promise<boolean> {
  const options = { mode: "readwrite" } as const;
  let state = GRANTED;
  try {
    state = (await folder.queryPermission?.(options)) ?? GRANTED;
    if (state !== GRANTED && ask) {
      state = (await folder.requestPermission?.(options)) ?? GRANTED;
    }
  } catch {
    state = "";
  }
  return state === GRANTED;
}

/**
 * Reads the ABC files and ringtones of a folder and its sub folders.
 *
 * @param folder - the folder
 * @param known - the files as read last time: unchanged ones are not read
 *   again and come back as the same objects
 * @returns the files and the sub folders, both sorted by path
 */
export async function readFolder(
  folder: FolderHandle,
  known: readonly FolderFile[] = [],
): Promise<FolderContent> {
  const before = new Map(known.map((file) => [file.path, file]));
  const content: FolderContent = { files: [], folders: [] };
  await collect(folder, "", 0, before, content);
  content.files.sort((a, b) => a.path.localeCompare(b.path, "de"));
  content.folders.sort((a, b) => a.localeCompare(b, "de"));
  return content;
}

/**
 * Whether two handles stand for the same folder.
 *
 * @param one - a folder
 * @param other - another folder
 * @returns false also where the browser cannot tell
 */
export async function sameFolder(
  one: FolderHandle,
  other: FolderHandle,
): Promise<boolean> {
  let same = false;
  try {
    same = (await one.isSameEntry?.(other)) ?? false;
  } catch {
    // Cannot tell - take them for different folders.
  }
  return same;
}

/**
 * Creates a sub folder.
 *
 * @param folder - the folder
 * @param path - path of the new folder inside it, with forward slashes
 */
export async function createFolder(
  folder: FolderHandle,
  path: string,
): Promise<void> {
  let parent = folder;
  for (const name of path.split("/").filter(Boolean)) {
    parent = await parent.getDirectoryHandle(name, { create: true });
  }
}

/**
 * Writes a file of the folder, creating it if needed.
 *
 * @param folder - the folder
 * @param path - path of the file inside the folder
 * @param text - its new content
 */
export async function writeFolderFile(
  folder: FolderHandle,
  path: string,
  text: string,
): Promise<void> {
  const { parent, name } = await locate(folder, path);
  const file = await parent.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(text);
  await writable.close();
}

/**
 * Deletes a file of the folder.
 *
 * @param folder - the folder
 * @param path - path of the file inside the folder
 */
export async function removeFolderFile(
  folder: FolderHandle,
  path: string,
): Promise<void> {
  const { parent, name } = await locate(folder, path);
  await parent.removeEntry(name);
}

/**
 * Remembers the open folders for the next visit.
 *
 * @param folders - the folders, none to forget them all
 */
export async function rememberFolders(
  folders: readonly FolderHandle[],
): Promise<void> {
  try {
    const store = await openStore("readwrite");
    store.put([...folders], HANDLE_KEY);
  } catch {
    // No database, e.g. in private mode - the folder is asked for again.
  }
}

/**
 * The folders of the last visit.
 *
 * @returns the folders - none if nothing is remembered
 */
export async function recallFolders(): Promise<FolderHandle[]> {
  let folders: FolderHandle[] = [];
  try {
    const store = await openStore("readonly");
    const stored = await new Promise<unknown>((resolve, reject) => {
      const request = store.get(HANDLE_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    // Earlier versions remembered a single folder.
    folders = (Array.isArray(stored) ? stored : [stored]).filter(
      Boolean,
    ) as FolderHandle[];
  } catch {
    // Nothing to recall.
  }
  return folders;
}

/** Adds the files and the folders below a folder to the content. */
async function collect(
  folder: FolderHandle,
  prefix: string,
  depth: number,
  before: ReadonlyMap<string, FolderFile>,
  content: FolderContent,
): Promise<void> {
  const files = content.files;
  for await (const entry of folder.values()) {
    const path = `${prefix}${entry.name}`;
    if (entry.kind === "directory") {
      if (depth < MAX_DEPTH && !SKIPPED_FOLDER.test(entry.name)) {
        content.folders.push(`${path}/`);
        await collect(entry, `${path}/`, depth + 1, before, content);
      }
    } else if (isTuneFileName(entry.name) && files.length < MAX_FILES) {
      const file = await entry.getFile();
      const known = before.get(path);
      const same =
        known?.modified === file.lastModified && known.size === file.size;
      files.push(
        same
          ? known
          : {
              path,
              text: await file.text(),
              modified: file.lastModified,
              size: file.size,
            },
      );
    }
  }
}

/** The folder a path leads into, and the name of the file there. */
async function locate(
  folder: FolderHandle,
  path: string,
): Promise<{ parent: FolderHandle; name: string }> {
  const names = path.split("/");
  let parent = folder;
  for (const name of names.slice(0, -1)) {
    parent = await parent.getDirectoryHandle(name);
  }
  return { parent, name: names.at(-1) ?? path };
}

/** Opens the store the folder is remembered in. */
function openStore(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () =>
      resolve(request.result.transaction(STORE, mode).objectStore(STORE));
    request.onerror = () => reject(request.error);
  });
}
