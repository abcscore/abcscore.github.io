/**
 * The window that exports the voices of a tune as ringtones: in RTTTL, or
 * as a program for an Arduino.
 *
 * @module
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { parseAbcHeader } from "@/lib/abc-header";
import { useTranslation } from "@/lib/i18n/use-translation";
import { exportArduino } from "@/lib/rtttl/arduino";
import { exportRtttl, exportRtttlVoices } from "@/lib/rtttl/export";

/** What a voice is exported as. */
export type RingtoneFormat = "rtttl" | "arduino";

/** A ringtone to write into a file. */
export type RtttlChoice = {
  /** The whole text of the file. */
  text: string;
  /** The name of the voice, empty if all voices are in it. */
  voiceName: string;
};

type RtttlDialogProps = {
  format: RingtoneFormat;
  /** The ABC text of the tune to export, as it sounds. */
  abc: string;
  /** The name of the ringtone if the tune has no title. */
  fallbackName: string;
  /** The user decided: what to export, null for nothing. */
  onChoice: (choice: RtttlChoice | null) => void;
};

/** What is chosen for all voices together - no id has a blank. */
const ALL_VOICES = "all voices";

/** How many lines of the ringtone are seen at once. */
const PREVIEW_ROWS = 6;

/**
 * A window over the program with the voices to choose from and the ringtone
 * of the chosen one, which can also be copied from there. All voices
 * together become a file with a ringtone on every line - an Arduino plays
 * only one.
 *
 * @remarks
 * Drum parts are left out: their notes are no pitches. Escape and a click
 * beside the window cancel.
 */
export function RtttlDialog({
  format,
  abc,
  fallbackName,
  onChoice,
}: RtttlDialogProps): ReactElement {
  const t = useTranslation();
  const voices = useMemo(
    () =>
      parseAbcHeader(abc)
        .voices.map((voice, index) => ({
          ...voice,
          name: voice.name || t("editor.voices.unnamed", { number: index + 1 }),
        }))
        .filter((voice) => !voice.percussion),
    [abc, t],
  );
  const several = voices.length > 1;
  const [voiceId, setVoiceId] = useState(voices[0]?.id ?? "");
  const arduino = format === "arduino";
  const text = useMemo(() => {
    let written: string | null;
    if (arduino) {
      written = exportArduino(abc, voiceId, fallbackName);
    } else if (voiceId === ALL_VOICES) {
      written = exportRtttlVoices(abc, voices, fallbackName);
    } else {
      written = exportRtttl(abc, voiceId, fallbackName);
    }
    return written ?? "";
  }, [arduino, abc, voiceId, voices, fallbackName]);
  const title = t(
    arduino ? "shell.exportArduino.title" : "shell.exportRtttl.title",
  );

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onChoice(null);
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", closeOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
  }, [onChoice]);

  function agree(event: FormEvent): void {
    event.preventDefault();
    const voice = voices.find((other) => other.id === voiceId);
    onChoice({ text, voiceName: several ? (voice?.name ?? "") : "" });
  }

  const choices = [
    ...(arduino
      ? []
      : [{ id: ALL_VOICES, name: t("shell.exportRtttl.allVoices") }]),
    ...voices,
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12dvh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onChoice(null);
        }
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={agree}
        className="border-line bg-paper text-ink flex max-h-[76dvh] w-full max-w-xl flex-col gap-3 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">{title}</h2>
        {several ? (
          <fieldset className="flex min-h-0 flex-col gap-1.5 overflow-y-auto">
            <legend className="sr-only">{t("editor.voices.label")}</legend>
            {choices.map((voice) => (
              <label key={voice.id} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="rtttl-voice"
                  checked={voice.id === voiceId}
                  onChange={() => setVoiceId(voice.id)}
                  className="accent-accent"
                />
                <span className="truncate">{voice.name}</span>
              </label>
            ))}
          </fieldset>
        ) : null}
        <textarea
          readOnly
          dir="ltr"
          aria-label={title}
          rows={PREVIEW_ROWS}
          value={text}
          onFocus={(event) => event.target.select()}
          className="border-line bg-desk shrink-0 resize-none rounded border p-2 font-mono text-xs whitespace-pre-wrap break-all"
        />
        <div className="mt-1 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onChoice(null)}
            className="border-line hover:bg-desk rounded-md border px-3 py-1.5"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            autoFocus
            disabled={text === ""}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white disabled:opacity-50"
          >
            {t("shell.export.confirm")}
          </button>
        </div>
      </form>
    </div>
  );
}
