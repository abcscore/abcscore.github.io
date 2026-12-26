/**
 * Hands tunes to the user: in other formats, as a book, as a link.
 *
 * @module
 */
"use client";

import type { RefObject } from "react";
import type { Questions } from "@/components/shell/use-questions";
import type { Workspace } from "@/components/shell/use-workspace";
import type { TuneViewHandle } from "@/components/tune-view";
import { APP_SITE_URL, IS_DESKTOP } from "@/lib/app-info";
import { download } from "@/lib/download";
import { baseName, endingOf } from "@/lib/file-names";
import { useTranslation } from "@/lib/i18n/use-translation";
import { readAbc } from "@/lib/musicxml/read-abc";
import { writeMusicXml } from "@/lib/musicxml/write-musicxml";
import { TUNING_LABELS } from "@/lib/notation-labels";
import { abcOf } from "@/lib/open-tabs";
import type { PrintLabels } from "@/lib/print-parts";
import { isRtttlFileName } from "@/lib/rtttl/format";
import { shareLink } from "@/lib/share-link";
import { songsOf } from "@/lib/songbook";
import type { Tune } from "@/lib/tune-library";
import { encodeWav } from "@/lib/wav";

/** What an export is saved as: its ending and what it holds. */
const MUSICXML_FILE = { ending: ".musicxml", type: "application/xml" };
const MIDI_FILE = { ending: ".mid", type: "audio/midi" };
const WAV_FILE = { ending: ".wav", type: "audio/wav" };

/** The ways out of the program. */
type Exporting = {
  /** The words the printed voices are named with. */
  printLabels: () => PrintLabels;
  /** The tunes a songbook can be made of. */
  allSongs: () => Tune[];
  exportMusicXml: () => void;
  exportMidi: () => void;
  exportWav: () => Promise<void>;
  share: () => Promise<void>;
};

/**
 * Lets the user take tunes out of the program.
 *
 * @param tunes - the examples
 * @param workspace - what is open
 * @param questions - the way to ask the user
 * @param viewRef - the editor of the shown file
 */
export function useExporting(
  tunes: readonly Tune[],
  { tabs, active, hasFolders, openFolders }: Workspace,
  { ask, tell }: Questions,
  viewRef: RefObject<TuneViewHandle | null>,
): Exporting {
  const t = useTranslation();

  /** The words the printed voices are named with. */
  function printLabels(): PrintLabels {
    return {
      score: t("shell.export.scoreName"),
      unnamed: (number) => t("editor.voices.unnamed", { number }),
      inTuning: (name, tuning) =>
        t("shell.export.inTuning", { name, tuning: t(TUNING_LABELS[tuning]) }),
    };
  }

  /** The tunes of the open folders or the examples, and of single files. */
  function allSongs(): Tune[] {
    const drafts = new Map(tabs.map((tab) => [tab.libraryId, tab]));
    const listedTunes = hasFolders
      ? openFolders.flatMap((folder) => folder.tunes)
      : tunes;
    const loose = tabs
      .filter((tab) => tab.origin === "file")
      .map((tab) => ({
        id: tab.id,
        fileName: tab.fileName,
        index: 0,
        title: "",
        composer: "",
        abc: tab.draft,
      }));
    return songsOf(
      [
        ...loose,
        // As they are now, also what is not saved yet.
        ...listedTunes.map((tune) => ({
          ...tune,
          abc: drafts.get(tune.id)?.draft ?? tune.abc,
        })),
      ].filter((tune) => !isRtttlFileName(tune.fileName)),
    );
  }

  /** Hands the shown tune to the user in another format. */
  function exportAs(
    { ending, type }: typeof WAV_FILE,
    content: BlobPart | null | undefined,
  ): void {
    if (active && content) {
      download(`${baseName(active.fileName)}${ending}`, content, type);
    }
  }

  function exportMusicXml(): void {
    if (active) {
      exportAs(MUSICXML_FILE, writeMusicXml(readAbc(abcOf(active))));
    }
  }

  function exportMidi(): void {
    exportAs(MIDI_FILE, viewRef.current?.midi());
  }

  async function exportWav(): Promise<void> {
    try {
      const sound = await viewRef.current?.record();
      if (sound) {
        const channels = Array.from(
          { length: sound.numberOfChannels },
          (_channel, index) => sound.getChannelData(index),
        );
        exportAs(WAV_FILE, encodeWav(channels, sound.sampleRate));
      }
    } catch {
      await tell(t("shell.menu.file.export"), t("editor.view.audioError"));
    }
  }

  /** Shows a link with the whole tune in it, to be copied. */
  async function share(): Promise<void> {
    if (active) {
      const page = IS_DESKTOP
        ? APP_SITE_URL
        : window.location.origin + window.location.pathname;
      const link = await shareLink(page, {
        name: `${baseName(active.fileName)}${endingOf(active.fileName)}`,
        text: active.draft,
      });
      const title = t("shell.share.title");
      const copied = await ask({
        title,
        text: t("shell.share.text"),
        input: { label: title, value: link },
        confirmLabel: t("editor.menu.copy"),
        canCancel: true,
      });
      if (copied !== null) {
        await navigator.clipboard.writeText(link);
      }
    }
  }

  return {
    printLabels,
    allSongs,
    exportMusicXml,
    exportMidi,
    exportWav,
    share,
  };
}
