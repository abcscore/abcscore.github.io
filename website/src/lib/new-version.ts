/**
 * Finding out whether there is a newer version of the Windows program. The
 * web page needs none of this: it is always the newest one.
 *
 * @module
 */
import { APP_RELEASE_API_URL, APP_VERSION, IS_DESKTOP } from "./app-info";

/** A version as it is written in the name of a release, e.g. "v0.1.0". */
const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/;

/** The newer version, empty for none or as long as it is not known. */
let found = "";
/** Whether GitHub was asked since the program started. */
let asked = false;
const listeners = new Set<() => void>();

/**
 * Registers for the moment a newer version is found - for
 * `useSyncExternalStore`. The first one makes the program look for it.
 *
 * @param listener - called when there is one
 * @returns a function that ends the registration
 */
export function subscribeNewVersion(listener: () => void): () => void {
  listeners.add(listener);
  if (IS_DESKTOP && !asked) {
    asked = true;
    void fetchNewVersion(APP_VERSION).then((version) => {
      found = version;
      listeners.forEach((tell) => tell());
    });
  }
  return () => listeners.delete(listener);
}

/** The newer version, e.g. "0.2.0" - empty for none. */
export function readNewVersion(): string {
  return found;
}

/**
 * Asks GitHub for the newest release.
 *
 * @param current - the version that is running
 * @returns the version of the release if it is newer - else empty, also
 *   without the internet
 */
export async function fetchNewVersion(current: string): Promise<string> {
  let version = "";
  try {
    const answer = await fetch(APP_RELEASE_API_URL);
    const release = (answer.ok ? await answer.json() : {}) as {
      tag_name?: unknown;
    };
    version = String(release.tag_name ?? "").replace(/^v/, "");
  } catch {
    // Offline: the program works all the same.
  }
  return isNewer(version, current) ? version : "";
}

/**
 * Whether a version is newer than another one.
 *
 * @param version - the one in question, e.g. "0.2.0"
 * @param current - the one to compare it with
 * @returns false also if one of them is no version at all
 */
export function isNewer(version: string, current: string): boolean {
  const parts = partsOf(version);
  const others = partsOf(current);
  const at = parts.findIndex((part, index) => part !== others[index]);
  return at >= 0 && others.length > 0 && parts[at] > others[at];
}

function partsOf(version: string): number[] {
  return (VERSION.exec(version)?.slice(1) ?? []).map(Number);
}
