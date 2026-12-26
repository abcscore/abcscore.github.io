/**
 * Creates, renames, copies and deletes the files of the open folders.
 *
 * @module
 */
"use client";

import type { Questions } from "@/components/shell/use-questions";
import type { Refreshing } from "@/components/shell/use-refreshing";
import type { Saving } from "@/components/shell/use-saving";
import type { Workspace } from "@/components/shell/use-workspace";
import type { FolderPlace } from "@/components/tune-library";
import { endingOf, FORBIDDEN_IN_NAMES } from "@/lib/file-names";
import { useTranslation } from "@/lib/i18n/use-translation";
import { copyPath, fileTune } from "@/lib/open-roots";
import { tabId } from "@/lib/open-tabs";
import {
  createFolder,
  removeFolderFile,
  writeFolderFile,
} from "@/lib/tune-folder";
import type { Tune } from "@/lib/tune-library";
import { newTuneAbc } from "@/lib/tune-library";
import { moveResults } from "@/lib/practice-log";
import { moveVersions } from "@/lib/version-store";

/** What can be done to the files of a folder. */
type FolderFiles = {
  createFile: (place: FolderPlace) => Promise<void>;
  createBeside: () => void;
  createSubFolder: (place: FolderPlace) => Promise<void>;
  rename: (tune: Tune) => Promise<void>;
  duplicate: (tune: Tune) => Promise<void>;
  remove: (tune: Tune) => Promise<void>;
};

/** Lets the user change what lies in the open folders. */
export function useFolderFiles(
  { active, roots, changeTab, dropTabs, setActiveId }: Workspace,
  { ask }: Questions,
  { change }: Refreshing,
  { saveIntoFolder }: Saving,
): FolderFiles {
  const t = useTranslation();

  /** A new tune in a folder. */
  async function createFile(place: FolderPlace): Promise<void> {
    const title = await ask({
      title: t("shell.ask.newTune.title"),
      input: {
        label: t("shell.ask.newTune.label"),
        value: t("shell.ask.newTune.value"),
      },
      confirmLabel: t("shell.ask.newTune.confirm"),
      canCancel: true,
    });
    if (title?.trim()) {
      await saveIntoFolder(newTuneAbc(title), title, place, null);
    }
  }

  /** A new tune from the menu: next to the open file, as explorers do it. */
  function createBeside(): void {
    const rootId = active?.rootId ?? roots[0]?.id;
    const beside = active?.rootId ? active.fileName : "";
    if (rootId) {
      void createFile({
        rootId,
        path: beside.slice(0, beside.lastIndexOf("/") + 1),
      });
    }
  }

  async function createSubFolder(place: FolderPlace): Promise<void> {
    const name =
      (
        await ask({
          title: t("shell.ask.newFolder.title"),
          input: { label: t("shell.ask.newFolder.label"), value: "" },
          confirmLabel: t("shell.ask.newFolder.confirm"),
          canCancel: true,
        })
      )?.trim() ?? "";
    if (name !== "" && !FORBIDDEN_IN_NAMES.test(name)) {
      await change(place.rootId, (handle) =>
        createFolder(handle, `${place.path}${name}`),
      );
    }
  }

  async function rename(tune: Tune): Promise<void> {
    const root = roots.find((other) => tune.id.startsWith(`${other.id}:`));
    const file = root?.files.find((other) => other.path === tune.fileName);
    const folderPath = tune.fileName.slice(
      0,
      tune.fileName.lastIndexOf("/") + 1,
    );
    const current = tune.fileName.slice(folderPath.length);
    const typed =
      (
        await ask({
          title: t("shell.ask.rename.title"),
          input: { label: t("shell.ask.rename.label"), value: current },
          confirmLabel: t("shell.ask.rename.confirm"),
          canCancel: true,
        })
      )?.trim() ?? "";
    // The ending tells what the text is, so the file keeps its own.
    const ending = endingOf(tune.fileName);
    const name = typed.toLowerCase().endsWith(ending.toLowerCase())
      ? typed
      : `${typed}${ending}`;
    const path = `${folderPath}${name}`;
    const taken =
      root?.files.some(
        (other) => other.path.toLowerCase() === path.toLowerCase(),
      ) ?? false;
    const valid = typed !== "" && !FORBIDDEN_IN_NAMES.test(typed);
    if (taken && path !== tune.fileName) {
      await ask({
        title: t("shell.ask.renameTaken.title"),
        text: t("shell.ask.renameTaken.text", { name }),
        confirmLabel: t("common.ok"),
        canCancel: false,
      });
    } else if (root && file && valid && path !== tune.fileName) {
      // The tab of the file goes along under its new name - first, so the
      // folder is not seen without the file it shows.
      const renamed = fileTune(root.id, path, file.text);
      const oldId = tabId("folder", tune.id);
      const newId = tabId("folder", renamed.id);
      changeTab(oldId, {
        id: newId,
        libraryId: renamed.id,
        fileName: path,
        storageKey: newId,
      });
      setActiveId((id) => (id === oldId ? newId : id));
      void moveVersions(oldId, newId);
      moveResults(oldId, newId);
      await change(root.id, async (handle) => {
        await writeFolderFile(handle, path, file.text);
        await removeFolderFile(handle, tune.fileName);
      });
    }
  }

  /** Writes a copy of a file beside it, under a name that is free. */
  async function duplicate(tune: Tune): Promise<void> {
    const root = roots.find((other) => tune.id.startsWith(`${other.id}:`));
    const file = root?.files.find((other) => other.path === tune.fileName);
    if (root && file) {
      const path = copyPath(
        t,
        file.path,
        root.files.map((other) => other.path.toLowerCase()),
      );
      await change(root.id, (handle) =>
        writeFolderFile(handle, path, file.text),
      );
    }
  }

  async function remove(tune: Tune): Promise<void> {
    const root = roots.find((other) => tune.id.startsWith(`${other.id}:`));
    const sure =
      root !== undefined &&
      (await ask({
        title: t("shell.ask.deleteFile.title"),
        text: t("shell.ask.deleteFile.text", { name: tune.fileName }),
        confirmLabel: t("shell.ask.deleteFile.confirm"),
        canCancel: true,
      })) !== null;
    if (root && sure) {
      const id = tabId("folder", tune.id);
      dropTabs((tab) => tab.id === id);
      await change(root.id, (handle) =>
        removeFolderFile(handle, tune.fileName),
      );
    }
  }

  return {
    createFile,
    createBeside,
    createSubFolder,
    rename,
    duplicate,
    remove,
  };
}
