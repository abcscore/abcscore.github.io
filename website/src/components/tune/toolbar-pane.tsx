/**
 * The bar of note signs above the sheet, which can be folded up.
 *
 * @module
 */
"use client";

import type { ComponentProps, ReactElement } from "react";
import { NoteToolbar } from "@/components/editor/note-toolbar";
import { useTranslation } from "@/lib/i18n/use-translation";

type ToolbarPaneProps = Omit<ComponentProps<typeof NoteToolbar>, "onHide"> & {
  hidden: boolean;
  /** The user folded the bar up (true) or open. */
  onHidden: (hidden: boolean) => void;
};

/** The bar of note signs - or a small button that brings it back. */
export function ToolbarPane({
  hidden,
  onHidden,
  ...toolbar
}: ToolbarPaneProps): ReactElement {
  const t = useTranslation();
  return hidden ? (
    // Folded up it takes no room: only a small button over the sheet.
    <div data-sheet-top className="sticky top-0 z-20 -mb-4 h-0">
      <button
        type="button"
        title={t("editor.view.showToolbar")}
        onClick={() => onHidden(false)}
        className="border-line bg-paper hover:border-accent hover:text-accent absolute left-2 flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium shadow-md top-2"
      >
        {t("editor.view.toolbarPill")}
        <span aria-hidden="true">»</span>
      </button>
    </div>
  ) : (
    <div data-sheet-top className="bg-desk sticky -top-3 z-20 -mt-3 pt-3">
      <NoteToolbar {...toolbar} onHide={() => onHidden(true)} />
    </div>
  );
}
