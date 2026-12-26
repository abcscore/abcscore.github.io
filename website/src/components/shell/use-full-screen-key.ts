/**
 * The key that fills the screen with the program.
 *
 * @module
 */
"use client";

import { useEffect } from "react";

/** The key that fills the screen with the program. */
const FULL_SCREEN_KEY = "F11";

/** Lets F11 fill the screen the way the menu does. */
export function useFullScreenKey(): void {
  useEffect(() => {
    function takeFullScreenKey(event: KeyboardEvent): void {
      if (event.key === FULL_SCREEN_KEY) {
        // Otherwise the browser fills the screen its own way.
        event.preventDefault();
        if (!event.repeat) {
          toggleFullScreen();
        }
      }
    }
    window.addEventListener("keydown", takeFullScreenKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", takeFullScreenKey, {
        capture: true,
      });
  }, []);
}

/** Fills the whole screen with the program - or leaves that again. */
export function toggleFullScreen(): void {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void document.documentElement.requestFullscreen();
  }
}
