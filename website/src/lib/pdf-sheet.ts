/**
 * Writing tunes into a PDF file: they are drawn out of sight, every line
 * of a sheet is put on A4 pages as vectors, and the file is saved.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { parseAbcHeader } from "./abc-header";
import { addContents, writeContents } from "./pdf-contents";
import type { PrintFile } from "./print-parts";

/** Something a PDF can be written to: a chosen file, or null to download. */
type Target = FileSystemFileHandle | null;

/** The window with the way to ask where a file is saved, where it exists. */
type SavingWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
};

/** Class of the part of the page the tunes are drawn in, out of sight. */
const DRAWING_ROOT = "print-root";

/** The ending and the kind of a PDF file. */
const PDF_ENDING = ".pdf";
const PDF_TYPE = "application/pdf";

/** An A4 page and the blank at its edges, in millimetres. */
const PAGE = { width: 210, height: 297, margin: 12 };

/** How wide the staves of a single voice are drawn, in pixels. */
const STAFF_WIDTH = 680;

/**
 * How wide a score of many voices is drawn. It is shrunk to the page, so
 * its lines get lower and two of them fit on a page.
 */
const SCORE_STAFF_WIDTH = 900;

/** From how many voices on a sheet is drawn as such a score. */
const SCORE_VOICES = 5;

/** The blank around each line of the sheet, in pixels. */
const PADDING = 8;

/** The colour of the notes on paper. */
const INK = "#000000";

/** The command of the Windows program that writes files into a folder. */
const SAVE_COMMAND = "save_files";

/** The kind of a file a browser only saves and never shows. */
const PLAIN_DATA = "application/octet-stream";

/** The pause between two downloads, in milliseconds. */
const DOWNLOAD_GAP = 300;

/** What the browser reports when the user closes a dialog without choosing. */
const CANCELLED = "AbortError";

/**
 * Saves PDF files, each tune in a file starting on a new page.
 *
 * @remarks
 * For one file the browser asks where to save it; where it cannot ask,
 * and for several files, they are downloaded. Every line of a
 * sheet is a drawing of its own, so a page never ends in the middle of a
 * staff.
 *
 * @param files - the files to write
 * @returns nothing - also if the user cancels the dialog
 */
export async function savePdfs(files: readonly PrintFile[]): Promise<void> {
  if (files.length === 1) {
    await saveOne(files[0]);
  } else if (files.length > 1) {
    await saveSeveral(files);
  }
}

/**
 * Saves one PDF file where the user wants it.
 *
 * @param file - the file to write
 */
async function saveOne(file: PrintFile): Promise<void> {
  const fileName = `${file.name}${PDF_ENDING}`;
  const target = await askTarget(fileName);
  if (target !== undefined) {
    const pdf = await drawPdf(file);
    if (target) {
      await write(target, pdf);
    } else {
      download(pdf, fileName);
    }
  }
}

/**
 * Saves several PDF files.
 *
 * @remarks
 * The Windows program asks for a folder and writes the files itself. A
 * browser downloads them one after the other: asking for a folder is no
 * use there, as it refuses the folders people save to - downloads,
 * documents and the desktop - as "containing system files".
 *
 * @param files - the files to write
 */
async function saveSeveral(files: readonly PrintFile[]): Promise<void> {
  const { invoke, isTauri } = await import("@tauri-apps/api/core");
  if (isTauri()) {
    const written = [];
    for (const file of files) {
      const pdf = await drawPdf(file);
      written.push({
        name: `${file.name}${PDF_ENDING}`,
        data: [...new Uint8Array(await pdf.arrayBuffer())],
      });
    }
    await invoke(SAVE_COMMAND, { files: written });
  } else {
    for (const file of files) {
      download(await drawPdf(file), `${file.name}${PDF_ENDING}`);
      // Lets the browser start a download before the next one comes.
      await new Promise((resolve) => window.setTimeout(resolve, DOWNLOAD_GAP));
    }
  }
}

