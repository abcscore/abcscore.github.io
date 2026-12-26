/**
 * How the width is shared between the text and the sheet.
 *
 * @module
 */
"use client";

import type { PointerEvent } from "react";
import { useState, useSyncExternalStore } from "react";
import {
  readStorage,
  subscribeToNothing,
  writeStorage,
} from "@/lib/browser-storage";

/** What the share of the ABC text in the width is remembered under. */
const SHARE_KEY = "abcscore.text-share";

/** The share of the ABC text in the width beside the sheet, in percent. */
const TEXT_SHARE = { initial: 40, least: 15, most: 75 };

/** A whole, in percent. */
const PERCENT = 100;

/** The share of the text, and the ways to change it. */
type TextShare = {
  /** In percent of the width. */
  share: number;
  resize: (event: PointerEvent<HTMLDivElement>) => void;
  keepShare: () => void;
  resetShare: () => void;
};

/** Shares the width as the user left it the last time. */
export function useTextShare(): TextShare {
  /** The share of the text as it was dragged while this tune is shown. */
  const [draggedShare, setDraggedShare] = useState<number | null>(null);
  const storedShare = useSyncExternalStore(
    subscribeToNothing,
    readStoredShare,
    () => TEXT_SHARE.initial,
  );
  const share = draggedShare ?? storedShare;

  /** The handle between the ABC text and the sheet is dragged. */
  function resize(event: PointerEvent<HTMLDivElement>): void {
    const frame = event.currentTarget.parentElement?.getBoundingClientRect();
    if (frame && event.currentTarget.hasPointerCapture(event.pointerId)) {
      setDraggedShare(
        limitedShare(((event.clientX - frame.left) / frame.width) * PERCENT),
      );
    }
  }

  /** Remembers the share the text was dragged to. */
  function keepShare(): void {
    writeStorage(SHARE_KEY, String(share));
  }

  function resetShare(): void {
    setDraggedShare(TEXT_SHARE.initial);
    writeStorage(SHARE_KEY, String(TEXT_SHARE.initial));
  }

  return { share, resize, keepShare, resetShare };
}

/** Keeps the share of the ABC text within what leaves both sides usable. */
function limitedShare(share: number): number {
  return Math.min(TEXT_SHARE.most, Math.max(TEXT_SHARE.least, share));
}

/** The share of the ABC text the user chose last, in percent. */
function readStoredShare(): number {
  const stored = Number(readStorage(SHARE_KEY));
  return stored > 0 ? limitedShare(stored) : TEXT_SHARE.initial;
}
