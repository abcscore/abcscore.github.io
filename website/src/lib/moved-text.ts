/**
 * The text of a tune as an instrument in another tuning reads it, and back.
 *
 * @module
 */

import type { History } from "./edit-history";
import type { Translate } from "./i18n/messages";
import { TUNING_LABELS } from "./notation-labels";
import type { Tuning } from "./transposition";
import { toSounding, toWritten, TUNINGS } from "./transposition";

/** The texts that were moved into a tuning or back, by what was asked. */
const MOVED_TEXTS = new Map<string, string>();

/** How many moved texts are remembered before all are forgotten. */
const MOVED_LIMIT = 600;

/**
 * A text in another tuning - remembered, as the steps to undo repeat.
 *
 * @param abc - the ABC text of a file
 * @param tuning - the tuning the editor shows
 * @param written - into the tuning (true) or back to how it sounds
 * @returns the moved text
 */
export function movedText(
  abc: string,
  tuning: Tuning,
  written: boolean,
): string {
  const key = `${written}:${tuning}:${abc}`;
  let moved = MOVED_TEXTS.get(key);
  if (moved === undefined) {
    moved = written ? toWritten(abc, tuning) : toSounding(abc, tuning);
    if (MOVED_TEXTS.size >= MOVED_LIMIT) {
      MOVED_TEXTS.clear();
    }
    MOVED_TEXTS.set(key, moved);
  }
  return moved;
}

/** The steps to undo and redo with their texts in another tuning. */
export function movedHistory(
  history: History,
  tuning: Tuning,
  written: boolean,
): History {
  const moved = (step: History["past"][number]): History["past"][number] => ({
    ...step,
    abc: movedText(step.abc, tuning, written),
  });
  return tuning === TUNINGS[0]
    ? history
    : { past: history.past.map(moved), future: history.future.map(moved) };
}

/** The remark that the notes are not shown the way they are saved. */
export function tuningNotice(tuning: Tuning, t: Translate): string {
  return tuning === TUNINGS[0]
    ? ""
    : t("shell.tuning.notice", { tuning: t(TUNING_LABELS[tuning]) });
}
