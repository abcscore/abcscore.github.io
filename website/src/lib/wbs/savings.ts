/**
 * What the group has earned, bought and seen so far: kept in the browser,
 * on this device.
 *
 * @module
 */

/** The saved state of the game. */
export type Savings = {
  /** The coins there are to spend. */
  coins: number;
  /** The most coins earned on a single evening. */
  best: number;
  /** How many steps of each upgrade are bought, by upgrade id. */
  levels: Readonly<Record<string, number>>;
  /** The ids of the album entries discovered so far. */
  seen: readonly string[];
};

const STORAGE_KEY = "wbs-savings";
const NOTHING: Savings = { coins: 0, best: 0, levels: {}, seen: [] };

let cached: Savings | null = null;
const listeners = new Set<() => void>();

/**
 * Registers for changes of the savings.
 *
 * @param listener - called after every change
 * @returns a function that ends the registration
 */
export function subscribeSavings(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The savings as stored in the browser.
 *
 * @returns the same object until the savings change
 */
export function readSavings(): Savings {
  cached ??= load();
  return cached;
}

/**
 * The savings where there is no browser.
 *
 * @returns no savings
 */
export function serverSavings(): Savings {
  return NOTHING;
}

/**
 * Adds the coins of an evening to the savings.
 *
 * @param coins - the whole coins in the hat
 */
export function bankEvening(coins: number): void {
  const before = readSavings();
  commit({
    ...before,
    coins: before.coins + coins,
    best: Math.max(before.best, coins),
  });
}

/**
 * Buys the next step of an upgrade, if there are enough coins.
 *
 * @param id - the id of the upgrade
 * @param price - what the step costs
 */
export function buy(id: string, price: number): void {
  const before = readSavings();
  if (before.coins >= price) {
    commit({
      ...before,
      coins: before.coins - price,
      levels: { ...before.levels, [id]: (before.levels[id] ?? 0) + 1 },
    });
  }
}

/**
 * Enters something into the album, with a reward the first time.
 *
 * @param id - the id of the album entry
 * @param reward - the coins for a first discovery
 * @returns whether it was new
 */
export function discover(id: string, reward: number): boolean {
  const before = readSavings();
  const fresh = !before.seen.includes(id);
  if (fresh) {
    commit({
      ...before,
      coins: before.coins + reward,
      seen: [...before.seen, id],
    });
  }
  return fresh;
}

/** Stores the savings and tells everyone who registered. */
function commit(next: Savings): void {
  cached = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked - the savings still hold until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function load(): Savings {
  let savings = NOTHING;
  try {
    const data: unknown = JSON.parse(
      window.localStorage.getItem(STORAGE_KEY) ?? "null",
    );
    if (isRecord(data)) {
      savings = {
        coins: amount(data.coins),
        best: amount(data.best),
        levels: isRecord(data.levels)
          ? Object.fromEntries(
              Object.entries(data.levels).map(([id, level]) => [
                id,
                amount(level),
              ]),
            )
          : {},
        seen: Array.isArray(data.seen)
          ? data.seen.filter((id): id is string => typeof id === "string")
          : [],
      };
    }
  } catch {
    // Storage blocked or damaged - start with nothing.
  }
  return savings;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A stored whole number - 0 for anything that is not one. */
function amount(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}
