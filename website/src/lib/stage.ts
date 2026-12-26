/**
 * Turning the pages of a sheet that is shown as large as the screen: which
 * line goes to the top.
 *
 * @module
 */

/** A line of the sheet: where it starts and ends, from the top in pixels. */
export type SheetLine = { top: number; bottom: number };

/** The part of the sheet that can be seen. */
export type SheetView = { top: number; height: number };

/** How far a line may stick out and still count as seen, in pixels. */
const SLACK = 4;

/** How much larger the notes get with every step. */
const ZOOM_STEP = 1.25;
/** How many sizes there are, and how many of them are below the usual one. */
const ZOOM_COUNT = 7;
const ZOOMS_BELOW = 2;

/** How large the notes can be shown, 1 for as wide as they are written. */
const ZOOMS: readonly number[] = Array.from(
  { length: ZOOM_COUNT },
  (_zoom, index) => ZOOM_STEP ** (index - ZOOMS_BELOW),
);

/** The size to start with on a narrow screen. */
const NARROW_ZOOM = ZOOM_STEP ** 2;
/** Up to this width a screen is narrow, in pixels. */
const NARROW_WIDTH = 700;

/**
 * Turns to the next or the last page.
 *
 * @param lines - all lines of the sheet in their order
 * @param view - what is seen now
 * @param direction - 1 for on, -1 for back
 * @returns where the view starts then: no line is left out or cut in two
 */
export function turnedPage(
  lines: readonly SheetLine[],
  view: SheetView,
  direction: 1 | -1,
): number {
  const bottom = view.top + view.height;
  let top = view.top;
  if (direction > 0) {
    // The first line that is not seen as a whole - unless it fills the view.
    const next = lines.find((line) => line.bottom > bottom + SLACK);
    const stuck = next !== undefined && next.top <= view.top + SLACK;
    top = stuck ? bottom : (next?.top ?? view.top);
  } else {
    const first = lines.find((line) => line.top >= view.top - SLACK);
    const until = first?.top ?? lines.at(-1)?.bottom ?? 0;
    const start = lines.find((line) => line.top >= until - view.height - SLACK);
    top = start && start.top < until ? start.top : until - view.height;
    // Above the first line stands the title.
    top = start === lines[0] ? 0 : top;
  }
  return Math.max(0, top);
}

/**
 * Whether turning the page leads out of the sheet, to another tune.
 *
 * @param lines - all lines of the sheet in their order
 * @param view - what is seen now
 * @param direction - 1 for on, -1 for back
 * @returns true at the end or the beginning of the sheet
 */
export function leavesSheet(
  lines: readonly SheetLine[],
  view: SheetView,
  direction: 1 | -1,
): boolean {
  return direction > 0
    ? (lines.at(-1)?.bottom ?? 0) <= view.top + view.height + SLACK
    : view.top <= SLACK;
}

/**
 * Follows the playback: a line that sounds goes to the top as soon as the
 * one behind it cannot be seen.
 *
 * @param lines - all lines of the sheet in their order
 * @param view - what is seen now
 * @param sounding - the place of the note that sounds, from the top
 * @returns where the view starts then - the same place if all is in sight
 */
export function followedPage(
  lines: readonly SheetLine[],
  view: SheetView,
  sounding: number,
): number {
  const at = lines.findLastIndex((line) => line.top <= sounding + SLACK);
  const line = lines[Math.max(0, at)];
  const next = lines[Math.max(0, at) + 1] ?? line;
  const seen =
    line === undefined ||
    (line.top >= view.top - SLACK &&
      next.bottom <= view.top + view.height + SLACK);
  return seen ? view.top : Math.max(0, line.top);
}

/**
 * The next size of the notes.
 *
 * @param zoom - the size now
 * @param direction - 1 for larger, -1 for smaller
 * @returns the size next to it, the same one at the ends
 */
export function nextZoom(zoom: number, direction: 1 | -1): number {
  const found =
    direction > 0
      ? ZOOMS.find((other) => other > zoom)
      : ZOOMS.findLast((other) => other < zoom);
  return found ?? zoom;
}

/**
 * The size of the notes to start with.
 *
 * @param stored - what was chosen last, as it is remembered
 * @param width - the width of the screen in pixels
 */
export function firstZoom(stored: string | null, width: number): number {
  const usual = width <= NARROW_WIDTH ? NARROW_ZOOM : 1;
  return ZOOMS.find((zoom) => String(zoom) === stored) ?? usual;
}
