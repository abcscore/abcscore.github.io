/**
 * What is marked on the drawn sheet: the notes that sound and the selected
 * ones - and the scrolling that keeps them in sight.
 *
 * @module
 */

import type { TextRange } from "@/lib/editor/score-commands";
import type { ScoreItem } from "@/lib/editor/score-items";
import { itemAt } from "@/lib/editor/score-items";
import type { Selection } from "@/lib/editor/selection";
import { selectedItems } from "@/lib/editor/selection";
import type { SoundingRange } from "@/lib/editor/text-marks";
import type { SheetLine } from "@/lib/stage";
import { followedPage } from "@/lib/stage";
import { VERDICT_CLASSES } from "@/lib/use-play-along";

/** CSS class of the notes sounding right now (see globals.css). */
const PLAYING_CLASS = "note-playing";

/** CSS class of the element the editor has selected (see globals.css). */
const SELECTED_CLASS = "note-selected";
/** Class of the box drawn behind the selected element. */
const SELECTION_BOX_CLASS = "selection-box";
/** How far that box reaches beyond the element, in units of the sheet. */
const SELECTION_BOX_MARGIN = 5;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** What stays in place above and below the sheet and covers its edges. */
const TOP_COVER = "[data-sheet-top]";
const BOTTOM_COVER = "[data-sheet-bottom]";

/** The values of overflow that make an element scroll its content. */
const SCROLLING = ["auto", "scroll"];

/** A line of the sheet as abcjs draws it: all its staves. */
const DRAWN_LINE = ".abcjs-staff-wrapper";

/**
 * Moves the selection marks to the selected elements.
 *
 * @param items - everything selectable of the sheet
 * @param selection - what is selected, or null
 * @param marked - the drawn elements that carry the mark so far
 * @returns the drawn elements that carry it now
 */
export function markSelection(
  items: readonly ScoreItem[],
  selection: Selection | null,
  marked: readonly Element[],
): Element[] {
  const next = selectedItems(items, selection).flatMap(
    ({ elements }) => elements,
  );
  const [moving] = itemAt(items, selection?.cursor ?? null)?.elements ?? [];
  marked.forEach((element) => element.classList.remove(SELECTED_CLASS));
  document
    .querySelectorAll(`.${SELECTION_BOX_CLASS}`)
    .forEach((box) => box.remove());
  next.forEach((element) => {
    element.classList.add(SELECTED_CLASS);
    drawSelectionBox(element);
  });
  if (moving) {
    keepInView(moving, "instant");
  }
  return next;
}

/** Takes everything off a sheet that was marked on it. */
export function clearMarks(sheet: HTMLElement): void {
  const classes = [PLAYING_CLASS, SELECTED_CLASS, ...VERDICT_CLASSES];
  sheet
    .querySelectorAll(classes.map((name) => `.${name}`).join())
    .forEach((element) => element.classList.remove(...classes));
  sheet
    .querySelectorAll(`.${SELECTION_BOX_CLASS}`)
    .forEach((box) => box.remove());
}

/**
 * Marks the sounding notes in the sheet and keeps them in view.
 *
 * @param following - tells whether the sheet may scroll to the notes now
 * @param onChange - told the notes sounding now, tells which one to follow
 * @param items - everything selectable of the sheet
 * @param stage - what scrolls the sheet while it is on the music stand
 * @returns a function to call with the notes sounding now
 */
export function createHighlighter(
  following: () => boolean,
  onChange: (elements: Element[]) => TextRange | undefined,
  items: readonly ScoreItem[],
  stage: { readonly current: HTMLElement | null },
): (elements: Element[]) => void {
  let marked: Element[] = [];
  return (elements) => {
    marked.forEach((element) => element.classList.remove(PLAYING_CLASS));
    elements.forEach((element) => element.classList.add(PLAYING_CLASS));
    marked = elements;
    const lead = onChange(elements);
    // Only one voice is followed, or the sheet would jump between them.
    const [first] =
      items.find(({ start }) => start === lead?.start)?.elements ?? [];
    if (first && stage.current?.dataset.stage) {
      keepOnStage(stage.current, first);
    } else if (first && following()) {
      keepInView(first, "smooth");
    }
  };
}

