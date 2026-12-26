/**
 * The collection of tunes: splitting files into tunes and searching them.
 *
 * @module
 */
import { parseAbcHeader } from "./abc-header";

/** One tune of the collection. */
export type Tune = {
  /** Unique within the collection: the file path and the place in the file. */
  id: string;
  /** Path of the file inside the tunes folder, with forward slashes. */
  fileName: string;
  /** Which tune of its file it is, counting from 0. */
  index: number;
  /** Title from the tune, or the file name if it has none. */
  title: string;
  /** Composer from the tune, empty if it names none. */
  composer: string;
  /** The ABC text of this tune alone. */
  abc: string;
};

/** A file of the collection with the tunes it holds. */
export type TuneFileNode = {
  /** The name of the file, without the folders it lies in. */
  name: string;
  /** Path of the file inside the tunes folder, with forward slashes. */
  path: string;
  tunes: Tune[];
};

/** A folder of the collection with what lies in it. */
export type TuneFolderNode = {
  name: string;
  /** Path inside the tunes folder, ending in a slash - empty for the top. */
  path: string;
  folders: TuneFolderNode[];
  files: TuneFileNode[];
};

/** What the name of a file with ABC tunes ends in. */
export const ABC_EXTENSION = ".abc";

/** What a new tune holds: four measures of quarter rests to write over. */
const EMPTY_MEASURES = Array.from({ length: 4 }, () => "z2 z2 z2 z2").join(
  " | ",
);

/** Starts every tune of a file. */
const TUNE_START = /^X:/m;

/** Where one tune ends and the next begins. */
const TUNE_BOUNDARY = /^(?=X:)/m;

/** The marks that normalizing splits off a letter, e.g. the dots of `ö`. */
const COMBINING_MARKS = /\p{M}/gu;

/** The byte order mark some editors put at the start of a file. */
const BYTE_ORDER_MARK = "\uFEFF";

/**
 * Turns the text of one ABC file into its tunes.
 *
 * @param fileName - path of the file inside the tunes folder
 * @param text - the content of the file, may hold several tunes
 * @returns one entry per tune - none for a file without notes
 */
export function tunesOfFile(fileName: string, text: string): Tune[] {
  return splitTunes(text).map((abc, index) => {
    const header = parseAbcHeader(abc);
    return {
      id: `${fileName}#${index}`,
      fileName,
      index,
      title: header.title || fileName,
      composer: header.composer,
      abc,
    };
  });
}

/**
 * Filters the tunes by a search text.
 *
 * @remarks
 * Every word of the query has to occur in the title, the composer or the
 * file name. Case and accents do not matter, so `floete` does not find
 * `Flöte`, but `flote` does.
 *
 * @param tunes - the tunes to search
 * @param query - what the user typed; empty finds everything
 * @returns the matching tunes, in their given order
 */
export function searchTunes(tunes: readonly Tune[], query: string): Tune[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return tunes.filter((tune) => {
    const haystack = normalize(
      `${tune.title} ${tune.composer} ${tune.fileName}`,
    );
    return words.every((word) => haystack.includes(word));
  });
}

/**
 * Orders tunes by title, the way a German index does.
 *
 * @param tunes - the tunes, left untouched
 * @returns a sorted copy
 */
export function sortTunes(tunes: readonly Tune[]): Tune[] {
  return [...tunes].sort(
    (a, b) =>
      a.title.localeCompare(b.title, "de", { numeric: true }) ||
      a.id.localeCompare(b.id),
  );
}

/**
 * Arranges tunes the way their files lie in folders.
 *
 * @param tunes - the tunes, each with the path of its file
 * @param folders - folders to show although they hold no tune, as paths
 *   ending in a slash
 * @returns the top folder - folders first, everything sorted by name, the
 *   tunes of a file in the order of the file
 */
