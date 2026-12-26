/**
 * The keys of the note editor, as a window to look them up.
 *
 * @module
 */
"use client";

import type { ReactElement, Ref } from "react";

import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";

type ShortcutsDialogProps = {
  /** The window itself - `showModal()` on it opens it. */
  ref: Ref<HTMLDialogElement>;
};

/** The keys and what they do as keys of texts, in the order they are needed. */
export const SHORTCUTS: [MessageKey, MessageKey][] = [
  ["settings.keys.noteKeys", "settings.keys.noteEffect"],
  ["settings.keys.pitchKeys", "settings.keys.pitchEffect"],
  ["settings.keys.selectionKeys", "settings.keys.selectionEffect"],
  ["settings.keys.severalKeys", "settings.keys.severalEffect"],
  ["settings.keys.lengthKeys", "settings.keys.lengthEffect"],
  ["settings.keys.dotKeys", "settings.keys.dotEffect"],
  ["settings.keys.accidentalKeys", "settings.keys.accidentalEffect"],
  ["settings.keys.restKeys", "settings.keys.restEffect"],
  ["settings.keys.tieKeys", "settings.keys.tieEffect"],
  ["settings.keys.barKeys", "settings.keys.barEffect"],
  ["settings.keys.lyricsKeys", "settings.keys.lyricsEffect"],
  ["settings.keys.chordKeys", "settings.keys.chordEffect"],
  ["settings.keys.deleteKeys", "settings.keys.deleteEffect"],
  ["settings.keys.renameKeys", "settings.keys.renameEffect"],
  ["settings.keys.clipboardKeys", "settings.keys.clipboardEffect"],
  ["settings.keys.undoKeys", "settings.keys.undoEffect"],
  ["settings.keys.saveKeys", "settings.keys.saveEffect"],
];

/** A window that lists the keys of the editor. */
export function ShortcutsDialog({ ref }: ShortcutsDialogProps): ReactElement {
  const t = useTranslation();
  return (
    <dialog
      ref={ref}
      aria-label={t("settings.keys.dialogTitle")}
      className="border-line bg-paper text-ink m-auto max-w-lg rounded-xl border p-5 shadow-lg backdrop:bg-black/40"
    >
      <h2 className="mb-3 text-base font-semibold">
        {t("settings.keys.dialogTitle")}
      </h2>
      <table className="text-sm">
        <tbody>
          {SHORTCUTS.map(([keys, effect]) => (
            <tr key={keys}>
              <th className="py-1 pr-6 text-left font-mono font-normal whitespace-nowrap">
                {t(keys)}
              </th>
              <td className="text-ink-soft py-1">{t(effect)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form method="dialog" className="mt-4 text-right">
        <button
          type="submit"
          className="border-line hover:bg-desk rounded-md border px-3 py-1.5 text-sm"
        >
          {t("common.close")}
        </button>
      </form>
    </dialog>
  );
}
