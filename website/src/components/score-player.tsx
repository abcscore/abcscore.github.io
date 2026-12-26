/**
 * The editor screen: the menu bar, the user's folder of tunes or the
 * examples at the left, and the open files as tabs. What it can do is in the
 * hooks and parts of the folder shell.
 *
 * @module
 */
"use client";

import type { CSSProperties, ReactElement } from "react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AskDialog } from "@/components/ask-dialog";
import { FilePath } from "@/components/file-path";
import { MenuBar } from "@/components/menu-bar";
import type { OpenDialog } from "@/components/shell/dialogs";
import { Dialogs } from "@/components/shell/dialogs";
import { EDIT_COMMANDS } from "@/components/shell/edit-commands";
import { ExplorerPane } from "@/components/shell/explorer-pane";
import type { FileInputsHandle } from "@/components/shell/file-inputs";
import { FileInputs } from "@/components/shell/file-inputs";
import {
  menusFor,
  TRANSPOSE_ID,
  TUNING_ID,
  VALVES,
  VALVES_ID,
} from "@/components/shell/menus";
import { OpenFile } from "@/components/shell/open-file";
import type { Setlist } from "@/components/shell/setlist-view";
import { SetlistView } from "@/components/shell/setlist-view";
import { useExporting } from "@/components/shell/use-exporting";
import { useFileDrop } from "@/components/shell/use-file-drop";
import { useFolderFiles } from "@/components/shell/use-folder-files";
import {
  toggleFullScreen,
  useFullScreenKey,
} from "@/components/shell/use-full-screen-key";
import { useLayout } from "@/components/shell/use-layout";
import { useMidiNotes } from "@/components/shell/use-midi-notes";
import { useOpening } from "@/components/shell/use-opening";
import { useQuestions } from "@/components/shell/use-questions";
import { useRefreshing } from "@/components/shell/use-refreshing";
import { useSaving } from "@/components/shell/use-saving";
import { useSession } from "@/components/shell/use-session";
import { useWorkspace } from "@/components/shell/use-workspace";
import { ShortcutsDialog } from "@/components/shortcuts-dialog";
import { SONGS_KEY } from "@/components/songbook-dialog";
import { TabBar } from "@/components/tab-bar";
import type { TuneViewHandle } from "@/components/tune-view";
import {
  APP_DOWNLOAD_URL,
  APP_ISSUES_URL,
  APP_PRIVACY_URL,
} from "@/lib/app-info";
import { readStoredList, subscribeToNothing } from "@/lib/browser-storage";
import { downloadTune } from "@/lib/download";
import { withNewBars } from "@/lib/editor/rebar";
import { baseName } from "@/lib/file-names";
import { useTranslation } from "@/lib/i18n/use-translation";
import {
  canInstall,
  installApp,
  keepForOffline,
  subscribeInstall,
} from "@/lib/install-app";
import { tuningNotice } from "@/lib/moved-text";
import { openLink } from "@/lib/open-link";
import { abcOf, isDirty, pathParts, tabId } from "@/lib/open-tabs";
import {
  readPreferences,
  serverPreferences,
  subscribePreferences,
  updatePreferences,
} from "@/lib/preferences";
import { isRtttlFileName } from "@/lib/rtttl/format";
import { pickSingleFile, supportsFilePicker } from "@/lib/single-file";
import { transposed, TUNINGS } from "@/lib/transposition";
import { supportsFolders } from "@/lib/tune-folder";
import type { Tune } from "@/lib/tune-library";

type ScorePlayerProps = {
  /** The tunes that come with the page, in the order to list them. */
  tunes: Tune[];
};

/** Name of the CSS variable that carries the width of the file list. */
const WIDTH_VARIABLE = "--explorer-width";