export function tuneTree(
  tunes: readonly Tune[],
  folders: readonly string[] = [],
): TuneFolderNode {
  const root: TuneFolderNode = { name: "", path: "", folders: [], files: [] };
  for (const tune of tunes) {
    const names = tune.fileName.split("/");
    const folder = folderAt(root, names.slice(0, -1));
    let file = folder.files.find((other) => other.path === tune.fileName);
    if (!file) {
      file = { name: names.at(-1) ?? "", path: tune.fileName, tunes: [] };
      folder.files.push(file);
    }
    file.tunes.push(tune);
  }
  for (const path of folders) {
    folderAt(root, path.split("/").filter(Boolean));
  }
  sortFolder(root);
  return root;
}

/**
 * Puts a changed tune back into the text of its file.
 *
 * @param text - the content of the file, may hold several tunes
 * @param index - which of its tunes changed, counting from 0
 * @param abc - the new ABC text of that tune
 * @returns the file with that tune replaced and everything else as it was
 */
export function replaceTune(text: string, index: number, abc: string): string {
  const parts = text.replace(BYTE_ORDER_MARK, "").split(TUNE_BOUNDARY);
  let count = -1;
  const replaced = parts.map((part) => {
    count += TUNE_START.test(part) ? 1 : 0;
    const hit = TUNE_START.test(part) && count === index;
    // An empty line keeps the tune apart from the next one in the file.
    return hit
      ? `${abc.trimEnd()}\n${/\n\s*\n$/.test(part) ? "\n" : ""}`
      : part;
  });
  return TUNE_START.test(text.replace(BYTE_ORDER_MARK, ""))
    ? replaced.join("")
    : `${abc.trimEnd()}\n`;
}

/**
 * A file name for a new tune.
 *
 * @param title - the title of the tune
 * @param taken - the file names there are already, compared without case
 * @param ending - what the name ends in
 * @returns a name with that ending that is not taken
 */
export function fileNameFor(
  title: string,
  taken: readonly string[],
  ending: string = ABC_EXTENSION,
): string {
  const base =
    normalize(title)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "stueck";
  const used = new Set(taken.map((name) => name.toLowerCase()));
  let name = `${base}${ending}`;
  for (let number = 2; used.has(name); number++) {
    name = `${base}-${number}${ending}`;
  }
  return name;
}

/**
 * The ABC text a new tune starts with: four empty measures.
 *
 * @param title - the title of the tune
 * @returns the ABC text
 */
export function newTuneAbc(title: string): string {
  return `X:1\nT:${title.trim()}\nM:4/4\nL:1/8\nQ:1/4=100\nK:C\n${EMPTY_MEASURES} |]\n`;
}

/** The folder a chain of names leads to, made on the way where missing. */
function folderAt(
  root: TuneFolderNode,
  names: readonly string[],
): TuneFolderNode {
  let folder = root;
  for (const name of names) {
    let next = folder.folders.find((other) => other.name === name);
    if (!next) {
      next = { name, path: `${folder.path}${name}/`, folders: [], files: [] };
      folder.folders.push(next);
    }
    folder = next;
  }
  return folder;
}

/** Sorts a folder and all below it by name, the way a file explorer does. */
function sortFolder(folder: TuneFolderNode): void {
  const byName = (a: { name: string }, b: { name: string }): number =>
    a.name.localeCompare(b.name, "de", { numeric: true });
  folder.folders.sort(byName);
  folder.files.sort(byName);
  for (const file of folder.files) {
    file.tunes.sort((a, b) => a.index - b.index);
  }
  folder.folders.forEach(sortFolder);
}

/** The tunes of a file, each starting at its `X:` field. */
function splitTunes(text: string): string[] {
  const clean = text.replace(BYTE_ORDER_MARK, "").trim();
  let tunes: string[];
  if (TUNE_START.test(clean)) {
    tunes = clean
      .split(TUNE_BOUNDARY)
      .filter((part) => TUNE_START.test(part))
      .map((part) => `${part.trim()}\n`);
  } else {
    tunes = clean ? [`${clean}\n`] : [];
  }
  return tunes;
}

/** Lower case and without accents, for comparing. */
function normalize(text: string): string {
  return text.normalize("NFD").replace(COMBINING_MARKS, "").toLowerCase();
}
