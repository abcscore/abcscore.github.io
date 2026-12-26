/**
 * What is selected on the sheet.
 *
 * @module
 */
"use client";

import type { RefObject } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ScoreItem } from "@/lib/editor/score-items";
import type { Selection } from "@/lib/editor/selection";
import { selectedItems } from "@/lib/editor/selection";

/** The selected elements of the sheet. */
export type Selecting = {
  /** A place in the selected element, null for nothing selected. */
  cursor: number | null;
  /** A place at the other end if several are selected, else null. */
  anchor: number | null;
  selection: Selection | null;
  /** Everything selectable of the sheet as it is drawn right now. */
  itemsRef: RefObject<ScoreItem[]>;
  /** The voice text and sheet follow: that of the last selected element. */
  leadRef: RefObject<string | null>;
  /** Takes away the colour abcjs gives to what was clicked. */
  unpickRef: RefObject<() => void>;
  select: (next: number | null, other?: number | null) => void;
  selected: () => ScoreItem[];
};

/**
 * Keeps what is selected.
 *
 * @param onSelection - told whether anything is selected
 */
export function useSelection(
  onSelection: (selected: boolean) => void,
): Selecting {
  /** A place in the selected element, null for nothing selected. */
  const [cursor, setCursor] = useState<number | null>(null);
  /** A place at the other end if several are selected, else null. */
  const [anchor, setAnchor] = useState<number | null>(null);
  const selection = useMemo(
    () => (cursor === null ? null : { cursor, anchor }),
    [cursor, anchor],
  );
  /** Everything selectable of the sheet as it is drawn right now. */
  const itemsRef = useRef<ScoreItem[]>([]);
  /** The voice text and sheet follow: that of the last selected element. */
  const leadRef = useRef<string | null>(null);
  /** Takes away the colour abcjs gives to what was clicked. */
  const unpickRef = useRef<() => void>(() => undefined);

  const hasSelection = cursor !== null;
  useEffect(() => {
    onSelection(hasSelection);
    // Only the selection counts, not a new function of the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSelection]);

  /** Selects an element - or all from it to another one, or nothing. */
  function select(next: number | null, other: number | null = null): void {
    setCursor(next);
    setAnchor(other === next ? null : other);
  }

  /** All selected elements in reading order. */
  function selected(): ScoreItem[] {
    return selectedItems(itemsRef.current, selection);
  }

  return {
    cursor,
    anchor,
    selection,
    itemsRef,
    leadRef,
    unpickRef,
    select,
    selected,
  };
}
