/**
 * The file list at the left with its edge, which can be dragged and folded up.
 *
 * @module
 */
"use client";

import type { ComponentProps, ReactElement } from "react";
import type { Layout } from "@/components/shell/use-layout";
import { TuneLibrary } from "@/components/tune-library";
import { useTranslation } from "@/lib/i18n/use-translation";

/** The file list and how wide it is. */
export function ExplorerPane({
  layout,
  library,
}: {
  layout: Layout;
  /** What the list shows and tells. */
  library: ComponentProps<typeof TuneLibrary>;
}): ReactElement {
  const t = useTranslation();
  const { explorerHidden, hideExplorer, resize, keepWidth, resetWidth } =
    layout;

  return (
    <>
      {explorerHidden ? (
        // Folded up only a slim strip is left, to fold it open again.
        <button
          type="button"
          title={t("shell.explorer.expand")}
          aria-label={t("shell.explorer.expand")}
          onClick={() => hideExplorer(false)}
          className="border-line text-ink-soft hover:bg-paper hover:text-accent flex shrink-0 items-start justify-center gap-1.5 border-b px-1 py-1 text-sm lg:w-5 lg:border-r lg:border-b-0"
        >
          »{/* A strip across a phone has room to say what it is. */}
          <span className="lg:hidden">{t("shell.explorer.expand")}</span>
        </button>
      ) : null}
      <aside
        className={`border-line flex shrink-0 flex-col border-b lg:w-(--explorer-width) lg:border-b-0 ${
          explorerHidden ? "hidden" : ""
        }`}
      >
        <TuneLibrary {...library} />
        <button
          type="button"
          title={t("shell.explorer.collapse")}
          aria-label={t("shell.explorer.collapse")}
          onClick={() => hideExplorer(true)}
          className="border-line text-ink-soft hover:bg-paper hover:text-accent shrink-0 border-t px-2 py-0.5 text-right text-sm"
        >
          «
        </button>
      </aside>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={t("shell.explorer.widthLabel")}
        title={t("shell.explorer.widthHint")}
        onPointerDown={(event) =>
          event.currentTarget.setPointerCapture(event.pointerId)
        }
        onPointerMove={resize}
        onPointerUp={keepWidth}
        onDoubleClick={resetWidth}
        className={`bg-line hover:bg-accent active:bg-accent hidden w-1 shrink-0 cursor-col-resize touch-none transition-colors ${
          explorerHidden ? "" : "lg:block"
        }`}
      />
    </>
  );
}