/**
 * Asks where the file is to be saved.
 *
 * @param fileName - the name to suggest
 * @returns the chosen file, null where the browser cannot ask, undefined if
 *   the user cancelled
 */
async function askTarget(fileName: string): Promise<Target | undefined> {
  const { showSaveFilePicker } = window as SavingWindow;
  let target: Target | undefined = null;
  if (showSaveFilePicker) {
    try {
      target = await showSaveFilePicker.call(window, {
        suggestedName: fileName,
        types: [{ description: "PDF", accept: { [PDF_TYPE]: [PDF_ENDING] } }],
      });
    } catch (error) {
      target = wasCancelled(error) ? undefined : null;
    }
  }
  return target;
}

/**
 * Draws the tunes and writes them into a PDF.
 *
 * @param file - the ABC texts in their order, and the table of contents
 * @returns the file
 */
async function drawPdf({ parts, contents }: PrintFile): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  await import("svg2pdf.js");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const root = document.createElement("div");
  const width = PAGE.width - PAGE.margin - PAGE.margin;
  const bottom = PAGE.height - PAGE.margin;
  const starts: number[] = [];
  if (contents) {
    addContents(pdf, parts.length);
  }
  root.className = DRAWING_ROOT;
  document.body.append(root);
  try {
    for (const [index, abc] of parts.entries()) {
      let top = PAGE.margin;
      if (index > 0 || contents) {
        pdf.addPage();
      }
      starts.push(pdf.getNumberOfPages());
      for (const line of drawnLines(root, abc)) {
        const height = (line.height * width) / line.width;
        if (top + height > bottom && top > PAGE.margin) {
          pdf.addPage();
          top = PAGE.margin;
        }
        await pdf.svg(line.svg, { x: PAGE.margin, y: top, width, height });
        top += height;
      }
      // Or the sheets of a long songbook would pile up.
      root.replaceChildren();
    }
    if (contents) {
      writeContents(pdf, contents, starts);
    }
  } finally {
    root.remove();
  }
  return pdf.output("blob");
}

/**
 * Draws one tune and hands out its lines.
 *
 * @param root - where to draw, out of sight
 * @param abc - the ABC text of the tune
 * @returns every line of the sheet as a drawing with its size in pixels
 */
function drawnLines(
  root: HTMLElement,
  abc: string,
): { svg: SVGSVGElement; width: number; height: number }[] {
  const paper = document.createElement("div");
  root.append(paper);
  abcjs.renderAbc(paper, abc, {
    oneSvgPerLine: true,
    staffwidth:
      parseAbcHeader(abc).voices.length >= SCORE_VOICES
        ? SCORE_STAFF_WIDTH
        : STAFF_WIDTH,
    paddingtop: PADDING,
    paddingbottom: PADDING,
    paddingleft: PADDING,
    paddingright: PADDING,
    foregroundColor: INK,
  });
  return [...paper.querySelectorAll("svg")].map((svg) => ({
    svg,
    width: svg.width.baseVal.value,
    height: svg.height.baseVal.value,
  }));
}

/**
 * Tells whether a dialog failed only because the user closed it.
 *
 * @param error - what the dialog threw
 * @returns true for a cancelled dialog - anything else falls back to the
 *   download
 */
function wasCancelled(error: unknown): boolean {
  return error instanceof DOMException && error.name === CANCELLED;
}

/**
 * Writes a file to its place on the computer.
 *
 * @param target - the place
 * @param file - the content
 */
async function write(target: FileSystemFileHandle, file: Blob): Promise<void> {
  const writable = await target.createWritable();
  await writable.write(file);
  await writable.close();
}

/**
 * Hands a file to the browser to download.
 *
 * @remarks
 * The file is handed over as plain data, not as a PDF: a browser that
 * knows it gets a PDF tends to open it at once instead of only saving it.
 *
 * @param file - the file
 * @param fileName - what it is to be called
 */
function download(file: Blob, fileName: string): void {
  const url = URL.createObjectURL(new Blob([file], { type: PLAIN_DATA }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
