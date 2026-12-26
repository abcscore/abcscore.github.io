/**
 * Importing a file of the notation program MuseScore - compressed (.mscz)
 * or plain (.mscx) - as ABC text.
 *
 * @module
 */
import { unzipSync } from "fflate";
import { writeAbc } from "../musicxml/write-abc";
import { child, parseXml } from "../musicxml/xml";
import { readMuseScore } from "./read-musescore";

/** The endings of the files that can be imported. */
export const MUSESCORE_ENDINGS = [".mscz", ".mscx"];

/** The ending of the score inside a compressed file. */
const SCORE_ENDING = ".mscx";

/** How a compressed file starts: it is a ZIP archive. */
const ZIP_START = "PK";

/** The outermost element of a file, and the score in it. */
const ROOT = "museScore";
const SCORE = "Score";

/** The tags that only format a part of a text, e.g. one bold word. */
const FORMATTING = /<\/?(?:b|i|u|s|sub|sup|font)(?:\s[^>]*)?\/?>/g;

/** The oldest version of the format that is read. */
const OLDEST_VERSION = 3;

/**
 * Turns the content of a MuseScore file into ABC text.
 *
 * @param bytes - the content of the file
 * @returns the ABC text of one tune, null if the file holds no score or was
 *   written by MuseScore 2 or older, which arranged it in another way
 */
export function importMuseScore(bytes: Uint8Array): string | null {
  const compressed = [...ZIP_START].every(
    (letter, index) => bytes[index] === letter.charCodeAt(0),
  );
  const xml = compressed ? unpacked(bytes) : new TextDecoder().decode(bytes);
  const root = xml === null ? null : parseXml(xml.replace(FORMATTING, ""));
  const score = root?.name === ROOT ? child(root, SCORE) : undefined;
  const version = Number.parseFloat(root?.attributes.version ?? "");
  return score && version >= OLDEST_VERSION
    ? writeAbc(readMuseScore(score))
    : null;
}

/**
 * Takes the score out of a compressed file.
 *
 * @param bytes - the content of the file, a ZIP archive
 * @returns the text of the score in it, null without one
 */
function unpacked(bytes: Uint8Array): string | null {
  let text: string | null = null;
  try {
    // Pictures and sounds can be large: only the score is unpacked. Single
    // voices lie in folders, the whole score does not.
    const [score] = Object.values(
      unzipSync(bytes, {
        filter: ({ name }) =>
          name.endsWith(SCORE_ENDING) && !name.includes("/"),
      }),
    );
    text = score ? new TextDecoder().decode(score) : null;
  } catch {
    text = null;
  }
  return text;
}
