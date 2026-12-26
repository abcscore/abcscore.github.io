/**
 * React access to the settings the player remembers.
 *
 * @module
 */
import { useSyncExternalStore } from "react";
import type { StoredSettings } from "./stored-settings";
import {
  EMPTY_SETTINGS,
  readSettings,
  subscribeSettings,
} from "./stored-settings";

/**
 * The remembered settings, kept up to date.
 *
 * @returns the stored settings - empty while the page is prerendered
 */
export function useStoredSettings(): StoredSettings {
  return useSyncExternalStore(
    subscribeSettings,
    readSettings,
    () => EMPTY_SETTINGS,
  );
}
