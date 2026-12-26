/**
 * What is open: the folders, the files in their tabs, and which is shown.
 *
 * @module
 */
"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OpenFolder } from "@/components/tune-library";
import { NO_HISTORY } from "@/lib/edit-history";
import type { GitMark } from "@/lib/git-status";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Root } from "@/lib/open-roots";
import { tunesOfRoot } from "@/lib/open-roots";
import type { Origin, Tab } from "@/lib/open-tabs";

/** The marks of a folder that is no repository. */
const NO_MARKS: Record<string, GitMark> = {};

/** The open folders and files, and the ways to change them. */
export type Workspace = {
  tabs: Tab[];
  activeId: string | null;
  setActiveId: Dispatch<SetStateAction<string | null>>;
  /** The file that is shown, null for none. */
  active: Tab | null;
  roots: Root[];
  openFolders: OpenFolder[];
  hasFolders: boolean;
  /** What the list at the left holds. */
  listed: Origin;
  /** The key of something that went wrong, empty for nothing. */
  message: MessageKey | "";
  setMessage: Dispatch<SetStateAction<MessageKey | "">>;
  /** The latest state, for what runs outside of a render. */
  latest: RefObject<{ tabs: Tab[]; roots: Root[] }>;
  putTabs: (next: Tab[]) => void;
  putRoots: (next: Root[]) => void;
  changeTab: (id: string, change: Partial<Tab>) => void;
  openTab: (tab: Tab, replacing?: string | null) => void;
  dropTabs: (gone: (tab: Tab) => boolean) => void;
  looseTab: (fileName: string, text: string) => Tab;
};

/** Keeps what is open. */
export function useWorkspace(): Workspace {
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [roots, setRoots] = useState<Root[]>([]);
  /** The key of something that went wrong, empty for nothing. */
  const [message, setMessage] = useState<MessageKey | "">("");
  const opened = useRef(0);
  /** The latest state, for what runs outside of a render. */
  const latest = useRef({ tabs, roots });

  const openFolders = useMemo(
    () =>
      roots.map((root) => ({
        id: root.id,
        name: root.handle.name,
        tunes: tunesOfRoot(root),
        folders: root.folders,
        branch: root.git?.branch ?? "",
        marks: root.git?.marks ?? NO_MARKS,
      })),
    [roots],
  );
  const active = tabs.find((tab) => tab.id === activeId) ?? null;
  const hasFolders = roots.length > 0;
  const listed: Origin = hasFolders ? "folder" : "example";

  useEffect(() => {
    latest.current = { tabs, roots };
  });

  /** Sets the tabs - at once also for what runs before the next render. */
  function putTabs(next: Tab[]): void {
    latest.current = { ...latest.current, tabs: next };
    setTabs(next);
  }

  /** Sets the open folders, and remembers them for the next visit. */
  function putRoots(next: Root[]): void {
    latest.current = { ...latest.current, roots: next };
    setRoots(next);
  }

  /** Changes one tab and leaves the others as they are. */
  function changeTab(id: string, change: Partial<Tab>): void {
    putTabs(
      latest.current.tabs.map((tab) =>
        tab.id === id ? { ...tab, ...change } : tab,
      ),
    );
  }

  /**
   * Shows a file in its tab, opening one if there is none yet.
   *
   * @param tab - the tab for the file
   * @param replacing - id of a tab the file takes the place of, if any
   */
  function openTab(tab: Tab, replacing: string | null = null): void {
    const current = latest.current.tabs;
    const known = current.some((other) => other.id === tab.id);
    let next = current;
    if (replacing !== null) {
      next = current.map((other) => (other.id === replacing ? tab : other));
    } else if (!known) {
      next = [...current, tab];
    }
    putTabs(next);
    setActiveId(tab.id);
    setMessage("");
  }

  /** A tab for a text that belongs to no list. */
  function looseTab(fileName: string, text: string): Tab {
    opened.current++;
    return {
      id: `file#${opened.current}`,
      revision: 0,
      origin: "file",
      rootId: null,
      libraryId: null,
      handle: null,
      fileName,
      storageKey: `file:${fileName}`,
      draft: text,
      saved: text,
      disk: text,
      history: NO_HISTORY,
      notice: "",
      preview: false,
    };
  }

  /** Takes tabs away and shows one of those that are left. */
  function dropTabs(gone: (tab: Tab) => boolean): void {
    const current = latest.current.tabs;
    const kept = current.filter((tab) => !gone(tab));
    if (kept.length !== current.length) {
      putTabs(kept);
      setActiveId((id) =>
        kept.some((tab) => tab.id === id) ? id : (kept.at(-1)?.id ?? null),
      );
    }
  }

  return {
    tabs,
    activeId,
    setActiveId,
    active,
    roots,
    openFolders,
    hasFolders,
    listed,
    message,
    setMessage,
    latest,
    putTabs,
    putRoots,
    changeTab,
    openTab,
    dropTabs,
    looseTab,
  };
}
