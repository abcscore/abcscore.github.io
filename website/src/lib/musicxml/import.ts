/**
 * Importing a MusicXML file - plain (.musicxml, .xml) or compressed
 * (.mxl) - as ABC text.
 *
 * @module
 */
import { unzipSync } from "fflate";
import { readScore } from "./read-score";
import { writeAbc } from "./write-abc";
import { parseXml } from "./xml";

/** The endings of the files that can be imported. */
export const MUSICXML_ENDINGS = [".musicxml", ".xml", ".mxl"];

/** The ending of a compressed MusicXML file. */
const COMPRESSED_ENDING = ".mxl";

/** How a compressed file starts: it is a ZIP archive. */
const ZIP_START = "PK";

/** The folder of a compressed file that only describes its content. */
const DESCRIPTION_FOLDER = "META-INF/";

/** The endings the score inside a compressed file can have. */
const SCORE_ENDINGS = [".musicxml", ".xml"];

/** The outermost element of the kind of score that is read. */
const PARTWISE = "score-partwise";

/**
 * Turns the content of a MusicXML file into ABC text.
 *
 * @param bytes - the content of the file
 * @param fileName - the name of the file, which tells a compressed one
 * @returns the ABC text of one tune, null if the file holds no score
 *   that is written part by part
 */
export function importMusicXml(
  bytes: Uint8Array,
  fileName: string,
): string | null {
  const compressed =
    fileName.toLowerCase().endsWith(COMPRESSED_ENDING) ||
    [...ZIP_START].every(
      (letter, index) => bytes[index] === letter.charCodeAt(0),
    );
  const xml = compressed ? unpacked(bytes) : new TextDecoder().decode(bytes);
  const root = xml === null ? null : parseXml(xml);
  return root?.name === PARTWISE ? writeAbc(readScore(root)) : null;
}

/**
 * Takes the score out of a compressed MusicXML file.
 *
 * @param bytes - the content of the file, a ZIP archive
 * @returns the text of the score in it, null without one
 */
function unpacked(bytes: Uint8Array): string | null {
  let text: string | null = null;
  try {
    const files = unzipSync(bytes);
    const name = Object.keys(files).find(
      (path) =>
        !path.startsWith(DESCRIPTION_FOLDER) &&
        SCORE_ENDINGS.some((ending) => path.toLowerCase().endsWith(ending)),
    );
    text = name ? new TextDecoder().decode(files[name]) : null;
  } catch {
    text = null;
  }
  return text;
}
