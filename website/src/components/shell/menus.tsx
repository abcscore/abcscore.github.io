/**
 * The menus of the program, as they stand for the shown file.
 *
 * @module
 */

import type { ReactNode } from "react";
import { NoteGlyph } from "@/components/editor/note-glyphs";
import {
  AddVoiceIcon,
  BarLineIcon,
  BugIcon,
  CheckIcon,
  DownloadIcon,
  ExportIcon,
  FileIcon,
  FolderIcon,
  FullScreenIcon,
  ImportIcon,
  InstallIcon,
  KeyboardIcon,
  MusicStandIcon,
  NewFileIcon,
  RedoIcon,
  SaveIcon,
  SettingsIcon,
  ShareIcon,
  TrashIcon,
  TunerIcon,
  UndoIcon,
  WindowsIcon,
  ShieldIcon,
} from "@/components/icons";
import type { Menu, MenuItem } from "@/components/menu-bar";
import { MENU_LINE } from "@/components/menu-bar";
import { APP_NAME, IS_DESKTOP } from "@/lib/app-info";
import type { Translate } from "@/lib/i18n/messages";
import { TUNING_LABELS } from "@/lib/notation-labels";
import type { Tab } from "@/lib/open-tabs";
import { isDirty, saveLabel } from "@/lib/open-tabs";
import type { Valves } from "@/lib/preferences";
import type { Tuning } from "@/lib/transposition";
import { TUNINGS } from "@/lib/transposition";

/** How the ids of the menu entries start that transpose the tune. */
export const TRANSPOSE_ID = "transpose:";

/** The most semitones a tune is transposed by at once: an octave. */
const MOST_SEMITONES = 12;

/** By how many semitones a tune can be transposed, up as well as down. */
const TRANSPOSE_STEPS = Array.from(
  { length: MOST_SEMITONES },
  (_step, index) => index + 1,
);

/** How the ids of the menu entries start that choose a tuning. */
export const TUNING_ID = "tuning:";

/** How the ids of the menu entries start that choose the valves shown. */
export const VALVES_ID = "valves:";

/** What can be chosen there. */
export const VALVES: readonly Valves[] = ["off", ...TUNINGS];

/** What the entries of the menus depend on. */
type MenuState = {
  /** The file that is shown, null for none. */
  active: Tab | null;
  /** Whether that is a ringtone. */
  ringtone: boolean;
  /** Whether it has a note, rest or bar line selected. */
  noteSelected: boolean;
  hasFolders: boolean;
  canOpenFolders: boolean;
  lineNumbers: boolean;
  wrapLines: boolean;
  viewTuning: Tuning;
  valves: Valves;
  /** Whether the program takes notes from a MIDI keyboard. */
  listening: boolean;
  /** Whether the browser can install the page as a program. */
  installable: boolean;
};

/**
 * Puts the menus together.
 *
 * @param state - what the entries depend on
 * @param t - gives the texts of the language spoken
 */
export function menusFor(state: MenuState, t: Translate): Menu[] {
  return [fileMenu, editMenu, viewMenu, addMenu, toolsMenu, helpMenu].map(
    (menu) => menu(state, t),
  );
}

function fileMenu(
  { active, hasFolders, canOpenFolders, ringtone }: MenuState,
  t: Translate,
): Menu {
  const none = active === null;
  return {
    label: t("shell.menu.file"),
    items: [
      {
        id: "new",
        label: t("shell.menu.file.new"),
        disabled: !hasFolders,
        icon: <NewFileIcon />,
      },
      {
        id: "folder",
        label: t("shell.menu.file.openFolder"),
        disabled: !canOpenFolders,
        icon: <FolderIcon />,
      },
      {
        id: "file",
        label: t("shell.menu.file.openFile"),
        icon: <FileIcon />,
      },
      { id: "close", label: t("shell.menu.file.close"), disabled: none },
      MENU_LINE,
      {
        id: "save",
        label: t(
          active ? saveLabel(active, hasFolders) : "shell.menu.file.save",
        ),
        shortcut: t("shell.shortcut.save"),
        disabled: none || !isDirty(active),
        icon: <SaveIcon />,
      },
      {
        id: "download",
        label: t("shell.menu.file.download"),
        disabled: none,
        icon: <DownloadIcon />,
      },
      {
        id: "versions",
        label: `${t("shell.versions.name")}...`,
        disabled: none,
      },
      MENU_LINE,
      {
        id: "import",
        label: t("shell.menu.file.import"),
        icon: <ImportIcon />,
        items: [
          { id: "importMusicXml", label: "MusicXML..." },
          { id: "importMuseScore", label: "MuseScore..." },
          { id: "importMidi", label: "MIDI..." },
          { id: "importRtttl", label: "RTTTL..." },
        ],
      },
      {
        id: "export",
        label: t("shell.menu.file.export"),
        icon: <ExportIcon />,
        disabled: none,
        // Dots: a window asks for more before the file is written.
        items: [
          { id: "exportPdf", label: "PDF..." },
          { id: "exportMusicXml", label: "MusicXML" },
          { id: "exportMidi", label: "MIDI" },
          { id: "exportWav", label: "WAV" },
          ringtone
            ? { id: "exportAbc", label: "ABC" }
            : { id: "exportRtttl", label: "RTTTL..." },
          { id: "exportArduino", label: "Arduino..." },
        ],
      },
      { id: "songbook", label: `${t("shell.songbook.name")}...` },
      {
        id: "share",
        label: t("shell.menu.file.share"),
        disabled: none,
        icon: <ShareIcon />,
      },
      MENU_LINE,
      {
        id: "closeFolders",
        label: t("shell.menu.file.closeFolders"),
        disabled: !hasFolders,
      },
    ],
  };
}

