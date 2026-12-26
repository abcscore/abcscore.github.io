/**
 * Single files of the user's computer, opened on their own - outside any
 * open folder, as dropping a file into an editor does: reading what was
 * dropped and writing the file back to where it came from.
 *
 * @remarks
 * Only Chrome and Edge hand out a handle to write back to. Elsewhere a
 * dropped file opens all the same, saving then works as for any file
 * without a place.
 *
 * @module
 */
import { isRtttlFileName, RTTTL_ENDINGS } from "./rtttl/format";
import { ABC_EXTENSION } from "./tune-library";

/** A file of the computer the page may write back to. */
export type SingleFileHandle = {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (text: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
  queryPermission?: (options: { mode: "readwrite" }) => Promise<string>;
  requestPermission?: (options: { mode: "readwrite" }) => Promise<string>;
  isSameEntry?: (other: SingleFileHandle) => Promise<boolean>;
};

/** One entry of a drop, as the browser's DataTransferItem has it. */
export type DropItem = {
  kind: string;
  getAsFile: () => File | null;
  /** Only in Chrome and Edge. */
  getAsFileSystemHandle?: () => Promise<{ kind: string } | null>;
};

/** A dropped file, with the way back to it where the browser gives one. */
export type DroppedFile = {
  file: File;
  handle: SingleFileHandle | null;
};

/** What came of a drop. */
export type Drop = {
  files: DroppedFile[];
  /** How many files were no tunes, or were folders. */
  skipped: number;
};

/** The window where it offers its own dialog to pick a file. */
type PickerWindow = {
  showOpenFilePicker?: (options: {
    id: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<SingleFileHandle[]>;
};

/** A folder that can tell where a file lies in it. */
type Resolving = {
  resolve?: (file: SingleFileHandle) => Promise<string[] | null>;
};

/** What the dialog remembers its last folder under. */
const PICKER_ID = "abcscore-file";

/** The endings of files that are opened as tunes, as "Datei öffnen" does. */
export const TUNE_ENDINGS = [ABC_EXTENSION, ...RTTTL_ENDINGS];
const GRANTED = "granted";

/** What was read of a file last, to read it again only after a change. */
const lastRead = new WeakMap<
  SingleFileHandle,
  { modified: number; size: number; text: string }
>();

/**
 * What the dialog calls the tune files, unless the caller names them in
 * the language spoken - the text of the key "library.picker.abcFiles".
 */
const DEFAULT_DESCRIPTION = "ABC-Noten";

/**
 * Whether a file is opened as a tune.
 *
 * @param name - the name of the file
 * @returns true for ABC files and ringtones
 */
export function isTuneFileName(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    isRtttlFileName(name) ||
    (lower.endsWith(ABC_EXTENSION) && lower.length > ABC_EXTENSION.length)
  );
}

/**
 * The tunes among what was dropped on the page.
 *
 * @remarks
 * Must be called in the drop event itself: the browser empties the drop as
 * soon as the event is over, so every file and handle is asked for before
 * anything is waited for.
 *
 * @param items - the entries of the drop
 * @returns the tune files, each with its handle or null
 */
export async function takeDroppedFiles(
  items: ArrayLike<DropItem>,
): Promise<Drop> {
  const taken = Array.from(items)
    .filter((entry) => entry.kind === "file")
    .map((entry) => ({
      file: entry.getAsFile(),
      handle: entry.getAsFileSystemHandle?.() ?? Promise.resolve(null),
    }));
  const drop: Drop = { files: [], skipped: 0 };
  for (const { file, handle } of taken) {
    const resolved = await handle.catch(() => null);
    if (
      file &&
      isTuneFileName(file.name) &&
      (resolved === null || resolved.kind === "file")
    ) {
      drop.files.push({ file, handle: resolved as SingleFileHandle | null });
    } else {
      drop.skipped++;
    }
  }
  return drop;
}

/**
 * Whether the browser can pick a file in a way that it can be written
 * back to.
 */
export function supportsFilePicker(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as PickerWindow).showOpenFilePicker === "function"
  );
}

/**
 * Lets the user pick a tune file of the computer.
 *
 * @param description - what the dialog calls the tune files, in the
 *   language spoken - German if left out
 * @returns the file with the way back to it - null if the user closed the
 *   dialog or the browser has none of its own
 */
export async function pickSingleFile(
  description: string = DEFAULT_DESCRIPTION,
): Promise<DroppedFile | null> {
  let picked: DroppedFile | null = null;
  try {
    const [handle] =
      (await (window as PickerWindow).showOpenFilePicker?.({
        id: PICKER_ID,
        types: [
          {
            description,
            accept: { "text/vnd.abc": TUNE_ENDINGS },
          },
        ],
      })) ?? [];
    picked = handle ? { file: await handle.getFile(), handle } : null;
  } catch {
    // The user closed the dialog.
  }
  return picked;
}

/**
 * Where a file lies inside a folder.
 *
 * @param folder - a folder the page has access to
 * @param file - a file of the computer
 * @returns the path from the folder to the file, with "/" between the
 *   parts - null if the file lies elsewhere or the browser cannot tell
 */
export async function pathInFolder(
  folder: object,
  file: SingleFileHandle,
): Promise<string | null> {
  let parts: string[] | null = null;
  try {
    parts = (await (folder as Resolving).resolve?.(file)) ?? null;
  } catch {
    // Cannot tell - take the file for one from elsewhere.
  }
  return parts && parts.length > 0 ? parts.join("/") : null;
}

/**
 * Reads a file as it is on the computer right now.
 *
 * @param handle - the file
 * @returns its text with plain line breaks - null if it cannot be read, e.g.
 *   because it is gone or the page has no access any more
 */
export async function readSingleFile(
  handle: SingleFileHandle,
): Promise<string | null> {
  let text: string | null = null;
  try {
    const file = await handle.getFile();
    const { lastModified: modified, size } = file;
    const known = lastRead.get(handle);
    text =
      known?.modified === modified && known.size === size
        ? known.text
        : (await file.text()).replaceAll("\r\n", "\n");
    lastRead.set(handle, { modified, size, text });
  } catch {
    // Nothing to go by: the tab stays as it is.
  }
  return text;
}

/**
 * Writes a file back, asking the user for access if the page has none yet.
 *
 * @param handle - the file
 * @param text - its new content
 * @returns false if the user did not allow it - then nothing was written
 */
export async function writeSingleFile(
  handle: SingleFileHandle,
  text: string,
): Promise<boolean> {
  const options = { mode: "readwrite" } as const;
  let state = (await handle.queryPermission?.(options)) ?? GRANTED;
  if (state !== GRANTED) {
    state = (await handle.requestPermission?.(options)) ?? GRANTED;
  }
  const allowed = state === GRANTED;
  if (allowed) {
    const writable = await handle.createWritable();
    await writable.write(text);
    await writable.close();
  }
  return allowed;
}

/**
 * Whether two handles stand for the same file.
 *
 * @param one - a file
 * @param other - another file
 * @returns false also where the browser cannot tell
 */
export async function sameFile(
  one: SingleFileHandle,
  other: SingleFileHandle,
): Promise<boolean> {
  let same = false;
  try {
    same = (await one.isSameEntry?.(other)) ?? false;
  } catch {
    // Cannot tell - take them for different files.
  }
  return same;
}
