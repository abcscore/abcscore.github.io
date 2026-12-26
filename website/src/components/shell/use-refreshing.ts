/**
 * Keeps up with the open folders and files when they change on the computer.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";
import type { Workspace } from "@/components/shell/use-workspace";
import { readGitState, sameGitState } from "@/lib/git-status";
import type { MessageKey } from "@/lib/i18n/messages";
import type { Root } from "@/lib/open-roots";
import { sameContent, tunesOfRoot } from "@/lib/open-roots";
import { followed, withDiskText } from "@/lib/open-tabs";
import { readSingleFile } from "@/lib/single-file";
import type { FolderHandle } from "@/lib/tune-folder";
import { readFolder } from "@/lib/tune-folder";

/** How often the folder is looked at for changes, in milliseconds. */
const FOLDER_POLL = 2000;

/** What is told when a folder cannot be read or written. */
export const FOLDER_ERROR: MessageKey = "shell.error.folder";

/** The ways to look at the computer again. */
export type Refreshing = {
  refresh: () => Promise<void>;
  refreshSingles: () => Promise<void>;
  /** Does something to an open folder; tells whether that worked. */
  change: (
    rootId: string,
    action: (handle: FolderHandle) => Promise<void>,
  ) => Promise<boolean>;
};

/** Reads what is open again and again, and after every change to it. */
export function useRefreshing({
  tabs,
  roots,
  hasFolders,
  latest,
  putTabs,
  putRoots,
  changeTab,
  setActiveId,
  setMessage,
}: Workspace): Refreshing {
  const reading = useRef(false);
  /** Whether anything is open that may change behind the program's back. */
  const watching = hasFolders || tabs.some(({ handle }) => handle !== null);

  /** Reads the open folders again and takes over what changed in them. */
  async function refresh(): Promise<void> {
    if (!reading.current) {
      reading.current = true;
      try {
        const before = latest.current.roots;
        const read = await Promise.all(
          before.map(async (root) => {
            const content = await readFolder(root.handle, root.files);
            const git = await readGitState(
              root.handle,
              content.files,
              root.git,
            );
            return sameContent(root, content) && sameGitState(root.git, git)
              ? root
              : { ...root, ...content, git };
          }),
        );
        // A folder that was closed in the meantime stays closed.
        const next = latest.current.roots.map(
          (root) => read.find((other) => other.id === root.id) ?? root,
        );
        if (next.some((root, index) => root !== latest.current.roots[index])) {
          putRoots(next);
          follow(next);
        }
      } catch {
        setMessage(FOLDER_ERROR);
      }
      reading.current = false;
    }
  }

  /** Reads the single files again that lie in no open folder. */
  async function refreshSingles(): Promise<void> {
    for (const { id, handle, disk } of latest.current.tabs) {
      const text = handle ? await readSingleFile(handle) : null;
      const tab = latest.current.tabs.find((other) => other.id === id);
      // Saved while it was read: what was read may be older than that.
      if (tab && text !== null && tab.disk === disk) {
        const next = withDiskText(tab, text);
        if (next !== tab) {
          changeTab(id, next);
        }
      }
    }
  }

  /** The folders changed: the open files follow, unless they have changes. */
  function follow(found: readonly Root[]): void {
    const current = latest.current.tabs;
    const next = current.flatMap((tab) => {
      const root = found.find((other) => other.id === tab.rootId);
      const tune = root
        ? tunesOfRoot(root).find((other) => other.id === tab.libraryId)
        : undefined;
      return followed(tab, tune);
    });
    const same =
      next.length === current.length &&
      next.every((tab, index) => tab === current[index]);
    if (!same) {
      putTabs(next);
      setActiveId((id) =>
        next.some((tab) => tab.id === id) ? id : (next.at(-1)?.id ?? null),
      );
    }
  }

  /** Does something to an open folder and reads the folders again. */
  async function change(
    rootId: string,
    action: (handle: FolderHandle) => Promise<void>,
  ): Promise<boolean> {
    const root = roots.find((other) => other.id === rootId);
    let done = false;
    if (root) {
      try {
        await action(root.handle);
        done = true;
      } catch {
        setMessage(FOLDER_ERROR);
      }
      await refresh();
    }
    return done;
  }

  useEffect(() => {
    // What is saved from the page or in the Explorer shows up by itself.
    function look(): void {
      if (document.visibilityState === "visible") {
        void refresh();
        void refreshSingles();
      }
    }
    const timer = watching ? window.setInterval(look, FOLDER_POLL) : null;
    window.addEventListener("focus", look);
    return () => {
      if (timer !== null) {
        window.clearInterval(timer);
      }
      window.removeEventListener("focus", look);
    };
    // The refresh reads the latest state itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching]);

  return { refresh, refreshSingles, change };
}
