/**
 * The open files as tabs: one is shown, a click brings up another.
 *
 * @module
 */
"use client";

import { useState } from "react";
import type { MouseEvent, ReactElement } from "react";
import type { ContextMenuState } from "@/components/context-menu";
import { CONTEXT_LINE, ContextMenu } from "@/components/context-menu";
import { useTranslation } from "@/lib/i18n/use-translation";

/** What a tab shows of its file. */
export type TabLabel = {
  id: string;
  /** The name of the file, without its folders. */
  name: string;
  /** The whole path, for the tooltip and to copy. */
  path: string;
  /** Whether the file has changes that are not saved yet. */
  dirty: boolean;
  /** Whether the tab is only a look: the next opened file takes its place. */
  preview: boolean;
};

type TabBarProps = {
  tabs: TabLabel[];
  /** Id of the tab that is shown, null without any. */
  activeId: string | null;
  onSelect: (id: string) => void;
  /** The user wants a tab to stay, by a double click. */
  onPin: (id: string) => void;
  onClose: (id: string) => void;
  /** Several tabs are to be closed at once: their ids. */
  onCloseSeveral: (ids: string[]) => void;
};

/** The mouse button that closes a tab, as in other programs: the wheel. */
const MIDDLE_BUTTON = 1;

/**
 * One tab per open file, with a mark for unsaved changes and a close.
 *
 * @remarks
 * A tab that is only a look shows its name in italics; a double click
 * makes it stay.
 */
export function TabBar({
  tabs,
  activeId,
  onSelect,
  onPin,
  onClose,
  onCloseSeveral,
}: TabBarProps): ReactElement {
  const t = useTranslation();
  /** The menu of a right click on a tab, while it is open. */
  const [menu, setMenu] = useState<ContextMenuState | null>(null);

  /** A pressed wheel would start scrolling by itself and eat the click. */
  function keepFromScrolling(event: MouseEvent): void {
    if (event.button === MIDDLE_BUTTON) {
      event.preventDefault();
    }
  }

  function closeOnWheelClick(event: MouseEvent, id: string): void {
    if (event.button === MIDDLE_BUTTON) {
      event.preventDefault();
      onClose(id);
    }
  }

  /** A right click on a tab: closing in every way, its path, keeping it. */
  function openMenu(event: MouseEvent, tab: TabLabel): void {
    const ids = tabs.map((other) => other.id);
    event.preventDefault();
    setMenu({
      x: event.clientX,
      y: event.clientY,
      items: [
        { label: t("common.close"), onSelect: () => onClose(tab.id) },
        {
          label: t("shell.tabs.closeOthers"),
          onSelect: () => onCloseSeveral(ids.filter((id) => id !== tab.id)),
        },
        {
          label: t("shell.tabs.closeToRight"),
          onSelect: () => onCloseSeveral(ids.slice(ids.indexOf(tab.id) + 1)),
        },
        {
          label: t("shell.tabs.closeSaved"),
          onSelect: () =>
            onCloseSeveral(
              tabs.filter((other) => !other.dirty).map((other) => other.id),
            ),
        },
        {
          label: t("shell.tabs.closeAll"),
          onSelect: () => onCloseSeveral(ids),
        },
        CONTEXT_LINE,
        {
          label: t("shell.tabs.copyPath"),
          onSelect: () => void navigator.clipboard.writeText(tab.path),
        },
        ...(tab.preview
          ? [
              CONTEXT_LINE,
              {
                label: t("shell.tabs.keepOpen"),
                onSelect: () => onPin(tab.id),
              },
            ]
          : []),
      ],
    });
  }

  return (
    <div
      role="tablist"
      aria-label={t("shell.tabs.label")}
      className="flex min-w-0 flex-1 basis-full overflow-x-auto md:basis-0"
    >
      {tabs.map((tab) => (
        <div
          key={tab.id}
          title={tab.path}
          onMouseDown={keepFromScrolling}
          onAuxClick={(event) => closeOnWheelClick(event, tab.id)}
          onContextMenu={(event) => openMenu(event, tab)}
          className={`border-line group flex shrink-0 items-center border-r text-sm ${
            tab.id === activeId
              ? "bg-paper text-ink"
              : "text-ink-soft hover:bg-paper/60"
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab.id === activeId}
            onClick={() => onSelect(tab.id)}
            onDoubleClick={() => onPin(tab.id)}
            className={`max-w-56 truncate py-1.5 pr-1 pl-3 ${
              tab.preview ? "italic" : ""
            }`}
          >
            {tab.name}
          </button>
          <button
            type="button"
            onClick={() => onClose(tab.id)}
            title={t("shell.tabs.closeNamed", { name: tab.name })}
            aria-label={t("shell.tabs.closeNamed", { name: tab.name })}
            className="hover:bg-line/60 mr-1 flex size-5 items-center justify-center rounded text-xs"
          >
            <span
              className={
                tab.dirty
                  ? "text-base leading-none group-hover:hidden"
                  : "hidden"
              }
            >
              ●
            </span>
            <span className={tab.dirty ? "hidden group-hover:inline" : ""}>
              ✕
            </span>
          </button>
        </div>
      ))}
      {menu ? <ContextMenu menu={menu} onClose={() => setMenu(null)} /> : null}
    </div>
  );
}
