/**
 * Changes between the sheet and the text on a phone, where only one of them
 * fits.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

type PaneSwitchProps = {
  /** Whether the text is shown, not the sheet. */
  textShown: boolean;
  /** How many problems the text has. */
  problems: number;
  onTextShown: (shown: boolean) => void;
};

/** Two buttons side by side - a wide page shows both parts without them. */
export function PaneSwitch({
  textShown,
  problems,
  onTextShown,
}: PaneSwitchProps): ReactElement {
  const t = useTranslation();
  return (
    <div className="border-line bg-paper grid grid-cols-2 gap-1 rounded-lg border p-1 text-sm lg:hidden">
      {[false, true].map((text) => (
        <button
          key={String(text)}
          type="button"
          aria-pressed={text === textShown}
          onClick={() => onTextShown(text)}
          className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
            text === textShown ? "bg-accent text-white" : "hover:bg-desk"
          }`}
        >
          {t(text ? "editor.view.textPane" : "editor.view.sheetPane")}
          {text && problems > 0 ? (
            <span className="ml-1.5 tabular-nums">({problems})</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
