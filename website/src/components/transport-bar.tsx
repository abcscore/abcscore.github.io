/**
 * Play, pause, stop and the position in the tune.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";
import type { ReactElement } from "react";
import { PauseIcon, PlayIcon, StopIcon } from "@/components/icons";
import { formatClock } from "@/lib/playback-time";

/** What the player is doing right now. */
export type PlayerStatus = "stopped" | "loading" | "playing" | "paused";

/** Steps of the position slider - fine enough to look continuous. */
const SLIDER_STEPS = 1000;

/** Where a pressed space bar is needed for typing or choosing. */
const TYPING_FIELDS = "input:not([type=range]), textarea, select";

type TransportBarProps = {
  status: PlayerStatus;
  /** Position in the tune, from 0 to 1. */
  progress: number;
  /** Length of the tune in seconds at the current tempo. */
  duration: number;
  disabled: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  /** The user dragged the position, given from 0 to 1. */
  onSeek: (fraction: number) => void;
};

/** The transport controls with the position slider and the clock. */
export function TransportBar({
  status,
  progress,
  duration,
  disabled,
  onPlay,
  onPause,
  onStop,
  onSeek,
}: TransportBarProps): ReactElement {
  const active = status === "playing" || status === "loading";
  const playButton = useRef<HTMLButtonElement>(null);

  // The space bar is play and pause, wherever the focus is on the page.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches(TYPING_FIELDS));
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (event.code === "Space" && plain && !typing) {
        // Otherwise the page scrolls or the focused button is pressed.
        event.preventDefault();
        if (!event.repeat) {
          playButton.current?.click();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <div className="flex items-center gap-3">
      <button
        ref={playButton}
        type="button"
        disabled={disabled}
        onClick={active ? onPause : onPlay}
        aria-label={active ? "Pause" : "Abspielen"}
        className="bg-accent hover:bg-accent-strong flex size-12 shrink-0 items-center justify-center rounded-full text-white transition-colors disabled:opacity-40"
      >
        {status === "loading" ? <Spinner /> : null}
        {status === "playing" ? <PauseIcon /> : null}
        {active ? null : <PlayIcon />}
      </button>
      <button
        type="button"
        disabled={disabled || status === "stopped"}
        onClick={onStop}
        aria-label="Stopp"
        className="border-line hover:border-ink-soft flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-40"
      >
        <StopIcon />
      </button>
      <span className="w-10 text-right text-sm tabular-nums">
        {formatClock(progress * duration)}
      </span>
      <input
        type="range"
        min={0}
        max={SLIDER_STEPS}
        value={Math.round(progress * SLIDER_STEPS)}
        disabled={disabled}
        onChange={(event) => onSeek(Number(event.target.value) / SLIDER_STEPS)}
        aria-label="Position"
        className="min-w-0 flex-1"
      />
      <span className="text-ink-soft w-10 text-sm tabular-nums">
        {formatClock(duration)}
      </span>
    </div>
  );
}

/** Shown while the instrument sounds are loaded. */
function Spinner(): ReactElement {
  return (
    <span
      role="status"
      aria-label="Lädt"
      className="size-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
    />
  );
}
