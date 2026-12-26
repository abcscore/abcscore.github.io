/**
 * The menu that opens at the pointer on a right click.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";
import type { ReactElement } from "react";

/** A line between two groups of entries. */
export const CONTEXT_LINE = "line" as const;

/** One entry of the menu. */
export type ContextItem = {
  label: string;
  /** The key that does the same, as a hint. */
  shortcut?: string;
  /** Whether the entry cannot be chosen right now. */
  disabled?: boolean;
  onSelect: () => void;
};

/** A menu and the place of the window it opens at, in pixels. */
export type ContextMenuState = {
  x: number;
  y: number;
  items: (ContextItem | typeof CONTEXT_LINE)[];
};

type ContextMenuProps = {
  menu: ContextMenuState;
  /** The menu is done: an entry was chosen or the user went elsewhere. */
  onClose: () => void;
};

/** How high an entry is about, in pixels - to keep the menu on screen. */
const ROW_HEIGHT = 32;

/** How wide the menu is about, in pixels. */
const MENU_WIDTH = 240;

/**
 * The entries at the place of the right click.
 *
 * @remarks
 * A click elsewhere, Escape or scrolling closes the menu. Near the edge of
 * the window it moves in, so all of it can be seen.
 */
export function ContextMenu({ menu, onClose }: ContextMenuProps): ReactElement {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function closeOutside(event: Event): void {
      if (
        event.target instanceof Node &&
        !listRef.current?.contains(event.target)
      ) {
        onClose();
      }
    }
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("pointerdown", closeOutside);
    window.addEventListener("wheel", closeOutside);
    window.addEventListener("keydown", closeOnEscape, { capture: true });
    return () => {
      window.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("wheel", closeOutside);
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
    };
  }, [onClose]);

  return (
    <div
      ref={listRef}
      role="menu"
      style={{
        left: Math.max(0, Math.min(menu.x, window.innerWidth - MENU_WIDTH)),
        top: Math.max(
          0,
          Math.min(menu.y, window.innerHeight - menu.items.length * ROW_HEIGHT),
        ),
        minWidth: MENU_WIDTH,
      }}
      className="border-line bg-paper fixed z-40 flex flex-col rounded-md border py-1 text-sm shadow-lg"
    >
      {menu.items.map((item, index) =>
        item === CONTEXT_LINE ? (
          <hr key={`line-${index}`} className="border-line my-1" />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
            className="hover:bg-desk flex items-center justify-between gap-8 px-4 py-1.5 text-left whitespace-nowrap disabled:opacity-40 disabled:hover:bg-transparent"
          >
            {item.label}
            <span className="text-ink-soft text-xs">{item.shortcut}</span>
          </button>
        ),
      )}
    </div>
  );
}
