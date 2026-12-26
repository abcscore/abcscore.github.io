/**
 * Brings back what was open at the last visit, and keeps it for the next.
 *
 * @module
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { Opening } from "@/components/shell/use-opening";
import type { Workspace } from "@/components/shell/use-workspace";
import {
  readStorage,
  readStoredList,
  writeStorage,
} from "@/lib/browser-storage";
import type { Draft } from "@/lib/draft-store";
import { keepDrafts, placeOfDraft, takeDrafts } from "@/lib/draft-store";
import { tunesOfRoot } from "@/lib/open-roots";
import type { Tab } from "@/lib/open-tabs";
import {
  CHANGED_OUTSIDE,
  draftOf,
  isDirty,
  RECOVERED,
  tabFor,
  tabId,
} from "@/lib/open-tabs";
import { readPreferences } from "@/lib/preferences";
import type { FolderHandle } from "@/lib/tune-folder";
import { hasAccess, recallFolders } from "@/lib/tune-folder";
import type { Tune } from "@/lib/tune-library";

/** What the browser remembers the open tabs and the shown one under. */
const TABS_KEY = "abcscore.tabs";
const ACTIVE_KEY = "abcscore.active-tab";
const PREVIEW_KEY = "abcscore.preview-tab";

/** How long after a change the drafts are kept safe, in milliseconds. */
const DRAFT_DELAY = 500;

/** What is left of the last visit. */
type Session = {
  /** The folders of the last visit that need a click to open again. */
  remembered: FolderHandle[];
  reopenFolders: () => Promise<void>;
};

/**
 * Goes on where the last visit ended.
 *
 * @param tunes - the examples, which may be open in tabs as well
 * @param workspace - what is open
 * @param opening - the ways to open something
 */
