/**
 * Saves the open files - to where they came from, by hand or by itself.
 *
 * @module
 */
"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Refreshing } from "@/components/shell/use-refreshing";
import type { Workspace } from "@/components/shell/use-workspace";
import type { FolderPlace } from "@/components/tune-library";
import { downloadTune } from "@/lib/download";
import { readField } from "@/lib/editor/abc-fields";
import { endingOf } from "@/lib/file-names";
import type { MessageKey } from "@/lib/i18n/messages";
import { fileTune } from "@/lib/open-roots";
import type { Tab } from "@/lib/open-tabs";
import { abcOf, CHANGED_OUTSIDE, isDirty, tabFor } from "@/lib/open-tabs";
import {
  readPreferences,
  serverPreferences,
  subscribePreferences,
} from "@/lib/preferences";
import type { SingleFileHandle } from "@/lib/single-file";
import { writeSingleFile } from "@/lib/single-file";
import { writeFolderFile } from "@/lib/tune-folder";
import { ABC_EXTENSION, fileNameFor } from "@/lib/tune-library";
import { keepVersion } from "@/lib/version-store";

/** For the time between two automatic savings. */
const MILLISECONDS_PER_MINUTE = 60_000;

/** What is told when a file cannot be written. */
const FILE_ERROR: MessageKey = "shell.error.fileNotSaved";

/** The ways to save. */
export type Saving = {
  save: (tab: Tab) => Promise<void>;
  saveActive: () => void;
  saveIntoFolder: (
    tuneText: string,
    title: string,
    place: FolderPlace,
    replacing: string | null,
    ending?: string,
  ) => Promise<void>;
};

/** Lets the user save, and saves by itself if that is switched on. */
export function useSaving(
  {
    active,
    roots,
    hasFolders,
    latest,
    changeTab,
    openTab,
    setMessage,
  }: Workspace,
  { refresh, refreshSingles, change }: Refreshing,
): Saving {
  const { autoSave, autoSaveMinutes } = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  /** What the timer of the automatic saving calls. */
  const autoSaver = useRef<() => void>(() => undefined);

  async function save(tab: Tab): Promise<void> {
    void keepVersion(tab.storageKey, tab.saved, tab.draft);
    if (tab.handle) {
      await saveSingle(tab, tab.handle);
    } else if (tab.origin === "folder" && tab.rootId !== null) {
      // Set before writing, so the folder's echo is not taken for a change.
      changeTab(tab.id, { saved: tab.draft, disk: tab.draft, notice: "" });
      await change(tab.rootId, (handle) =>
        writeFolderFile(handle, tab.fileName, tab.draft),
      );
    } else if (hasFolders) {
      await saveIntoFolder(
        tab.draft,
        readField(abcOf(tab), "T").trim(),
        { rootId: roots[0].id, path: "" },
        tab.id,
        endingOf(tab.fileName),
      );
    } else {
      downloadTune(tab.fileName, tab.draft);
      changeTab(tab.id, { saved: tab.draft, notice: "" });
    }
  }

  /** Writes a single file back to where it was dropped from. */
  async function saveSingle(tab: Tab, handle: SingleFileHandle): Promise<void> {
    try {
      if (await writeSingleFile(handle, tab.draft)) {
        changeTab(tab.id, { saved: tab.draft, disk: tab.draft, notice: "" });
      }
    } catch {
      setMessage(FILE_ERROR);
    }
  }

  /**
   * Stores a tune as a new file of a folder and opens that.
   *
   * @param tuneText - the text of the tune
   * @param title - what the file is named after
   * @param place - the folder to put it in
   * @param replacing - id of the tab the new file takes the place of
   * @param ending - what the name of the file ends in
   */
  async function saveIntoFolder(
    tuneText: string,
    title: string,
    place: FolderPlace,
    replacing: string | null,
    ending: string = ABC_EXTENSION,
  ): Promise<void> {
    const root = roots.find((other) => other.id === place.rootId);
    const name = fileNameFor(
      title,
      (root?.files ?? [])
        .filter((file) => file.path.startsWith(place.path))
        .map((file) => file.path.slice(place.path.length)),
      ending,
    );
    const path = `${place.path}${name}`;
    const text = `${tuneText.trimEnd()}\n`;
    const written = await change(place.rootId, (handle) =>
      writeFolderFile(handle, path, text),
    );
    if (written) {
      openTab(
        tabFor(fileTune(place.rootId, path, text), "folder", place.rootId),
        replacing,
      );
    }
  }

  /**
   * Saving by itself: every changed file that has a place to go to.
   *
   * @remarks
   * Files without a place stay as they are - saving them would ask for
   * one or download them. So do files that were changed outside: only the
   * user can decide which of the two texts is to be kept.
   */
  async function saveChanged(): Promise<void> {
    // The last look at the files may be some seconds old.
    await Promise.all([refresh(), refreshSingles()]);
    const safe = latest.current.tabs.filter(
      (tab) => isDirty(tab) && tab.notice !== CHANGED_OUTSIDE,
    );
    for (const tab of safe) {
      if (tab.handle || (tab.origin === "folder" && tab.rootId !== null)) {
        void save(tab);
      }
    }
  }

  /** Saving from the menu: the file that is shown. */
  function saveActive(): void {
    if (active) {
      void save(active);
    }
  }

  useEffect(() => {
    // Always the function of the latest render, for the timer below.
    autoSaver.current = () => void saveChanged();
  });

  useEffect(() => {
    const timer = autoSave
      ? window.setInterval(
          () => autoSaver.current(),
          autoSaveMinutes * MILLISECONDS_PER_MINUTE,
        )
      : null;
    return () => {
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [autoSave, autoSaveMinutes]);

  return { save, saveActive, saveIntoFolder };
}
