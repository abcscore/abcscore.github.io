/**
 * The names of files: their folders, their endings and what is allowed.
 *
 * @module
 */

import { isTuneFileName } from "./single-file";
import { ABC_EXTENSION } from "./tune-library";

/** The characters Windows does not allow in the name of a file or folder. */
export const FORBIDDEN_IN_NAMES = /[\\/:*?"<>|]/;
export const ALL_FORBIDDEN = new RegExp(FORBIDDEN_IN_NAMES, "g");

/** The ending of a file name, which other formats of it do not take over. */
const FILE_ENDING = /\.[^.]+$/;

/** The folders in front of a file name. */
const FILE_FOLDERS = /^.*[\\/]/;

/**
 * The name of a file as other formats of it are suggested under.
 *
 * @param fileName - the name of the file, maybe with its folders
 * @returns the name without folders and without its ending
 */
export function baseName(fileName: string): string {
  return fileName.replace(FILE_FOLDERS, "").replace(FILE_ENDING, "");
}

/** What the name of a tune ends in: that of ABC files if it has no other. */
export function endingOf(fileName: string): string {
  return isTuneFileName(fileName)
    ? (FILE_ENDING.exec(fileName)?.[0] ?? ABC_EXTENSION)
    : ABC_EXTENSION;
}
