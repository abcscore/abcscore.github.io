/**
 * The files that are open in tabs, and what becomes of them.
 *
 * @module
 */

import type { Draft } from "./draft-store";
import type { History } from "./edit-history";
import { NO_HISTORY } from "./edit-history";
import { baseName } from "./file-names";
import type { MessageKey, Translate } from "./i18n/messages";
import { isRtttlFileName } from "./rtttl/format";
import { importRtttl } from "./rtttl/import";
import type { SingleFileHandle } from "./single-file";
import type { Tune } from "./tune-library";

/** Where an open file comes from. */
export type Origin = "example" | "folder" | "file";

/** A file that is open in a tab. */
export type Tab = {
  /** Stays the same as long as the tab shows the same file. */
  id: string;
  /** Counts how often the file was read anew - each time a fresh view. */
  revision: number;
  origin: Origin;
  /** Id of the open folder the file lies in, null for any other file. */
  rootId: string | null;
  /** Id in the list it was picked from, null for a single file. */
  libraryId: string | null;
  /**
   * The file on the computer that saving writes back to - only for a
   * single file dropped into the program, and only where the browser
   * allows it.
   */
  handle: SingleFileHandle | null;
  fileName: string;
  /** What the tempo of the tune is remembered under. */
  storageKey: string;
  /** The text as it is being edited: ABC, or RTTTL for a ringtone. */
  draft: string;
  /** The ABC text as it was opened or last saved. */
  saved: string;
  /** The ABC text as the folder last had it - only for its files. */
  disk: string;
  /** What can be undone and redone. */
  history: History;
  /** The key of a remark about the state of the file, empty for none. */
  notice: MessageKey | "";
  /**
   * Only a look, as in other editors: the next file opened from the list
   * takes the place of this tab - until it is edited or double clicked.
   */
  preview: boolean;
};

/** What separates the folders in the path of a file. */
const PATH_SEPARATOR = "/";

/** Key of what the examples are called where a folder name would stand. */
const EXAMPLES_NAME: MessageKey = "shell.filePath.examples";

/** Key of what stands there for a single file that saving writes back to. */
const SINGLE_NAME: MessageKey = "shell.filePath.singleFile";

/** Key of what stands there for a file without a place to save it to. */
const UNPLACED_NAME: MessageKey = "shell.filePath.unplaced";

/** Key of the remark on a file that was changed behind the program's back. */
export const CHANGED_OUTSIDE: MessageKey = "shell.filePath.changedOutside";

/** Key of the remark on changes that were lost and are back. */
export const RECOVERED: MessageKey = "shell.filePath.recovered";

/** Whether a tab has changes that are not saved yet. */
export function isDirty(tab: Tab): boolean {
  return tab.draft !== tab.saved;
}

/** What is kept of a tab with changes, in case the program ends. */
export function draftOf(tab: Tab): Draft {
  return {
    tabId: tab.id,
    rootId: tab.rootId,
    libraryId: tab.libraryId,
    handle: tab.handle,
    fileName: tab.fileName,
    text: tab.draft,
    saved: tab.saved,
  };
}

/** The id of the tab of a tune from a list. */
export function tabId(origin: Origin, tuneId: string): string {
  return `${origin}:${tuneId}`;
}

/** A fresh tab for a tune from a list. */
export function tabFor(tune: Tune, origin: Origin, rootId: string | null): Tab {
  const id = tabId(origin, tune.id);
  return {
    id,
    revision: 0,
    origin,
    rootId: origin === "folder" ? rootId : null,
    libraryId: tune.id,
    handle: null,
    fileName: tune.fileName,
    storageKey: origin === "folder" ? id : tune.id,
    draft: tune.abc,
    saved: tune.abc,
    disk: tune.abc,
    history: NO_HISTORY,
    notice: "",
    preview: false,
  };
}

/**
 * What becomes of a tab when the folder was read anew.
 *
 * @param tab - the tab
 * @param tune - its file as the folder has it now, if it is still there
 * @returns the tab to go on with - none for a file that is gone and has no
 *   changes to lose
 */
export function followed(tab: Tab, tune: Tune | undefined): Tab[] {
  let kept: Tab[];
  if (tab.origin !== "folder") {
    kept = [tab];
  } else if (!tune) {
    kept = isDirty(tab) ? [tab] : [];
  } else {
    kept = [withDiskText(tab, tune.abc)];
  }
  return kept;
}

/**
 * A tab after its file was read again.
 *
 * @param tab - the tab
 * @param text - what the file holds now
 * @returns the tab with the new text, unless it has changes to lose - the
 *   tab itself if nothing is new
 */
export function withDiskText(tab: Tab, text: string): Tab {
  let next = tab;
  if (text !== tab.disk && text === tab.draft) {
    next = { ...tab, saved: text, disk: text, notice: "" };
  } else if (text !== tab.disk && isDirty(tab)) {
    next = { ...tab, disk: text, notice: CHANGED_OUTSIDE };
  } else if (text !== tab.disk) {
    next = {
      ...tab,
      revision: tab.revision + 1,
      draft: text,
      saved: text,
      disk: text,
      history: NO_HISTORY,
    };
  }
  return next;
}

/** Where a file lies: its folder or collection first, its name last. */
export function pathParts(tab: Tab, t: Translate): string[] {
  const parts = tab.fileName.split(PATH_SEPARATOR);
  if (tab.rootId) {
    parts.unshift(tab.rootId);
  } else if (tab.origin === "example") {
    parts.unshift(t(EXAMPLES_NAME));
  } else {
    // The browser never tells where a single file lies on the computer.
    parts.unshift(t(tab.handle ? SINGLE_NAME : UNPLACED_NAME));
  }
  return parts;
}

/** What saving does with a file, as the key of the text of the menu entry. */
export function saveLabel(tab: Tab, hasFolder: boolean): MessageKey {
  let label: MessageKey = "shell.menu.file.saveAsDownload";
  if (tab.origin === "folder" || tab.handle) {
    label = "shell.menu.file.save";
  } else if (hasFolder) {
    label = "shell.menu.file.saveIntoFolder";
  }
  return label;
}

/** The notes of a file as ABC - a ringtone is turned into it. */
export function abcOf(tab: Tab): string {
  return isRtttlFileName(tab.fileName)
    ? (importRtttl(tab.draft, baseName(tab.fileName)) ?? "")
    : tab.draft;
}
