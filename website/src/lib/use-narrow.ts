/**
 * Whether the page is as narrow as on a phone, where the parts of the
 * program stand below each other.
 *
 * @module
 */
"use client";

import { useSyncExternalStore } from "react";

/** The opposite of `lg:` in the class names. */
const NARROW = "not all and (min-width: 64rem)";

/** Tells whether the page is narrow, and again when that changes. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}

function subscribe(listener: () => void): () => void {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
