/**
 * The windows that lie over the program, one at a time.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import { AboutDialog } from "@/components/about-dialog";
import { ExportDialog } from "@/components/export-dialog";
import type { RebarChoice } from "@/components/rebar-dialog";
import { RebarDialog } from "@/components/rebar-dialog";
import type { RingtoneFormat, RtttlChoice } from "@/components/rtttl-dialog";
import { RtttlDialog } from "@/components/rtttl-dialog";
import { SettingsDialog } from "@/components/settings-dialog";
import { SongbookDialog } from "@/components/songbook-dialog";
import { TunerDialog } from "@/components/tuner-dialog";
import { VersionsDialog } from "@/components/versions-dialog";
import { download } from "@/lib/download";
import { baseName } from "@/lib/file-names";
import type { Tab } from "@/lib/open-tabs";
import { abcOf } from "@/lib/open-tabs";
import { savePdfs } from "@/lib/pdf-sheet";
import type { PrintLabels } from "@/lib/print-parts";
import { printFiles, voiceFileName } from "@/lib/print-parts";
import { ARDUINO_EXTENSION } from "@/lib/rtttl/arduino";
import { isRtttlFileName, RTTTL_EXTENSION } from "@/lib/rtttl/format";
import type { SongbookChoice } from "@/lib/songbook";
import { songbookFile } from "@/lib/songbook";
import type { Tune } from "@/lib/tune-library";

/** Which window is open, with what it needs. */
export type OpenDialog =
  | { name: "settings" | "about" | "tuner" }
  // These are about the shown file.
  | { name: "export" | "versions" | "rebar" }
  | { name: "ringtone"; format: RingtoneFormat }
  | { name: "songbook"; songs: readonly Tune[] };

type DialogsProps = {
  dialog: OpenDialog;
  /** The file that is shown, null for none. */
  active: Tab | null;
  /** Gives the words the printed voices are named with. */
  printLabels: () => PrintLabels;
  onClose: () => void;
  /** The user chose tunes to play from the music stand. */
  onStage: (songs: readonly Tune[]) => void;
  /** The user chose how to count the measures. */
  onRebar: (choice: RebarChoice) => void;
  /** The user chose an earlier state of the shown file. */
  onRestore: (text: string) => void;
};

/** The window that is open - nothing if it needs a file and none is shown. */
export function Dialogs({
  dialog,
  active,
  printLabels,
  onClose,
  onStage,
  onRebar,
  onRestore,
}: DialogsProps): ReactElement | null {
  function saveSongbook(choice: SongbookChoice | null): void {
    onClose();
    if (choice) {
      void savePdfs([songbookFile(choice, printLabels())]);
    }
  }

  let shown: ReactElement | null = null;
  switch (dialog.name) {
    case "settings":
      shown = <SettingsDialog onClose={onClose} />;
      break;
    case "about":
      shown = <AboutDialog onClose={onClose} />;
      break;
    case "tuner":
      shown = <TunerDialog onClose={onClose} />;
      break;
    case "songbook":
      shown = (
        <SongbookDialog
          songs={dialog.songs}
          onChoice={saveSongbook}
          onStage={onStage}
        />
      );
      break;
    case "export":
      shown = active && (
        <ExportDialog
          abc={abcOf(active)}
          onChoice={(choice) => {
            onClose();
            if (choice) {
              void savePdfs(
                printFiles(
                  abcOf(active),
                  choice,
                  baseName(active.fileName),
                  printLabels(),
                ),
              );
            }
          }}
        />
      );
      break;
    case "versions":
      shown = active && (
        <VersionsDialog
          file={active.storageKey}
          text={active.draft}
          ringtone={isRtttlFileName(active.fileName)}
          onChoice={(text) => {
            onClose();
            if (text !== null) {
              onRestore(text);
            }
          }}
        />
      );
      break;
    case "rebar":
      shown = active && (
        <RebarDialog
          abc={active.draft}
          onChoice={(choice) => {
            onClose();
            if (choice) {
              onRebar(choice);
            }
          }}
        />
      );
      break;
    case "ringtone":
      shown = active && (
        <RtttlDialog
          format={dialog.format}
          abc={abcOf(active)}
          fallbackName={baseName(active.fileName)}
          onChoice={(choice) => {
            onClose();
            if (choice) {
              saveRingtone(active, dialog.format, choice);
            }
          }}
        />
      );
  }
  return shown;
}

/** Hands a ringtone made of a voice to the user as a file. */
function saveRingtone(
  { fileName }: Tab,
  format: RingtoneFormat,
  { voiceName, text }: RtttlChoice,
): void {
  const ending = format === "arduino" ? ARDUINO_EXTENSION : RTTTL_EXTENSION;
  const name = voiceFileName(baseName(fileName), voiceName);
  download(`${name}${ending}`, `${text.trimEnd()}\n`);
}