function editMenu(state: MenuState, t: Translate): Menu {
  const { active } = state;
  const none = active === null;
  const edit = noteItems(state);
  return {
    label: t("shell.menu.edit"),
    items: [
      {
        id: "undo",
        label: t("shell.menu.edit.undo"),
        shortcut: t("shell.shortcut.undo"),
        disabled: none || active.history.past.length === 0,
        icon: <UndoIcon />,
      },
      {
        id: "redo",
        label: t("shell.menu.edit.redo"),
        shortcut: t("shell.shortcut.redo"),
        disabled: none || active.history.future.length === 0,
        icon: <RedoIcon />,
      },
      MENU_LINE,
      {
        ...edit(
          "delete",
          t("shell.menu.edit.delete"),
          t("shell.shortcut.delete"),
        ),
        icon: <TrashIcon />,
      },
      MENU_LINE,
      {
        id: "transpose",
        label: t("shell.menu.edit.transpose"),
        disabled: none,
        twoColumns: true,
        items: TRANSPOSE_STEPS.flatMap((count) => [
          {
            id: `${TRANSPOSE_ID}${count}`,
            label:
              count === 1
                ? t("shell.menu.edit.transpose.upOne")
                : t("shell.menu.edit.transpose.up", { count }),
          },
          {
            id: `${TRANSPOSE_ID}${-count}`,
            label:
              count === 1
                ? t("shell.menu.edit.transpose.downOne")
                : t("shell.menu.edit.transpose.down", { count }),
          },
        ]),
      },
      MENU_LINE,
      {
        id: "settings",
        label: t("shell.menu.edit.settings"),
        icon: <SettingsIcon />,
      },
    ],
  };
}

function viewMenu(
  { active, lineNumbers, wrapLines, viewTuning, valves }: MenuState,
  t: Translate,
): Menu {
  const none = active === null;
  return {
    label: t("shell.menu.view"),
    items: [
      {
        id: "fullScreen",
        label: t("shell.menu.view.fullScreen"),
        icon: <FullScreenIcon />,
        shortcut: t("shell.shortcut.fullScreen"),
      },
      {
        id: "stage",
        label: t("shell.menu.view.stage"),
        icon: <MusicStandIcon />,
        disabled: none,
      },
      {
        id: "setlist",
        label: `${t("shell.menu.view.stage")}: ${t("shell.songbook.name")}`,
      },
      MENU_LINE,
      {
        id: "lineNumbers",
        label: t("settings.textEditor.lineNumbers"),
        icon: lineNumbers ? <CheckIcon /> : undefined,
      },
      {
        id: "wrapLines",
        label: t("settings.textEditor.wrapLines"),
        icon: wrapLines ? <CheckIcon /> : undefined,
      },
      MENU_LINE,
      ...TUNINGS.map((tuning) => ({
        id: TUNING_ID + tuning,
        label: t("shell.menu.view.tuning", {
          tuning: t(TUNING_LABELS[tuning]),
        }),
        icon: tuning === viewTuning ? <CheckIcon /> : undefined,
      })),
      {
        id: "valves",
        label: t("shell.menu.view.valves"),
        items: VALVES.map((tuning) => ({
          id: VALVES_ID + tuning,
          label: t(
            tuning === "off"
              ? "shell.menu.view.valves.off"
              : TUNING_LABELS[tuning],
          ),
          icon: tuning === valves ? <CheckIcon /> : undefined,
        })),
      },
      MENU_LINE,
      { id: "layout", label: t("shell.menu.view.resetLayout") },
    ],
  };
}

