/**
 * A songbook: several tunes in an order of their own that go into one PDF,
 * as scores or with the part of one player.
 *
 * @module
 */
import { parseAbcHeader } from "./abc-header";
import type { Valves } from "./preferences";
import type { PrintFile, PrintLabels } from "./print-parts";
import { printParts } from "./print-parts";
import type { Tune } from "./tune-library";
import { tunesOfFile } from "./tune-library";
import type { Tuning } from "./transposition";
import { AS_WRITTEN } from "./transposition";

/** What the user wants in the songbook. */
export type SongbookChoice = {
  /** Stands above the table of contents and names the file. */
  title: string;
  /** The tunes in their order. */
  songs: readonly Tune[];
  /** The name of the voice to print, null for the scores. */
  voice: string | null;
  /** What the tunes are written in. */
  tuning: Tuning;
  /** The tuning of the instrument whose valves are printed. */
  valves: Valves;
};

/** What a file name must not contain on some computer. */
const FORBIDDEN = /[\\/:*?"<>|]+/g;

/**
 * Takes the files of a list apart into their tunes.
 *
 * @param files - the files, one entry each, with the text as it is now
 * @returns every tune with an id that is the same on the next visit; what
 *   appears twice is there once
 */
export function songsOf(files: readonly Tune[]): Tune[] {
  const songs = new Map<string, Tune>();
  for (const file of files) {
    for (const song of tunesOfFile(file.fileName, file.abc)) {
      const id = `${file.fileName}#${file.index + song.index}`;
      if (!songs.has(id)) {
        songs.set(id, { ...song, id });
      }
    }
  }
  return [...songs.values()];
}

/**
 * The voices that can be printed alone.
 *
 * @param songs - the tunes of the songbook
 * @param unnamed - what a voice without a name is called, by its number
 * @returns the names of all voices, each once - none of tunes that have a
 *   single voice
 */
export function voiceNames(
  songs: readonly Tune[],
  unnamed: PrintLabels["unnamed"],
): string[] {
  const names = songs.map((song) => {
    const { voices } = parseAbcHeader(song.abc);
    return voices.length > 1
      ? voices.map((voice, index) => voice.name || unnamed(index + 1))
      : [];
  });
  return [...new Set(names.flat())];
}

/**
 * Moves a tune to another place.
 *
 * @param ids - the tunes in their order
 * @param id - the one to move
 * @param direction - 1 for later, -1 for earlier
 * @returns the new order, the same at the ends
 */
export function movedSong(
  ids: readonly string[],
  id: string,
  direction: 1 | -1,
): string[] {
  const from = ids.indexOf(id);
  const to = from + direction;
  const moved = [...ids];
  if (from >= 0 && to >= 0 && to < ids.length) {
    [moved[from], moved[to]] = [moved[to], moved[from]];
  }
  return moved;
}

/**
 * Makes the file to write.
 *
 * @param choice - what the user wants
 * @param labels - the words for the names of voices
 * @returns the file with one text per tune and the table of contents; a
 *   tune without the chosen voice comes as its score
 */
export function songbookFile(
  choice: SongbookChoice,
  labels: PrintLabels,
): PrintFile {
  const title = choice.title.trim();
  return {
    name: title.replace(FORBIDDEN, "-"),
    parts: choice.songs.map((song) => songText(song, choice, labels)),
    contents: {
      title,
      songs: choice.songs.map((song) => ({
        title: song.title,
        composer: song.composer,
      })),
    },
  };
}

/** The text that is printed of one tune. */
function songText(
  song: Tune,
  { voice, tuning, valves }: SongbookChoice,
  labels: PrintLabels,
): string {
  const { voices } = parseAbcHeader(song.abc);
  const at =
    voices.length > 1
      ? voices.findIndex(
          (other, index) => (other.name || labels.unnamed(index + 1)) === voice,
        )
      : -1;
  const [text] = printParts(
    song.abc,
    {
      score: at < 0,
      voiceIds: at < 0 ? [] : [voices[at].id],
      separate: false,
      notations: Object.fromEntries(
        voices
          .filter((other) => !other.percussion)
          .map((other) => [other.id, { ...AS_WRITTEN, tuning }]),
      ),
      valves,
    },
    labels,
  );
  return text;
}
