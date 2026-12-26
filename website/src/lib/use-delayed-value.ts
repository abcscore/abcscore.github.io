/**
 * A value that only follows after it has stopped changing for a while.
 *
 * @module
 */
"use client";

import { useEffect, useState } from "react";

/**
 * Holds a value back until it has rested.
 *
 * @remarks
 * For work that is too heavy to do on every key stroke: it is done with the
 * delayed value, so only once the user pauses.
 *
 * @param value - the value as it changes
 * @param delay - how long the value must rest, in milliseconds
 * @returns the last value that rested that long - at first the value itself
 */
export function useDelayedValue<T>(value: T, delay: number): T {
  const [delayed, setDelayed] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDelayed(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return delayed;
}