export function useSession(
  tunes: readonly Tune[],
  {
    tabs,
    activeId,
    latest,
    putTabs,
    openTab,
    looseTab,
    setActiveId,
  }: Workspace,
  { addFolder, openShared }: Opening,
): Session {
  /** The folders of the last visit that need a click to open again. */
  const [remembered, setRemembered] = useState<FolderHandle[]>([]);
  /** What opens the tune of a link. */
  const sharedOpener = useRef<() => void>(() => undefined);
  /** Drafts of the last visit whose folder still waits to be opened. */
  const waitingDrafts = useRef<Draft[]>([]);
  /** Whether the tabs of the last visit were looked up yet. */
  const [restored, setRestored] = useState(false);
  const anyDirty = tabs.some(isDirty);

  useEffect(() => {
    // Not before the tabs of the last visit are back, or they were lost.
    if (restored) {
      // Tabs of folders that still wait to be opened again are kept.
      const waiting = readStoredList(TABS_KEY).filter((id) =>
        remembered.some((handle) => id.startsWith(`folder:${handle.name}`)),
      );
      const open = tabs
        .filter((tab) => tab.origin !== "file")
        .map((tab) => tab.id);
      writeStorage(TABS_KEY, JSON.stringify([...open, ...waiting]));
      writeStorage(PREVIEW_KEY, tabs.find((tab) => tab.preview)?.id ?? "");
      if (activeId !== null) {
        writeStorage(ACTIVE_KEY, activeId);
      }
    }
  }, [restored, tabs, activeId, remembered]);

  useEffect(() => {
    // What is not saved is kept on the device, in case the program ends
    // without a chance to save.
    function keep(): void {
      void keepDrafts([
        ...latest.current.tabs.filter(isDirty).map(draftOf),
        ...waitingDrafts.current,
      ]);
    }
    function keepHidden(): void {
      // A phone may end a hidden page without another word.
      if (document.visibilityState === "hidden") {
        keep();
      }
    }
    const timer = restored ? window.setTimeout(keep, DRAFT_DELAY) : null;
    if (restored) {
      document.addEventListener("visibilitychange", keepHidden);
    }
    return () => {
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      document.removeEventListener("visibilitychange", keepHidden);
    };
  }, [restored, tabs, latest]);

  useEffect(() => {
    function warn(event: BeforeUnloadEvent): void {
      event.preventDefault();
    }
    if (anyDirty) {
      window.addEventListener("beforeunload", warn);
    }
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyDirty]);

  /** Opens the tabs of the last visit again, as far as their files exist. */
  function restoreTabs(): void {
    const current = latest.current.tabs;
    const passing = readStorage(PREVIEW_KEY);
    const found = readStoredList(TABS_KEY)
      .filter((id) => !current.some((tab) => tab.id === id))
      .flatMap((id) => storedTab(id))
      .map((tab) => ({ ...tab, preview: tab.id === passing }));
    if (found.length > 0) {
      const next = [...current, ...found];
      const wanted = readStorage(ACTIVE_KEY);
      putTabs(next);
      setActiveId((id) =>
        next.some((tab) => tab.id === wanted) ? wanted : (id ?? next[0].id),
      );
    }
  }

  /**
   * Brings back changes that were not saved when the program ended.
   *
   * @param drafts - what was left behind
   * @param waiting - the folders that still wait to be opened
   */
  function restoreDrafts(
    drafts: readonly Draft[],
    waiting: readonly FolderHandle[],
  ): void {
    waitingDrafts.current = [];
    for (const draft of drafts) {
      const [file] = draft.libraryId === null ? [] : storedTab(draft.tabId);
      const place = placeOfDraft(
        draft,
        file?.disk ?? null,
        waiting.some(({ name }) => name === draft.rootId),
      );
      const known = latest.current.tabs.find(({ id }) => id === file?.id);
      if (place === "wait") {
        waitingDrafts.current.push(draft);
      } else if (place !== "done" && file && !(known && isDirty(known))) {
        openTab(
          {
            ...file,
            revision: (known?.revision ?? 0) + 1,
            draft: draft.text,
            notice:
              place === "changedFile" && file.origin === "folder"
                ? CHANGED_OUTSIDE
                : RECOVERED,
          },
          known?.id ?? null,
        );
      } else if (place !== "done") {
        openTab({
          ...looseTab(draft.fileName, draft.text),
          handle: draft.handle,
          saved: place === "loose" || file ? "" : draft.saved,
          disk: draft.saved,
          notice: RECOVERED,
        });
      }
    }
  }

  /** The tab a remembered id stands for - none if its file is not there. */
  function storedTab(id: string): Tab[] {
    const example = tunes.find((tune) => tabId("example", tune.id) === id);
    const root = latest.current.roots.find((other) =>
      id.startsWith(tabId("folder", `${other.id}:`)),
    );
    const file = root
      ? tunesOfRoot(root).find((tune) => tabId("folder", tune.id) === id)
      : undefined;
    let tab: Tab[] = [];
    if (example) {
      tab = [tabFor(example, "example", null)];
    } else if (root && file) {
      tab = [tabFor(file, "folder", root.id)];
    }
    return tab;
  }

  /** Opens the folders of the last visit - the browser asks for each. */
  async function reopenFolders(): Promise<void> {
    const waiting: FolderHandle[] = [];
    for (const handle of remembered) {
      if (await hasAccess(handle, true)) {
        await addFolder(handle);
      } else {
        waiting.push(handle);
      }
    }
    setRemembered(waiting);
    restoreTabs();
    restoreDrafts(waitingDrafts.current, waiting);
  }

  useEffect(() => {
    let cancelled = false;
    void recallFolders().then(async (recalled) => {
      const waiting: FolderHandle[] = [];
      for (const handle of recalled) {
        if (!cancelled && (await hasAccess(handle, false))) {
          await addFolder(handle);
        } else {
          waiting.push(handle);
        }
      }
      if (!cancelled) {
        setRemembered(waiting);
        if (readPreferences().startup === "session") {
          restoreTabs();
        }
        restoreDrafts(await takeDrafts(), waiting);
        setRestored(true);
        await openShared();
      }
    });
    return () => {
      cancelled = true;
    };
    // Runs once: the folders of the last visit are looked up at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Always the function of the latest render, for what waits below.
    sharedOpener.current = () => void openShared();
  });

  useEffect(() => {
    // A link opened while the program runs changes nothing but the address.
    function open(): void {
      sharedOpener.current();
    }
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);

  return { remembered, reopenFolders };
}
