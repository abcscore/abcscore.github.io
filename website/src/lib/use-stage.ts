/**
 * What a sheet on the music stand needs from the device: the whole screen,
 * and that it stays on.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";

/**
 * Fills the screen while the music stand is shown and keeps it from
 * going dark.
 *
 * @remarks
 * Devices that do neither show the music stand all the same.
 *
 * @param shown - whether the music stand is shown
 * @param onLeave - the user left the full screen, e.g. with Escape
 */
export function useStage(shown: boolean, onLeave: () => void): void {
  const leaveRef = useRef(onLeave);

  useEffect(() => {
    leaveRef.current = onLeave;
  });

  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let own = false;
    let ended = !shown;
    async function stayAwake(): Promise<void> {
      if (document.visibilityState === "visible") {
        try {
          const next = await navigator.wakeLock?.request("screen");
          lock = next ?? null;
          if (ended) {
            await lock?.release();
          }
        } catch {
          // Not allowed, e.g. with a low battery.
        }
      }
    }
    function changed(): void {
      if (own && !document.fullscreenElement) {
        leaveRef.current();
      }
    }
    if (shown) {
      void stayAwake();
      // The lock is gone after the page was out of sight.
      document.addEventListener("visibilitychange", stayAwake);
      document.addEventListener("fullscreenchange", changed);
      if (!document.fullscreenElement) {
        // Phones may have no full screen, then the page is large enough.
        document.documentElement.requestFullscreen?.().then(
          () => {
            own = true;
          },
          () => undefined,
        );
      }
    }
    return () => {
      ended = true;
      document.removeEventListener("visibilitychange", stayAwake);
      document.removeEventListener("fullscreenchange", changed);
      void lock?.release();
      if (own && document.fullscreenElement) {
        void document.exitFullscreen();
      }
    };
  }, [shown]);
}
