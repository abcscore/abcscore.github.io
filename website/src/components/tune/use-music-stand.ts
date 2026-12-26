/**
 * The sheet as large as the screen, to play from it.
 *
 * @module
 */
"use client";

import type { MouseEvent, RefObject } from "react";
import { useRef, useState } from "react";
import { readStorage, writeStorage } from "@/lib/browser-storage";
import { linesOf } from "@/lib/editor/sheet-marks";
import { firstZoom, leavesSheet, nextZoom, turnedPage } from "@/lib/stage";
import { useStage } from "@/lib/use-stage";

/** What the size of the notes on the music stand is remembered under. */
const ZOOM_KEY = "abcscore.stage-zoom";

/** The part of the width that turns back when the sheet is tapped there. */
const BACK_SHARE = 0.33;

/** The keys that turn the pages, also those of foot pedals. */
const PAGE_KEYS: Readonly<Record<string, 1 | -1 | undefined>> = {
  arrowright: 1,
  arrowdown: 1,
  pagedown: 1,
  arrowleft: -1,
  arrowup: -1,
  pageup: -1,
};

/** Playing one tune after another from the music stand. */
export type Setlist = {
  /** Which tune is shown, e.g. "2/12". */
  place: string;
  /** Shows the next (1) or the last (-1) tune, if there is one. */
  onSong: (direction: 1 | -1) => void;
  onClose: () => void;
};

/** The music stand. */
export type MusicStand = {
  onStage: boolean;
  /** How large the notes are drawn, 1 for the usual size. */
  drawnZoom: number;
  /** What scrolls the sheet on the music stand. */
  stageRef: RefObject<HTMLDivElement | null>;
  /** The place of the playback below the music stand. */
  stageSlot: HTMLElement | null;
  setStageSlot: (slot: HTMLElement | null) => void;
  openStage: () => void;
  closeStage: () => void;
  stepZoom: (direction: 1 | -1) => void;
  turnPage: (direction: 1 | -1) => void;
  tapStage: (event: MouseEvent<HTMLDivElement>) => void;
  /** A key was pressed; tells whether it is one of the music stand. */
  pressStageKey: (event: KeyboardEvent, typing: boolean) => boolean;
};

/**
 * Puts the sheet on the music stand.
 *
 * @param setlist - the tunes it shows one of, null for a single one
 * @param onRedraw - told before the sheet is drawn in another size
 */
export function useMusicStand(
  setlist: Setlist | null,
  onRedraw: () => void,
): MusicStand {
  /** How large the notes are on the music stand, null while it is closed. */
  const [stageZoom, setStageZoom] = useState<number | null>(() =>
    setlist ? firstZoom(readStorage(ZOOM_KEY), window.innerWidth) : null,
  );
  const onStage = stageZoom !== null;
  /** The place of the playback below the music stand. */
  const [stageSlot, setStageSlot] = useState<HTMLElement | null>(null);
  /** What scrolls the sheet on the music stand. */
  const stageRef = useRef<HTMLDivElement>(null);
  // With several tunes the caller fills the screen, for all of them.
  useStage(onStage && !setlist, closeStage);
  const drawnZoom = stageZoom ?? 1;

  /** Puts the sheet on the music stand. */
  function openStage(): void {
    changeZoom(firstZoom(readStorage(ZOOM_KEY), window.innerWidth));
  }

  function closeStage(): void {
    if (setlist) {
      setlist.onClose();
    } else {
      changeZoom(null);
    }
  }

  /** Draws the sheet in another size, the sound goes on where it is. */
  function changeZoom(zoom: number | null): void {
    if ((zoom ?? 1) !== drawnZoom) {
      onRedraw();
    }
    setStageZoom(zoom);
  }

  function stepZoom(direction: 1 | -1): void {
    const zoom = nextZoom(drawnZoom, direction);
    writeStorage(ZOOM_KEY, String(zoom));
    changeZoom(zoom);
  }

  function turnPage(direction: 1 | -1): void {
    const frame = stageRef.current;
    if (frame) {
      const lines = linesOf(frame);
      const view = { top: frame.scrollTop, height: frame.clientHeight };
      if (setlist && leavesSheet(lines, view, direction)) {
        setlist.onSong(direction);
      } else {
        frame.scrollTo({
          top: turnedPage(lines, view, direction),
          behavior: "smooth",
        });
      }
    }
  }

  /** A tap on the sheet turns the page: on the left back, else on. */
  function tapStage(event: MouseEvent<HTMLDivElement>): void {
    const place = event.currentTarget.getBoundingClientRect();
    event.stopPropagation();
    turnPage(event.clientX - place.left < place.width * BACK_SHARE ? -1 : 1);
  }

  /** A key was pressed at the music stand, where nothing is edited. */
  function pressStageKey(event: KeyboardEvent, typing: boolean): boolean {
    const direction = PAGE_KEYS[event.key.toLowerCase()];
    if (direction && !typing) {
      turnPage(direction);
    } else if (event.key === "Escape") {
      closeStage();
    }
    return (direction !== undefined && !typing) || event.key === "Escape";
  }

  return {
    onStage,
    drawnZoom,
    stageRef,
    stageSlot,
    setStageSlot,
    openStage,
    closeStage,
    stepZoom,
    turnPage,
    tapStage,
    pressStageKey,
  };
}