/** The whole editor: menu bar, file list, tabs and the open file. */
export function ScorePlayer({ tunes }: ScorePlayerProps): ReactElement {
  const t = useTranslation();
  const canOpenFolders = useSyncExternalStore(
    subscribeToNothing,
    supportsFolders,
    // Until it is known, or the hint for other browsers flashed up in all.
    () => true,
  );
  const installable = useSyncExternalStore(
    subscribeInstall,
    canInstall,
    () => false,
  );
  const { viewTuning, valves, lineNumbers, wrapLines } = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  const inputsRef = useRef<FileInputsHandle>(null);
  /** The editor of the shown file, for the menus. */
  const viewRef = useRef<TuneViewHandle>(null);
  const shortcutsRef = useRef<HTMLDialogElement>(null);

  const workspace = useWorkspace();
  const { tabs, active, activeId, setActiveId, openFolders, hasFolders } =
    workspace;
  const { listed, message, setMessage, changeTab } = workspace;
  const questions = useQuestions();
  const refreshing = useRefreshing(workspace);
  const saving = useSaving(workspace, refreshing);
  const { save, saveActive } = saving;
  const files = useFolderFiles(workspace, questions, refreshing, saving);
  const opening = useOpening(workspace, questions);
  const { openSingle, chooseFolder, pin } = opening;
  const { closeTab, closeTabs, closeFolders } = opening;
  const { remembered, reopenFolders } = useSession(tunes, workspace, opening);
  const { printLabels, allSongs, ...exporting } = useExporting(
    tunes,
    workspace,
    questions,
    viewRef,
  );
  const { exportMusicXml, exportMidi, exportWav, share } = exporting;
  const { listening, toggleMidi } = useMidiNotes(viewRef, questions);
  const { fileOver, dragOver, dragLeave, drop } = useFileDrop(
    openSingle,
    setMessage,
  );
  const layout = useLayout(activeId);
  const { toolbarHidden, hideToolbar } = layout;
  useFullScreenKey();
  useEffect(keepForOffline, []);

  /** The window that is open over the program, null for none. */
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  /** What is played from the music stand, null while it is closed. */
  const [setlist, setSetlist] = useState<Setlist | null>(null);
  /** Whether the shown file has a note, rest or bar line selected. */
  const [noteSelected, setNoteSelected] = useState(false);
  /** The place beside the tabs where the shown file puts its playback. */
  const [transportSlot, setTransportSlot] = useState<HTMLElement | null>(null);
  const ringtone = active !== null && isRtttlFileName(active.fileName);
  // A ringtone has no instruments to write for: it is shown as it sounds.
  const shownTuning = ringtone ? TUNINGS[0] : viewTuning;

  /** Opening a file: with the way back to the file, where the browser can. */
  async function pickFile(): Promise<void> {
    if (supportsFilePicker()) {
      const picked = await pickSingleFile(t("library.picker.abcFiles"));
      if (picked) {
        await openSingle(picked);
      }
    } else {
      inputsRef.current?.open();
    }
  }

  /** Puts the tunes of the last songbook on the stand, or asks for some. */
  function playSongbook(): void {
    const songs = allSongs();
    const chosen = readStoredList(SONGS_KEY).flatMap(
      (id) => songs.find((other) => other.id === id) ?? [],
    );
    if (chosen.length > 0) {
      setSetlist({ songs: chosen, at: 0 });
    } else {
      setDialog({ name: "songbook", songs });
    }
  }

  /** Opens a window about the shown file, if there is one. */
  function openForFile(next: OpenDialog): void {
    setDialog(active ? next : null);
  }

  /** An earlier state was chosen - one step that can be undone. */
  function restore(text: string): void {
    if (active) {
      changeTab(active.id, {
        draft: text,
        revision: active.revision + 1,
        preview: false,
        history: {
          past: [...active.history.past, { abc: active.draft, cursor: null }],
          future: [],
        },
      });
    }
  }

  /** The user chose an entry of a menu. */
  function select(id: string): void {
    const view = viewRef.current;
    const actions: Record<string, () => void> = {
      new: files.createBeside,
      folder: () => void chooseFolder(),
      file: () => void pickFile(),
      close: () => (active ? closeTab(active.id) : undefined),
      save: saveActive,
      download: () =>
        active ? downloadTune(active.fileName, active.draft) : undefined,
      versions: () => openForFile({ name: "versions" }),
      closeFolders: () => closeFolders(() => true),
      undo: () => view?.undo(),
      redo: () => view?.redo(),
      fullScreen: toggleFullScreen,
      stage: () => view?.stage(),
      setlist: playSongbook,
      lineNumbers: () => updatePreferences({ lineNumbers: !lineNumbers }),
      wrapLines: () => updatePreferences({ wrapLines: !wrapLines }),
      layout: resetLayout,
      voice: () => view?.addVoice(),
      secondVoice: () => view?.addSecondVoice(),
      lyrics: () => view?.sing(),
      chord: () => view?.typeChord(),
      suggestChords: () => view?.suggestChords(),
      shortcuts: () => shortcutsRef.current?.showModal(),
      importMusicXml: () => inputsRef.current?.import("musicXml"),
      importMuseScore: () => inputsRef.current?.import("museScore"),
      importMidi: () => inputsRef.current?.import("midi"),
      importRtttl: () => inputsRef.current?.import("rtttl"),
      songbook: () => setDialog({ name: "songbook", songs: allSongs() }),
      exportPdf: () => openForFile({ name: "export" }),
      exportAbc: () =>
        active
          ? downloadTune(baseName(active.fileName), abcOf(active))
          : undefined,
      exportMusicXml,
      exportMidi,
      exportWav: () => void exportWav(),
      exportRtttl: () => openForFile({ name: "ringtone", format: "rtttl" }),
      exportArduino: () => openForFile({ name: "ringtone", format: "arduino" }),
      share: () => void share(),
      rebar: () => openForFile({ name: "rebar" }),
      midi: () => void toggleMidi(),
      tuner: () => setDialog({ name: "tuner" }),
      about: () => setDialog({ name: "about" }),
      downloadProgram: () => void openLink(APP_DOWNLOAD_URL),
      install: () => void installApp(),
      report: () => void openLink(APP_ISSUES_URL),
      privacy: () => void openLink(APP_PRIVACY_URL),
      settings: () => setDialog({ name: "settings" }),
      ...Object.fromEntries(
        TUNINGS.map((tuning) => [
          TUNING_ID + tuning,
          () => updatePreferences({ viewTuning: tuning }),
        ]),
      ),
      ...Object.fromEntries(
        VALVES.map((tuning) => [
          VALVES_ID + tuning,
          () => updatePreferences({ valves: tuning }),
        ]),
      ),
    };
    const command = EDIT_COMMANDS[id];
    if (id.startsWith(TRANSPOSE_ID)) {
      const semitones = Number(id.slice(TRANSPOSE_ID.length));
      // With several notes selected only those are meant.
      if (view && !view.transposeSelection(semitones)) {
        view.rewrite((abc) => transposed(abc, semitones));
      }
    } else if (command) {
      view?.run(command);
    } else {
      actions[id]?.();
    }
  }

  /** Back to the widths the program starts with, the file list shown. */
  function resetLayout(): void {
    layout.reset();
    viewRef.current?.resetLayout();
  }

  return (
    <div
      className="flex min-h-dvh flex-col lg:h-dvh"
      // The program brings its own menus: the one of the browser stays away.
      onContextMenu={(event) => event.preventDefault()}
      onDragOver={dragOver}
      onDragLeave={dragLeave}
      onDrop={drop}
      style={{ [WIDTH_VARIABLE]: `${layout.width}px` } as CSSProperties}
    >
      {fileOver ? (
        <div className="border-accent bg-paper/70 text-ink pointer-events-none fixed inset-2 z-50 flex items-center justify-center rounded-xl border-2 border-dashed text-lg">
          {t("shell.drop.hint")}
        </div>
      ) : null}
      <MenuBar
        menus={menusFor(
          {
            active,
            ringtone,
            noteSelected,
            hasFolders,
            canOpenFolders,
            lineNumbers,
            wrapLines,
            viewTuning,
            valves,
            listening,
            installable,
          },
          t,
        )}
        message={message ? t(message) : ""}
        onSelect={select}
      />
      <ShortcutsDialog ref={shortcutsRef} />
      {dialog ? (
        <Dialogs
          dialog={dialog}
          active={active}
          printLabels={printLabels}
          onClose={() => setDialog(null)}
          onStage={(songs) => {
            setDialog(null);
            setSetlist({ songs, at: 0 });
          }}
          onRebar={({ meter, pickup }) =>
            viewRef.current?.rewrite((abc) => withNewBars(abc, meter, pickup))
          }
          onRestore={restore}
        />
      ) : null}
      {questions.asked ? (
        <AskDialog
          key={questions.asked.id}
          question={questions.asked}
          onAnswer={questions.answer}
        />
      ) : null}
      <FileInputs
        ref={inputsRef}
        onOpen={(file) => void openSingle({ file, handle: null })}
        onImport={(file, read, failure) =>
          void opening.importFile(file, read, failure)
        }
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <ExplorerPane
          layout={layout}
          library={{
            examples: tunes,
            folders: openFolders,
            canOpenFolders: canOpenFolders,
            remembered: remembered.map((handle) => handle.name).join(", "),
            selectedId: active?.origin === listed ? active.libraryId : null,
            onSelect: (tune) => {
              opening.look(tune);
              layout.showFile();
            },
            onPin: (tune) => pin(tabId(listed, tune.id)),
            onPickFolder: () => void chooseFolder(),
            onReopenFolders: () => void reopenFolders(),
            onCreateFile: (place) => void files.createFile(place),
            onCreateFolder: (place) => void files.createSubFolder(place),
            onRefresh: () => void refreshing.refresh(),
            onCloseFolder: (rootId) =>
              closeFolders((root) => root.id === rootId),
            onRename: (tune) => void files.rename(tune),
            onDelete: (tune) => void files.remove(tune),
            onDuplicate: (tune) => void files.duplicate(tune),
            onDownload: (tune) => downloadTune(tune.fileName, tune.abc),
          }}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {tabs.length > 0 ? (
            <div className="border-line bg-desk flex shrink-0 flex-wrap border-b md:flex-nowrap">
              <TabBar
                tabs={tabs.map((tab) => ({
                  id: tab.id,
                  name: tab.fileName.slice(tab.fileName.lastIndexOf("/") + 1),
                  path: pathParts(tab, t).join("/"),
                  dirty: isDirty(tab),
                  preview: tab.preview,
                }))}
                activeId={activeId}
                onSelect={setActiveId}
                onPin={pin}
                onClose={closeTab}
                onCloseSeveral={closeTabs}
              />
              <div
                ref={setTransportSlot}
                // On a narrow screen the playback gets a row of its own,
                // below the tabs, so that neither is squeezed away.
                className="border-line flex w-full shrink-0 items-center overflow-x-auto border-t md:w-auto md:border-t-0"
              />
            </div>
          ) : null}
          {active ? (
            <FilePath
              parts={pathParts(active, t)}
              notice={
                active.notice ? t(active.notice) : tuningNotice(shownTuning, t)
              }
            />
          ) : null}
          <div className="min-h-0 flex-1 p-3 lg:overflow-y-auto">
            {setlist ? (
              <SetlistView
                setlist={setlist}
                viewTuning={viewTuning}
                onChange={setSetlist}
                onClose={() => setSetlist(null)}
                onSelection={setNoteSelected}
              />
            ) : active ? (
              <OpenFile
                ref={viewRef}
                file={active}
                tuning={shownTuning}
                onChange={(change) => changeTab(active.id, change)}
                onSave={() => void save(active)}
                onSelection={setNoteSelected}
                transportSlot={transportSlot}
                toolbarHidden={toolbarHidden}
                onToolbarHidden={hideToolbar}
              />
            ) : (
              <div className="text-ink-soft flex flex-col gap-2 py-8 text-center">
                <p>{t("shell.empty.title")}</p>
                {hasFolders ? (
                  <p className="text-sm">{t("shell.empty.withFolders")}</p>
                ) : null}
                {/* The Windows program has no examples to point to. */}
                {!hasFolders && tunes.length > 0 ? (
                  <p className="text-sm">
                    {t(
                      canOpenFolders
                        ? "shell.empty.withoutFolders"
                        : "shell.empty.filesOnly",
                    )}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
