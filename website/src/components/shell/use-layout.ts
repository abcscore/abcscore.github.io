/**
 * How the screen is divided: the file list, its width, the bar of note signs.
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
import { useNarrow } from "@/lib/use-narrow";

/** The width of the file list, in pixels: to start with and its limits. */
const EXPLORER_WIDTH = { initial: 260, least: 140, most: 720 };
/** What the browser remembers the width of the file list under. */
const WIDTH_KEY = "abcscore.explorer-width";

/** What is remembered under whether the file list is folded up. */
const EXPLORER_KEY = "abcscore.explorer-hidden";

/** What is remembered under whether the bar of note signs is hidden. */
const TOOLBAR_KEY = "abcscore.toolbar-hidden";

/** What is shown how wide, and the ways to change that. */
export type Layout = {
  /** The width of the file list in pixels. */
  width: number;
  /** Whether the file list is folded up. */
  explorerHidden: boolean;
  /** Whether the bar of note signs is hidden. */
  toolbarHidden: boolean;
  hideExplorer: (hidden: boolean) => void;
  hideToolbar: (hidden: boolean) => void;
  resize: (event: PointerEvent<HTMLDivElement>) => void;
  keepWidth: () => void;
  resetWidth: () => void;
  /** Folds the file list up again where it would cover the shown file. */
  showFile: () => void;
  /** Everything back to how the program starts. */
  reset: () => void;
};

/**
 * Divides the screen as the user left it the last time.
 *
 * @remarks
 * On a narrow page the file list stands above the file. There it is folded
 * up while a file is shown, until the user opens it for that file.
 *
 * @param file - the id of the shown file, null for none
 */
export function useLayout(file: string | null): Layout {
  const narrow = useNarrow();
  /** The file the list was opened or folded up for on a narrow page. */
  const [narrowChoice, setNarrowChoice] = useState<{
    file: string | null;
    hidden: boolean;
  } | null>(null);
  /** The width of the file list as it was dragged in this visit. */
  const [dragged, setDragged] = useState<number | null>(null);
  const storedWidth = useSyncExternalStore(
    subscribeToNothing,
    readStoredWidth,
    () => EXPLORER_WIDTH.initial,
  );
  const width = dragged ?? storedWidth;
  /** Whether the file list is folded up, as chosen in this visit. */
  const [explorerToggled, setExplorerToggled] = useState<boolean | null>(null);
  const explorerStored = useSyncExternalStore(
    subscribeToNothing,
    readExplorerHidden,
    () => false,
  );
  const explorerHidden = narrow
    ? narrowChoice?.file === file
      ? narrowChoice.hidden
      : file !== null
    : (explorerToggled ?? explorerStored);
  /** Whether the bar of note signs is hidden, as chosen in this visit. */
  const [toolbarToggled, setToolbarToggled] = useState<boolean | null>(null);
  const toolbarStored = useSyncExternalStore(
    subscribeToNothing,
    readToolbarHidden,
    () => false,
  );
  const toolbarHidden = toolbarToggled ?? toolbarStored;

  /** Folds the file list up or open and remembers that. */
  function hideExplorer(hidden: boolean): void {
    if (narrow) {
      setNarrowChoice({ file, hidden });
    } else {
      setExplorerToggled(hidden);
      writeStorage(EXPLORER_KEY, String(hidden));
    }
  }

  /** Hides or shows the bar of note signs and remembers that. */
  function hideToolbar(hidden: boolean): void {
    setToolbarToggled(hidden);
    writeStorage(TOOLBAR_KEY, String(hidden));
  }

  /** The handle between file list and tabs is dragged. */
  function resize(event: PointerEvent<HTMLDivElement>): void {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      setDragged(limitedWidth(event.clientX));
    }
  }

  /** Remembers the width the file list was dragged to. */
  function keepWidth(): void {
    writeStorage(WIDTH_KEY, String(width));
  }

  function resetWidth(): void {
    setDragged(EXPLORER_WIDTH.initial);
    writeStorage(WIDTH_KEY, String(EXPLORER_WIDTH.initial));
  }

  function reset(): void {
    resetWidth();
    setNarrowChoice(null);
    setExplorerToggled(false);
    writeStorage(EXPLORER_KEY, String(false));
    hideToolbar(false);
  }

  return {
    width,
    explorerHidden,
    toolbarHidden,
    hideExplorer,
    hideToolbar,
    resize,
    keepWidth,
    resetWidth,
    showFile: () => setNarrowChoice(null),
    reset,
  };
}

/** A width the file list may have. */
function limitedWidth(width: number): number {
  return Math.min(
    EXPLORER_WIDTH.most,
    Math.max(EXPLORER_WIDTH.least, Math.round(width)),
  );
}

/** The width of the file list the browser remembers, or the usual one. */
function readStoredWidth(): number {
  const stored = Number(readStorage(WIDTH_KEY));
  return stored > 0 ? limitedWidth(stored) : EXPLORER_WIDTH.initial;
}

/** Whether the file list was folded up the last time. */
function readExplorerHidden(): boolean {
  return readStorage(EXPLORER_KEY) === "true";
}

/** Whether the bar of note signs was hidden the last time. */
function readToolbarHidden(): boolean {
  return readStorage(TOOLBAR_KEY) === "true";
}
