/**
 * The first pages of a songbook: the table of contents, and what goes with
 * it - links, bookmarks and the numbers of the pages.
 *
 * @module
 */
import type { jsPDF } from "jspdf";

/** What the table of contents tells. */
export type Contents = {
  title: string;
  songs: readonly { title: string; composer: string }[];
};

/** How many tunes are listed on a page. */
const ROWS = 30;

/** The places on the page, in millimetres. */
const LEFT = 20;
const RIGHT = 190;
const MIDDLE = 105;
const TITLE_TOP = 25;
const LIST_TOP = 42;
const ROW_HEIGHT = 8;
const NUMBER_TOP = 291;
/** From where on a line the composer may stand, and how wide. */
const COMPOSER_RIGHT = 175;
const TITLE_WIDTH = 100;
const COMPOSER_WIDTH = 52;
/** How far a line reaches above and below the foot of its letters. */
const ROW_RISE = 5.5;
const RULE_DROP = 2;

/** The size of the letters, in points. */
const SIZE = { title: 24, song: 12, small: 10 };

/** How grey the composers and the lines are, 0 for black. */
const GREY = 110;
const RULE_GREY = 210;

const FONT = "times";

/**
 * Counts the pages of the table of contents.
 *
 * @param songs - how many tunes it lists
 */
export function contentsPages(songs: number): number {
  return Math.max(1, Math.ceil(songs / ROWS));
}

/**
 * Makes room for the table of contents in a new file.
 *
 * @param pdf - a file with its first page only
 * @param songs - how many tunes will be listed
 */
export function addContents(pdf: jsPDF, songs: number): void {
  for (let page = 1; page < contentsPages(songs); page++) {
    pdf.addPage();
  }
}

/**
 * Writes the table of contents when all tunes are in the file.
 *
 * @param pdf - the file, with room made by {@link addContents}
 * @param contents - what to write
 * @param pages - the page every tune starts on
 */
export function writeContents(
  pdf: jsPDF,
  { title, songs }: Contents,
  pages: readonly number[],
): void {
  pdf.setPage(1);
  pdf.setFont(FONT, "bold").setFontSize(SIZE.title);
  pdf.text(fitted(pdf, title, RIGHT - LEFT), MIDDLE, TITLE_TOP, {
    align: "center",
  });
  pdf.setFont(FONT, "normal").setDrawColor(RULE_GREY);
  songs.forEach((song, index) => {
    const page = pages[index];
    const top = LIST_TOP + (index % ROWS) * ROW_HEIGHT;
    pdf.setPage(contentsPages(index + 1));
    pdf.setFontSize(SIZE.song).setTextColor(0);
    pdf.text(fitted(pdf, song.title, TITLE_WIDTH), LEFT, top);
    pdf.text(String(page), RIGHT, top, { align: "right" });
    if (song.composer) {
      pdf.setFontSize(SIZE.small).setTextColor(GREY);
      pdf.text(
        fitted(pdf, song.composer, COMPOSER_WIDTH),
        COMPOSER_RIGHT,
        top,
        { align: "right" },
      );
    }
    pdf.line(LEFT, top + RULE_DROP, RIGHT, top + RULE_DROP);
    pdf.link(LEFT, top - ROW_RISE, RIGHT - LEFT, ROW_HEIGHT, {
      pageNumber: page,
    });
    pdf.outline.add(null, song.title, { pageNumber: page });
  });
  numberPages(pdf, contentsPages(songs.length) + 1);
}

/** Writes the number below every page from one on. */
function numberPages(pdf: jsPDF, first: number): void {
  pdf.setFont(FONT, "normal").setFontSize(SIZE.small).setTextColor(GREY);
  for (let page = first; page <= pdf.getNumberOfPages(); page++) {
    pdf.setPage(page);
    pdf.text(String(page), MIDDLE, NUMBER_TOP, { align: "center" });
  }
}

/** Cuts a text that is too long for its place. */
function fitted(pdf: jsPDF, text: string, width: number): string {
  let end = text.length;
  while (end > 1 && pdf.getTextWidth(shortened(text, end)) > width) {
    end--;
  }
  return shortened(text, end);
}

/** The start of a text, with dots if something is missing. */
function shortened(text: string, end: number): string {
  return end < text.length ? `${text.slice(0, end).trimEnd()}...` : text;
}
