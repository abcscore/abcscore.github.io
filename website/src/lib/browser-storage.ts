/**
 * Small things the page remembers in the browser's storage, such as the
 * layout - reading and writing never fail, they just do nothing.
 *
 * @module
 */

/**
 * Reads a remembered text.
 *
 * @param key - what it is remembered under
 * @returns the text - null if nothing is remembered or storage is blocked
 */
export function readStorage(key: string): string | null {
  let value: string | null = null;
  try {
    value = window.localStorage.getItem(key);
  } catch {
    // Storage blocked, e.g. in private mode.
  }
  return value;
}

/**
 * Remembers a text.
 *
 * @param key - what to remember it under
 * @param value - the text
 */
export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage full or blocked - the value holds until the page closes.
  }
}

/**
 * Reads a remembered list of texts.
 *
 * @param key - what it is remembered under
 * @returns the texts - none if nothing usable is remembered
 */
export function readStoredList(key: string): string[] {
  let list: string[] = [];
  try {
    const data: unknown = JSON.parse(readStorage(key) ?? "[]");
    if (Array.isArray(data)) {
      list = data.filter((entry) => typeof entry === "string");
    }
  } catch {
    // Not JSON - nothing remembered.
  }
  return list;
}

/**
 * For `useSyncExternalStore` with a value that never changes while the page is
 * open, but that only the browser knows.
 *
 * @returns what ends the subscription
 */
export function subscribeToNothing(): () => void {
  return () => undefined;
}
