/**
 * Draws tunes and keeps the last sheets: drawing a large tune takes a good
 * part of a second, showing its finished sheet again hardly any time.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { AbcVisualParams, ClickListener, TuneObject } from "abcjs";
import { draggable } from "./note-drag";

/** A sheet on the page. */
export type ShownSheet = {
  /** The tune as abcjs drew it - undefined for a text without one. */
  tune: TuneObject | undefined;
  /** What holds the drawing. */
  host: HTMLElement;
  /**
   * Takes the sheet off the page.
   *
   * @param reusable - whether it still looks as it was drawn
   */
  release: (reusable: boolean) => void;
};

/** A drawing with the one who is told about clicks on it right now. */
type Drawing = Pick<ShownSheet, "tune" | "host"> & {
  onClick: ClickListener | null;
};

/** How many sheets are kept while they are not shown. */
const LIMIT = 12;

/** The sheets that are not shown, the one shown last at the end. */
const kept = new Map<string, Drawing>();

/**
 * Shows the sheet of a tune, drawn anew only if it is not kept.
 *
 * @param paper - where to show it, nothing else may be in there
 * @param abc - the ABC text of the tune
 * @param options - how abcjs draws it, without a listener
 * @param onClick - told about clicks on its elements, and how many steps
 *   down the page a note was dragged
 */
export function showSheet(
  paper: HTMLElement,
  abc: string,
  options: AbcVisualParams,
  onClick: ClickListener,
): ShownSheet {
  const key = JSON.stringify([abc, options]);
  const known = kept.get(key);
  // While it is shown it belongs to one view only.
  kept.delete(key);
  if (known) {
    paper.replaceChildren(known.host);
  }
  const drawing = known ?? drawn(paper, abc, options);
  drawing.onClick = onClick;
  return {
    tune: drawing.tune,
    host: drawing.host,
    release: (reusable) => {
      drawing.onClick = null;
      drawing.host.remove();
      if (reusable) {
        keep(key, drawing);
      }
    },
  };
}

function drawn(
  paper: HTMLElement,
  abc: string,
  options: AbcVisualParams,
): Drawing {
  const host = document.createElement("div");
  const drawing: Drawing = { tune: undefined, host, onClick: null };
  const sheet = draggable(host);
  // On the page before it is drawn, as abcjs measures the texts there.
  paper.replaceChildren(host);
  [drawing.tune] = abcjs.renderAbc(host, abc, {
    ...options,
    clickListener: (element, tune, classes, analysis, drag, ...more) =>
      drawing.onClick?.(
        element,
        tune,
        classes,
        analysis,
        { ...drag, step: sheet.steps() },
        ...more,
      ),
  });
  return drawing;
}

function keep(key: string, drawing: Drawing): void {
  kept.set(key, drawing);
  const [oldest] = kept.keys();
  if (kept.size > LIMIT) {
    kept.delete(oldest);
  }
}
