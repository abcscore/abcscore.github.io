/**
 * Hands files to the browser to keep.
 *
 * @module
 */

import { isTuneFileName } from "./single-file";
import { ABC_EXTENSION } from "./tune-library";

const TEXT_TYPE = "text/plain";

/** Hands a tune to the browser as a file to keep - ABC without an ending. */
export function downloadTune(fileName: string, text: string): void {
  download(
    isTuneFileName(fileName) ? fileName : `${fileName}${ABC_EXTENSION}`,
    text,
  );
}

/** Hands a text or other content to the browser as a file to keep. */
export function download(
  name: string,
  content: BlobPart,
  type: string = TEXT_TYPE,
): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name.slice(name.lastIndexOf("/") + 1);
  link.click();
  URL.revokeObjectURL(url);
}
