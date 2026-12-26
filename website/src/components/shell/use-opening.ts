/**
 * Opens files and folders, and closes them again.
 *
 * @module
 */
"use client";

import type { Questions } from "@/components/shell/use-questions";
import { FOLDER_ERROR } from "@/components/shell/use-refreshing";
import type { Workspace } from "@/components/shell/use-workspace";
import { ALL_FORBIDDEN, baseName } from "@/lib/file-names";
import { readGitState } from "@/lib/git-status";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import type { Root } from "@/lib/open-roots";
import { rootIdOf, tunesOfRoot } from "@/lib/open-roots";
import type { Tab } from "@/lib/open-tabs";
import { isDirty, tabFor } from "@/lib/open-tabs";
import { isShareHash, readShareHash } from "@/lib/share-link";
import type { DroppedFile, SingleFileHandle } from "@/lib/single-file";
import { isTuneFileName, pathInFolder, sameFile } from "@/lib/single-file";
import type { FolderHandle } from "@/lib/tune-folder";
import {
  pickFolder,
  readFolder,
  rememberFolders,
  sameFolder,
} from "@/lib/tune-folder";
import type { Tune } from "@/lib/tune-library";
import { ABC_EXTENSION } from "@/lib/tune-library";

/** The ways to open and to close something. */
export type Opening = {
  look: (tune: Tune) => void;
  pin: (id: string) => void;
  openSingle: (picked: DroppedFile, unsaved?: boolean) => Promise<void>;
  importFile: (
    file: File,
    read: (file: File) => Promise<string | null>,
    failure: MessageKey,
  ) => Promise<void>;
  openShared: () => Promise<void>;
  addFolder: (handle: FolderHandle) => Promise<void>;
  chooseFolder: () => Promise<void>;
  closeTab: (id: string) => Promise<void>;
  closeTabs: (ids: string[]) => Promise<void>;
  closeFolders: (closing: (root: Root) => boolean) => Promise<void>;
};