/** The lines of the sheet and where they lie in what scrolls it. */
export function linesOf(frame: HTMLElement): SheetLine[] {
  const offset = frame.getBoundingClientRect().top - frame.scrollTop;
  return [...frame.querySelectorAll(DRAWN_LINE)].map((line) => {
    const place = line.getBoundingClientRect();
    return { top: place.top - offset, bottom: place.bottom - offset };
  });
}

/**
 * Where the drawn elements stand in the ABC text.
 *
 * @param items - everything selectable of the sheet
 * @param elements - drawn elements, as the playback reports them
 * @param voice - the voice to follow; the first one if it is not there
 * @returns the text ranges of the elements they belong to
 */
export function rangesOf(
  items: readonly ScoreItem[],
  elements: readonly Element[],
  voice: string | null,
): SoundingRange[] {
  const lead = items.some((item) => item.voice === voice)
    ? voice
    : items[0]?.voice;
  return items
    .filter((item) => item.elements.some((own) => elements.includes(own)))
    .map((item) => ({
      start: item.start,
      end: item.end,
      leads: item.voice === lead,
    }));
}

/** Turns the page on the music stand when the playback needs it. */
function keepOnStage(frame: HTMLElement, element: Element): void {
  const view = { top: frame.scrollTop, height: frame.clientHeight };
  const place = element.getBoundingClientRect();
  const offset = frame.getBoundingClientRect().top - view.top;
  const top = followedPage(linesOf(frame), view, place.bottom - offset);
  if (top !== view.top) {
    frame.scrollTo({ top, behavior: "smooth" });
  }
}

/**
 * Puts a coloured box behind a drawn element, so it is found at a glance.
 *
 * @param element - the selected element of the sheet
 */
function drawSelectionBox(element: Element): void {
  if (element instanceof SVGGraphicsElement) {
    const place = element.getBBox();
    const box = document.createElementNS(SVG_NAMESPACE, "rect");
    box.setAttribute("class", SELECTION_BOX_CLASS);
    box.setAttribute("x", String(place.x - SELECTION_BOX_MARGIN));
    box.setAttribute("y", String(place.y - SELECTION_BOX_MARGIN));
    box.setAttribute("width", String(place.width + 2 * SELECTION_BOX_MARGIN));
    box.setAttribute("height", String(place.height + 2 * SELECTION_BOX_MARGIN));
    box.setAttribute("rx", String(SELECTION_BOX_MARGIN));
    element.parentNode?.insertBefore(box, element);
  }
}

/**
 * Scrolls the sheet so that an element of it can be seen as a whole.
 *
 * @remarks
 * Only what scrolls the sheet is moved, never the page around it. What
 * stays in place above and below the sheet does not count as in sight. An
 * element that is in sight stays where it is; one that is not goes to the
 * middle, so a new line of the sheet comes with the lines that follow.
 *
 * @param element - the element to show
 * @param behavior - whether the sheet glides there or is there at once
 */
function keepInView(element: Element, behavior: ScrollBehavior): void {
  let frame = element.parentElement;
  while (frame && !SCROLLING.includes(getComputedStyle(frame).overflowY)) {
    frame = frame.parentElement;
  }
  const top = Math.max(
    frame?.getBoundingClientRect().top ?? 0,
    document.querySelector(TOP_COVER)?.getBoundingClientRect().bottom ?? 0,
  );
  const bottom = Math.min(
    frame?.getBoundingClientRect().bottom ?? window.innerHeight,
    document.querySelector(BOTTOM_COVER)?.getBoundingClientRect().top ??
      window.innerHeight,
  );
  const place = element.getBoundingClientRect();
  if (place.top < top || place.bottom > bottom) {
    (frame ?? window).scrollBy({
      top: (place.top + place.bottom - top - bottom) / 2,
      behavior,
    });
  }
}
