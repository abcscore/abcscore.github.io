/**
 * The windows of the browser in which the user picks a file to open or import.
 *
 * @module
 */
"use client";

import type { ChangeEvent, ReactElement, Ref } from "react";
import { useImperativeHandle, useRef } from "react";
import { baseName } from "@/lib/file-names";
import type { MessageKey } from "@/lib/i18n/messages";
import { importMidi, MIDI_ENDINGS } from "@/lib/midi-import/import-midi";
import { importMuseScore, MUSESCORE_ENDINGS } from "@/lib/musescore/import";
import { importMusicXml, MUSICXML_ENDINGS } from "@/lib/musicxml/import";
import { RTTTL_ENDINGS } from "@/lib/rtttl/format";
import { importRtttl } from "@/lib/rtttl/import";
import { TUNE_ENDINGS } from "@/lib/single-file";

/** How a file of another format is taken over. */
type Import = {
  endings: readonly string[];
  /** Turns the file into ABC text, null if it is unreadable. */
  read: (file: File) => Promise<string | null>;
  /** Key of what to tell the user then. */
  failure: MessageKey;
};

const IMPORTS = {
  musicXml: {
    endings: MUSICXML_ENDINGS,
    read: readMusicXml,
    failure: "shell.import.failed.text",
  },
  museScore: {
    endings: MUSESCORE_ENDINGS,
    read: readMuseScoreFile,
    failure: "shell.import.failed.museScore",
  },
  midi: {
    endings: MIDI_ENDINGS,
    read: readMidiFile,
    failure: "shell.import.failed.midi",
  },
  rtttl: {
    endings: RTTTL_ENDINGS,
    read: readRingtone,
    failure: "shell.import.failed.rtttl",
  },
} satisfies Record<string, Import>;

/** The formats that can be imported. */
type Format = keyof typeof IMPORTS;

/** Shows the windows. */
export type FileInputsHandle = {
  /** Lets the user pick a file to open. */
  open: () => void;
  /** Lets the user pick a file of another format. */
  import: (format: Format) => void;
};

type FileInputsProps = {
  onOpen: (file: File) => void;
  onImport: (file: File, read: Import["read"], failure: MessageKey) => void;
  ref: Ref<FileInputsHandle>;
};

/** The invisible fields behind those windows. */
export function FileInputs({
  onOpen,
  onImport,
  ref,
}: FileInputsProps): ReactElement {
  const openRef = useRef<HTMLInputElement>(null);
  const importRefs = useRef<Partial<Record<Format, HTMLInputElement | null>>>(
    {},
  );
  useImperativeHandle(ref, () => ({
    open: () => openRef.current?.click(),
    import: (format) => importRefs.current[format]?.click(),
  }));

  return (
    <>
      <input
        ref={openRef}
        type="file"
        accept={TUNE_ENDINGS.join(",")}
        onChange={(event) => takeFile(event, onOpen)}
        className="hidden"
      />
      {(Object.keys(IMPORTS) as Format[]).map((format) => {
        const { endings, read, failure } = IMPORTS[format];
        return (
          <input
            key={format}
            ref={(input) => {
              importRefs.current[format] = input;
            }}
            type="file"
            accept={endings.join(",")}
            onChange={(event) =>
              takeFile(event, (file) => onImport(file, read, failure))
            }
            className="hidden"
          />
        );
      })}
    </>
  );
}

/** Hands over the picked file, if any. */
function takeFile(
  event: ChangeEvent<HTMLInputElement>,
  onFile: (file: File) => void,
): void {
  const [file] = event.target.files ?? [];
  // Lets the same file be picked again, e.g. after it was changed on disk.
  event.target.value = "";
  if (file) {
    onFile(file);
  }
}

/** Reads a MusicXML file as ABC text, null if it is none. */
async function readMusicXml(file: File): Promise<string | null> {
  return importMusicXml(new Uint8Array(await file.arrayBuffer()), file.name);
}

/** Reads a MuseScore file as ABC text, null if it cannot be read. */
async function readMuseScoreFile(file: File): Promise<string | null> {
  return importMuseScore(new Uint8Array(await file.arrayBuffer()));
}

/** Reads a MIDI file as ABC text, null if it has no notes. */
async function readMidiFile(file: File): Promise<string | null> {
  return importMidi(
    new Uint8Array(await file.arrayBuffer()),
    baseName(file.name),
  );
}

/** Reads a file with ringtones as ABC text, null if it is none. */
async function readRingtone(file: File): Promise<string | null> {
  return importRtttl(await file.text(), baseName(file.name));
}
