/**
 * Reading the tunes folder of the repository - at build time only.
 *
 * @module
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Tune } from "./tune-library";
import { sortTunes, tunesOfFile } from "./tune-library";

/** The folder the ABC files are kept in, next to the website folder. */
const TUNES_FOLDER = path.join(process.cwd(), "..", "tunes");

const ABC_EXTENSION = ".abc";

/**
 * Loads every tune of every ABC file in the tunes folder and its sub folders.
 *
 * @remarks
 * Runs in Node while the static site is built (or per request in the dev
 * server), never in the browser.
 *
 * @returns all tunes, sorted by title - empty if the folder is missing
 */
export function loadTunes(): Tune[] {
  const tunes: Tune[] = [];
  if (existsSync(TUNES_FOLDER)) {
    const entries = readdirSync(TUNES_FOLDER, {
      recursive: true,
      encoding: "utf8",
    });
    for (const entry of entries) {
      if (entry.toLowerCase().endsWith(ABC_EXTENSION)) {
        const text = readFileSync(path.join(TUNES_FOLDER, entry), "utf8");
        tunes.push(...tunesOfFile(entry.replaceAll(path.sep, "/"), text));
      }
    }
  }
  return sortTunes(tunes);
}
