/**
 * React access to the texts of the language the program speaks.
 *
 * @module
 */
import { useSyncExternalStore } from "react";
import {
  readLanguage,
  serverLanguage,
  subscribeLanguage,
} from "./language-store";
import type { Translate } from "./messages";

/**
 * The function that gives the texts of the language spoken right now.
 *
 * @returns the function - another one when the language changes, so
 *   whatever uses it is drawn again
 */
export function useTranslation(): Translate {
  return useSyncExternalStore(subscribeLanguage, readLanguage, serverLanguage)
    .t;
}

/**
 * The tag of the language spoken right now.
 *
 * @returns e.g. "de" or "pt-BR" - "de" while the page is prerendered
 */
export function useLanguageCode(): string {
  return useSyncExternalStore(subscribeLanguage, readLanguage, serverLanguage)
    .code;
}
