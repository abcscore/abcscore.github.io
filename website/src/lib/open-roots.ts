/**
 * The folders that are open, and their files as entries of the list.
 *
 * @module
 */

import { parseAbcHeader } from "./abc-header";
import { endingOf } from "./file-names";
import type { GitState } from "./git-status";
import type { Translate } from "./i18n/messages";
import type { FolderContent, FolderHandle } from "./tune-folder";
import type { Tune } from "./tune-library";

/** A folder that is open, with what was read of it last. */
export type Root = FolderContent & {
  /** Tells the open folders apart. */
  id: string;
  /** What git says about the folder - null if it is no repository. */
  git: GitState | null;
  handle: FolderHandle;
};

/** The files of an open folder as entries of the list, one per file. */
export function tunesOfRoot(root: Root): Tune[] {
  return root.files.map((file) => fileTune(root.id, file.path, file.text));
}

/** A whole file as one entry: its text is edited and saved as it is. */
export function fileTune(rootId: string, path: string, text: string): Tune {
  const abc = text.replaceAll("\r\n", "\n");
  const header = parseAbcHeader(abc);
  return {
    id: `${rootId}:${path}`,
    fileName: path,
    index: 0,
    title: header.title || path,
    composer: header.composer,
    abc,
  };
}

/** The id of the open folder a tune of the list lies in, if any. */
export function rootIdOf(roots: readonly Root[], tune: Tune): string | null {
  return roots.find((root) => tune.id.startsWith(`${root.id}:`))?.id ?? null;
}

/** Whether a folder still holds what was read of it last time. */
export function sameContent(root: Root, content: FolderContent): boolean {
  return (
    content.files.length === root.files.length &&
    content.files.every((file, index) => file === root.files[index]) &&
    content.folders.join("\n") === root.folders.join("\n")
  );
}

/**
 * A name for the copy of a file.
 *
 * @param t - gives the texts of the language spoken
 * @param path - the path of the file to copy
 * @param taken - the paths that exist already, in lower case
 * @returns the path with the word for a copy behind the name, numbered if
 *   needed
 */
export function copyPath(
  t: Translate,
  path: string,
  taken: readonly string[],
): string {
  const ending = endingOf(path);
  const stem = path.toLowerCase().endsWith(ending.toLowerCase())
    ? path.slice(0, -ending.length)
    : path;
  let count = 1;
  let copy = `${t("shell.copy.name", { name: stem })}${ending}`;
  while (taken.includes(copy.toLowerCase())) {
    count += 1;
    copy = `${t("shell.copy.numberedName", { name: stem, count })}${ending}`;
  }
  return copy;
}