/** Lets the user open files and folders and close them. */
export function useOpening(
  {
    tabs,
    roots,
    listed,
    latest,
    putRoots,
    changeTab,
    openTab,
    dropTabs,
    looseTab,
    setActiveId,
    setMessage,
  }: Workspace,
  { ask, tell }: Questions,
): Opening {
  const t = useTranslation();

  /**
   * Shows a file picked in the list - in a tab that is only a look, which
   * the next picked file takes over, unless the file has a tab already.
   */
  function look(tune: Tune): void {
    const tab = tabFor(tune, listed, rootIdOf(roots, tune));
    const current = latest.current.tabs;
    const known = current.some((other) => other.id === tab.id);
    const passing = current.find((other) => other.preview && !isDirty(other));
    openTab({ ...tab, preview: true }, known ? null : (passing?.id ?? null));
  }

  /** Makes a tab stay. */
  function pin(id: string): void {
    changeTab(id, { preview: false });
  }

  /**
   * Opens a file of the computer on its own, in a tab of its own - or
   * shows its tab, if the same file is open already.
   */
  async function openSingle(
    { file, handle }: DroppedFile,
    unsaved = false,
  ): Promise<void> {
    let open: Tab | undefined;
    if (handle) {
      for (const tab of latest.current.tabs) {
        if (!open && tab.handle && (await sameFile(tab.handle, handle))) {
          open = tab;
        }
      }
    }
    const inFolder = handle ? await folderTab(handle) : null;
    if (open) {
      setActiveId(open.id);
    } else if (inFolder) {
      // A file of an open folder is that file - with its whole path.
      openTab(inFolder);
    } else {
      const abc = (await file.text()).replaceAll("\r\n", "\n");
      openTab({
        ...looseTab(file.name, abc),
        handle,
        // What was imported lies nowhere yet: it counts as changed.
        saved: unsaved ? "" : abc,
      });
    }
  }

  /** The tab of a file as part of an open folder - null if it lies elsewhere. */
  async function folderTab(handle: SingleFileHandle): Promise<Tab | null> {
    let tab: Tab | null = null;
    for (const root of latest.current.roots) {
      const path = tab ? null : await pathInFolder(root.handle, handle);
      const tune = tunesOfRoot(root).find((other) => other.fileName === path);
      if (tune) {
        tab = tabFor(tune, "folder", root.id);
      }
    }
    return tab;
  }

  /**
   * A file of another format was chosen: it opens as a new tune in ABC.
   *
   * @param file - the chosen file
   * @param read - turns the file into ABC text, null if it is unreadable
   * @param failure - what to tell the user then
   */
  async function importFile(
    file: File,
    read: (file: File) => Promise<string | null>,
    failure: MessageKey,
  ): Promise<void> {
    const abc = await read(file);
    if (abc === null) {
      await tell(t("shell.import.failed.title"), t(failure));
    } else {
      const name = `${baseName(file.name)}${ABC_EXTENSION}`;
      await openSingle({ file: new File([abc], name), handle: null }, true);
    }
  }

  /** Opens the tune the page was called with, if its address has one. */
  async function openShared(): Promise<void> {
    const { hash, pathname, search } = window.location;
    if (isShareHash(hash)) {
      // Taken off at once: a reload must not open it a second time.
      window.history.replaceState(null, "", pathname + search);
      const tune = await readShareHash(hash);
      if (tune) {
        const plain = tune.name.replace(ALL_FORBIDDEN, " ").trim();
        const name = isTuneFileName(plain)
          ? plain
          : `${plain || t("shell.ask.newTune.value")}${ABC_EXTENSION}`;
        const file = new File([tune.text], name);
        await openSingle({ file, handle: null }, true);
      } else {
        await tell(t("shell.share.title"), t("shell.share.unreadable"));
      }
    }
  }

  /** Adds a folder to the open ones - unless it is open already. */
  async function addFolder(handle: FolderHandle): Promise<void> {
    try {
      const content = await readFolder(handle);
      const git = await readGitState(handle, content.files, null);
      const current = latest.current.roots;
      const twins = await Promise.all(
        current.map((root) => sameFolder(root.handle, handle)),
      );
      if (!twins.includes(true)) {
        // The name is the id, so what is remembered fits the next visit.
        const taken = current.map((root) => root.id);
        let id = handle.name;
        for (let number = 2; taken.includes(id); number++) {
          id = `${handle.name}#${number}`;
        }
        const next = [...current, { id, handle, git, ...content }];
        putRoots(next);
        void rememberFolders(next.map((root) => root.handle));
      }
      setMessage("");
    } catch {
      setMessage(FOLDER_ERROR);
    }
  }

  async function chooseFolder(): Promise<void> {
    const handle = await pickFolder();
    if (handle) {
      await addFolder(handle);
    }
  }

  /** Whether tabs may be closed - asks if one of them has changes. */
  async function mayDiscard(closing: readonly Tab[]): Promise<boolean> {
    return (
      !closing.some(isDirty) ||
      (await ask({
        title: t("shell.ask.discard.title"),
        text: t("shell.ask.discard.text"),
        confirmLabel: t("shell.ask.discard.confirm"),
        canCancel: true,
      })) !== null
    );
  }

  async function closeTab(id: string): Promise<void> {
    const tab = latest.current.tabs.find((other) => other.id === id);
    if (tab && (await mayDiscard([tab]))) {
      dropTabs((other) => other.id === id);
    }
  }

  /** Closes several tabs - after one question, if any has changes. */
  async function closeTabs(ids: string[]): Promise<void> {
    const closing = latest.current.tabs.filter((tab) => ids.includes(tab.id));
    if (closing.length > 0 && (await mayDiscard(closing))) {
      dropTabs((tab) => ids.includes(tab.id));
    }
  }

  /** Takes folders out of the list - asks if their files have changes. */
  async function closeFolders(closing: (root: Root) => boolean): Promise<void> {
    const ids = roots.filter(closing).map((root) => root.id);
    const inside = (tab: Tab): boolean =>
      tab.rootId !== null && ids.includes(tab.rootId);
    if (await mayDiscard(tabs.filter(inside))) {
      dropTabs(inside);
      const next = roots.filter((root) => !ids.includes(root.id));
      putRoots(next);
      void rememberFolders(next.map((root) => root.handle));
    }
  }

  return {
    look,
    pin,
    openSingle,
    importFile,
    openShared,
    addFolder,
    chooseFolder,
    closeTab,
    closeTabs,
    closeFolders,
  };
}
