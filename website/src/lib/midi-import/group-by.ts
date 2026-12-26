/**
 * Sorting things into groups.
 *
 * @module
 */

/**
 * Sorts things into groups.
 *
 * @remarks
 * Does what `Map.groupBy` does, which older browsers and Node 20 lack.
 *
 * @param items - the things, in any order
 * @param keyOf - tells the group of a thing
 * @returns the groups in the order they first appear, each in the order of
 *   the things
 */
export function groupBy<Item, Key>(
  items: readonly Item[],
  keyOf: (item: Item) => Key,
): Map<Key, Item[]> {
  const groups = new Map<Key, Item[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }
  return groups;
}