function addMenu(state: MenuState, t: Translate): Menu {
  const { active, ringtone, noteSelected } = state;
  const none = active === null;
  const edit = noteItems(state);
  return {
    label: t("shell.menu.add"),
    items: [
      edit("rest", t("shell.menu.add.rest"), "0", <NoteGlyph kind="rest" />),
      edit("bar", t("shell.menu.add.bar"), "|", <BarLineIcon />),
      edit("measure", t("shell.menu.add.measure"), "M"),
      {
        ...edit("lyrics", t("shell.menu.add.lyrics"), "L"),
        disabled: none || ringtone || !noteSelected,
      },
      {
        ...edit("chord", t("shell.menu.add.chord"), "K"),
        disabled: none || ringtone || !noteSelected,
      },
      MENU_LINE,
      {
        id: "voice",
        label: t("shell.menu.add.voice"),
        icon: <AddVoiceIcon />,
        // Another voice of a ringtone is another line of its text.
        disabled: none || ringtone,
      },
      {
        id: "secondVoice",
        label: t("shell.menu.add.secondVoice"),
        disabled: none || ringtone,
      },
      {
        id: "suggestChords",
        label: t("shell.menu.add.suggestChords"),
        disabled: none || ringtone,
      },
    ],
  };
}

function toolsMenu(state: MenuState, t: Translate): Menu {
  const { active, ringtone } = state;
  const none = active === null;
  const edit = noteItems(state);
  return {
    label: t("shell.menu.tools"),
    items: [
      edit("up", t("shell.menu.tools.up"), t("shell.shortcut.up")),
      edit("down", t("shell.menu.tools.down"), t("shell.shortcut.down")),
      edit(
        "octaveUp",
        t("shell.menu.tools.octaveUp"),
        t("shell.shortcut.octaveUp"),
      ),
      edit(
        "octaveDown",
        t("shell.menu.tools.octaveDown"),
        t("shell.shortcut.octaveDown"),
      ),
      MENU_LINE,
      edit("sharp", t("shell.menu.tools.sharp"), "#", "♯"),
      edit("flat", t("shell.menu.tools.flat"), "-", "♭"),
      edit("natural", t("shell.menu.tools.natural"), "N", "♮"),
      MENU_LINE,
      edit("dot", t("shell.menu.tools.dot"), ".", <NoteGlyph kind="dotted" />),
      edit("tie", t("shell.menu.tools.tie"), "T", <NoteGlyph kind="tie" />),
      edit("beam", t("shell.menu.tools.beam"), "J", <NoteGlyph kind="beam" />),
      MENU_LINE,
      {
        id: "rebar",
        label: t("shell.menu.tools.rebar"),
        // A ringtone has no bar lines of its own.
        disabled: none || ringtone,
      },
      {
        id: "midi",
        label: t("shell.menu.tools.midi"),
        icon: state.listening ? <CheckIcon /> : undefined,
      },
      {
        id: "tuner",
        label: `${t("shell.menu.tools.tuner")}...`,
        icon: <TunerIcon />,
      },
    ],
  };
}

function helpMenu({ installable }: MenuState, t: Translate): Menu {
  return {
    label: t("shell.menu.help"),
    items: [
      {
        id: "shortcuts",
        label: t("shell.menu.help.shortcuts"),
        icon: <KeyboardIcon />,
      },
      MENU_LINE,
      ...(installable
        ? [
            {
              id: "install",
              label: t("shell.menu.help.install"),
              icon: <InstallIcon />,
            },
          ]
        : []),
      // The Windows program is the download already.
      ...(IS_DESKTOP
        ? []
        : [
            {
              id: "downloadProgram",
              label: t("shell.menu.help.download"),
              icon: <WindowsIcon />,
            },
          ]),
      {
        id: "report",
        label: t("shell.menu.help.report"),
        icon: <BugIcon />,
      },
      {
        id: "privacy",
        label: t("shell.menu.help.privacy"),
        icon: <ShieldIcon />,
      },
      MENU_LINE,
      {
        id: "about",
        label: t("shell.menu.help.about", { name: APP_NAME }),
      },
    ],
  };
}

/** Makes the entries that change the selected note. */
function noteItems({
  active,
  noteSelected,
}: MenuState): (
  id: string,
  label: string,
  shortcut: string,
  icon?: ReactNode,
) => MenuItem {
  return (id, label, shortcut, icon) => ({
    id,
    label,
    shortcut,
    icon,
    // These act on the selected element: without one there is nothing to do.
    disabled: active === null || !noteSelected,
  });
}
