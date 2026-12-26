/**
 * The window with the earlier states of a file: the user looks at them and
 * brings one of them back.
 *
 * @module
 */
"use client";

import * as abcjs from "abcjs";
import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { useLanguageCode, useTranslation } from "@/lib/i18n/use-translation";
import type { Version } from "@/lib/version-store";
import { versionsOf } from "@/lib/version-store";

type VersionsDialogProps = {
  /** What the file is remembered under. */
  file: string;
  /** Its text as it is now. */
  text: string;
  /** Whether the text is that of a ringtone, which is no sheet by itself. */
  ringtone: boolean;
  /** The user decided: the text to bring back, null for none. */
  onChoice: (text: string | null) => void;
};

/**
 * A window over the program with the days and times of the savings, and the
 * sheet of the chosen one.
 */
export function VersionsDialog({
  file,
  text,
  ringtone,
  onChoice,
}: VersionsDialogProps): ReactElement {
  const t = useTranslation();
  const language = useLanguageCode();
  const [versions, setVersions] = useState<readonly Version[]>([]);
  const [chosenAt, setChosenAt] = useState<number | null>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const others = versions.filter((version) => version.text !== text);
  const chosen =
    others.find(({ savedAt }) => savedAt === chosenAt) ?? others[0] ?? null;
  const shown = chosen?.text ?? "";
  const times = new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  useEffect(() => {
    let closed = false;
    void versionsOf(file).then((found) => {
      if (!closed) {
        setVersions(found);
      }
    });
    return () => {
      closed = true;
    };
  }, [file]);

  useEffect(() => {
    if (paperRef.current) {
      abcjs.renderAbc(paperRef.current, shown, { responsive: "resize" });
    }
  }, [shown]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:pt-[8dvh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onChoice(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.versions.name")}
        className="border-line bg-paper text-ink flex h-[84dvh] w-full max-w-4xl flex-col gap-3 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">{t("shell.versions.name")}</h2>
        {others.length === 0 ? (
          <p className="text-ink-soft flex-1">{t("shell.versions.none")}</p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row">
            <ul className="border-line max-h-40 shrink-0 overflow-y-auto rounded-md border p-1 sm:max-h-none sm:w-56">
              {others.map(({ savedAt }) => (
                <li key={savedAt}>
                  <button
                    type="button"
                    aria-pressed={savedAt === chosen?.savedAt}
                    onClick={() => setChosenAt(savedAt)}
                    className={`hover:bg-desk w-full rounded px-2 py-1 text-left tabular-nums ${
                      savedAt === chosen?.savedAt ? "bg-desk text-accent" : ""
                    }`}
                  >
                    {times.format(savedAt)}
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-line min-h-0 min-w-0 flex-1 overflow-auto rounded-md border p-2">
              {ringtone ? (
                <pre className="font-mono text-xs whitespace-pre-wrap">
                  {shown}
                </pre>
              ) : (
                <div ref={paperRef} className="score-sheet" />
              )}
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onChoice(null)}
            className="border-line hover:bg-desk rounded-md border px-3 py-1.5"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={chosen === null}
            onClick={() => onChoice(shown)}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white disabled:opacity-50"
          >
            {t("shell.versions.restore")}
          </button>
        </div>
      </div>
    </div>
  );
}
