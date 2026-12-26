/**
 * Where the next note goes when notes are written one after the other.
 *
 * @module
 */

import { pitchAt, restAt } from "./score-commands";
import type { ScoreItem } from "./score-items";
import { neighbour } from "./score-items";

/**
 * The rest a letter typed behind an element is written over.
 *
 * @param abc - the ABC text of the tune
 * @param items - everything selectable of the sheet
 * @param item - the selected element
 * @returns the rest right behind it, also across one bar line - null if
 *   the element is a rest itself or something else follows
 */
export function restAfter(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
): ScoreItem | null {
  const next = neighbour(items, item, 1);
  const across =
    item.kind === "note" && next?.kind === "bar"
      ? neighbour(items, item, 2)
      : next;
  return !restAt(abc, item) && across && restAt(abc, across) ? across : null;
}

/**
 * The pitch to write the next note close to.
 *
 * @param abc - the ABC text of the tune
 * @param items - everything selectable of the sheet
 * @param item - the selected element
 * @returns the pitch of the nearest note up to there in its voice, in
 *   staff steps - null if there is none
 */
export function pitchBefore(
  abc: string,
  items: readonly ScoreItem[],
  item: ScoreItem,
): number | null {
  const voice = items.filter((other) => other.voice === item.voice);
  let pitch: number | null = null;
  for (const other of voice.slice(0, voice.indexOf(item) + 1).reverse()) {
    pitch ??= pitchAt(abc, other);
  }
  return pitch;
}
