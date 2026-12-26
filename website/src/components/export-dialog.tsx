/**
 * The window that exports a tune as PDF: the user chooses the full score,
 * all single voices or only some of them.
 *
 * @module
 */
"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { parseAbcHeader } from "@/lib/abc-header";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import { CLEF_LABELS, TUNING_LABELS } from "@/lib/notation-labels";
import { readPreferences } from "@/lib/preferences";
import type { PrintChoice } from "@/lib/print-parts";
import type { Clef, VoiceNotation } from "@/lib/transposition";
import { AS_WRITTEN, CLEFS, TUNINGS } from "@/lib/transposition";

type ExportDialogProps = {
  /** The ABC text of the tune to export. */
  abc: string;
  /** The user decided: what to export, null for nothing. */
  onChoice: (choice: PrintChoice | null) => void;
};

/** The ways to spread the export over files, in the order they are shown. */
const FILE_CHOICES: readonly { key: MessageKey; separate: boolean }[] = [
  { key: "shell.export.oneFile", separate: false },
  { key: "shell.export.separateFiles", separate: true },
];

/** How the lists that choose tuning and clef of a voice look. */
const SMALL_SELECT =
  "border-line bg-paper min-w-0 rounded border px-1 py-0.5 text-xs";

/** The value of the entry that keeps the clef of the tune. */
const KEPT_CLEF = "";

/** How the small buttons that tick all or no voices look. */
const SMALL_BUTTON =
  "border-line hover:bg-desk rounded border px-2 py-0.5 text-xs";

/**
 * A window over the program with the score and every voice to tick.
 *
 * @remarks
 * At first the score and all voices are ticked. Escape and a click beside
 * the window cancel. A tune with one voice only has its score to export.
 * Every voice can be written for a transposing instrument and in another
 * clef; at first all are written as the tune has them.
 */
export function ExportDialog({
  abc,
  onChoice,
}: ExportDialogProps): ReactElement {
  const t = useTranslation();
  const voices = useMemo(() => parseAbcHeader(abc).voices, [abc]);
  const several = voices.length > 1;
  const [score, setScore] = useState(true);
  const [separate, setSeparate] = useState(false);
  // As on the screen, until something else is chosen here.
  const [valves, setValves] = useState(() => readPreferences().valves);
  const [voiceIds, setVoiceIds] = useState<readonly string[]>(() =>
    several ? voices.map((voice) => voice.id) : [],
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

  const [notations, setNotations] = useState<
    Readonly<Record<string, VoiceNotation>>
  >({});

  function notate(id: string, change: Partial<VoiceNotation>): void {
    setNotations((all) => ({
      ...all,
      [id]: { ...(all[id] ?? AS_WRITTEN), ...change },
    }));
  }

  /** The lists that choose how one voice is written. */
  function notationOf(id: string, name: string): ReactElement {
    const notation = notations[id] ?? AS_WRITTEN;
    return (
      <>
        <select
          aria-label={`${name}: ${t("shell.export.tuning")}`}
          title={t("shell.export.tuning")}
          value={notation.tuning}
          onChange={(event) =>
            notate(id, {
              tuning: TUNINGS.find((tuning) => tuning === event.target.value),
            })
          }
          className={SMALL_SELECT}
        >
          {TUNINGS.map((tuning) => (
            <option key={tuning} value={tuning}>
              {t(TUNING_LABELS[tuning])}
            </option>
          ))}
        </select>
        <select
          aria-label={`${name}: ${t("shell.export.clef")}`}
          title={t("shell.export.clef")}
          value={notation.clef ?? KEPT_CLEF}
          onChange={(event) =>
            notate(id, {
              clef:
                CLEFS.find((clef: Clef) => clef === event.target.value) ?? null,
            })
          }
          className={SMALL_SELECT}
        >
          <option value={KEPT_CLEF}>{t("shell.export.clef.keep")}</option>
          {CLEFS.map((clef) => (
            <option key={clef} value={clef}>
              {t(CLEF_LABELS[clef])}
            </option>
          ))}
        </select>
      </>
    );
  }

  function toggle(id: string): void {
    setVoiceIds((ids) =>
      ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    );
  }

  function agree(event: FormEvent): void {
    event.preventDefault();
    onChoice({ score, voiceIds, separate, notations, valves });
  }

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
        aria-label={t("shell.export.title")}
        onSubmit={agree}
        className="border-line bg-paper text-ink flex max-h-[76dvh] w-full max-w-xl flex-col gap-3 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">{t("shell.export.title")}</h2>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={score}
            onChange={(event) => setScore(event.target.checked)}
            className="accent-accent"
          />
          {t("shell.export.score")}
        </label>
        {several ? null : (
          <div className="flex items-center gap-2">
            {notationOf(voices[0].id, t("shell.export.score"))}
          </div>
        )}
        {several ? (
          <fieldset className="border-line flex min-h-0 flex-col gap-2 border-t pt-3">
            <legend className="sr-only">{t("shell.export.parts")}</legend>
            <div className="flex items-center gap-2">
              <span className="flex-1 font-semibold">
                {t("shell.export.parts")}
              </span>
              <button
                type="button"
                onClick={() => setVoiceIds(voices.map((voice) => voice.id))}
                className={SMALL_BUTTON}
              >
                {t("shell.export.all")}
              </button>
              <button
                type="button"
                onClick={() => setVoiceIds([])}
                className={SMALL_BUTTON}
              >
                {t("shell.export.none")}
              </button>
            </div>
            <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-2 gap-y-1.5 overflow-y-auto">
              {voices.map((voice, index) => {
                const name =
                  voice.name ||
                  t("editor.voices.unnamed", { number: index + 1 });
                return (
                  <Fragment key={voice.id}>
                    <label className="flex min-w-0 items-center gap-2">
                      <input
                        type="checkbox"
                        checked={voiceIds.includes(voice.id)}
                        onChange={() => toggle(voice.id)}
                        className="accent-accent"
                      />
                      <span className="truncate">{name}</span>
                    </label>
                    {voice.percussion ? (
                      <span className="col-span-2" />
                    ) : (
                      notationOf(voice.id, name)
                    )}
                  </Fragment>
                );
              })}
            </div>
          </fieldset>
        ) : null}
        {several ? (
          <fieldset className="border-line flex flex-col gap-1.5 border-t pt-3">
            {FILE_CHOICES.map((choice) => (
              <label key={choice.key} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="export-files"
                  checked={separate === choice.separate}
                  onChange={() => setSeparate(choice.separate)}
                  className="accent-accent"
                />
                {t(choice.key)}
              </label>
            ))}
          </fieldset>
        ) : null}
        <label className="border-line flex items-center gap-2 border-t pt-3">
          <span className="flex-1">{t("shell.menu.view.valves")}</span>
          <select
            value={valves}
            onChange={(event) =>
              setValves(
                TUNINGS.find((tuning) => tuning === event.target.value) ??
                  "off",
              )
            }
            className={SMALL_SELECT}
          >
            <option value="off">{t("shell.menu.view.valves.off")}</option>
            {TUNINGS.map((tuning) => (
              <option key={tuning} value={tuning}>
                {t(TUNING_LABELS[tuning])}
              </option>
            ))}
          </select>
        </label>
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
            disabled={!score && voiceIds.length === 0}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white disabled:opacity-50"
          >
            {t("shell.export.confirm")}
          </button>
        </div>
      </form>
    </div>
  );
}
