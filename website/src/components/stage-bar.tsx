/**
 * The buttons below a sheet on the music stand: the size of the notes, the
 * playback, the pages and the way back to the editor.
 *
 * @module
 */
"use client";

import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

type StageBarProps = {
  /** Takes the place where the buttons of the playback are shown. */
  onSlot: (slot: HTMLElement | null) => void;
  /** Larger (1) or smaller (-1) notes. */
  onZoom: (direction: 1 | -1) => void;
  /** The next (1) or the last (-1) page. */
  onTurn: (direction: 1 | -1) => void;
  onClose: () => void;
  /** Which tune of the songbook is shown, e.g. "2/12" - empty for none. */
  place: string;
};

/** One row of buttons, large enough to hit with a finger. */
export function StageBar({
  onSlot,
  onZoom,
  onTurn,
  onClose,
  place,
}: StageBarProps): ReactElement {
  const t = useTranslation();
  return (
    <div className="border-line bg-desk flex shrink-0 flex-wrap items-center justify-center gap-1 border-t px-2 py-1">
      <StageButton title={t("editor.stage.smaller")} onClick={() => onZoom(-1)}>
        −
      </StageButton>
      <StageButton title={t("editor.stage.bigger")} onClick={() => onZoom(1)}>
        +
      </StageButton>
      {/* On a phone in a row of its own, above the other buttons. */}
      <div
        ref={onSlot}
        className="order-first flex w-full items-center justify-center overflow-x-auto sm:order-none sm:w-auto"
      />
      <StageButton title={t("editor.stage.back")} onClick={() => onTurn(-1)}>
        ‹
      </StageButton>
      {place ? (
        <span className="text-ink-soft px-1 text-sm tabular-nums">{place}</span>
      ) : null}
      <StageButton title={t("editor.stage.on")} onClick={() => onTurn(1)}>
        ›
      </StageButton>
      <StageButton title={t("common.close")} onClick={onClose}>
        ×
      </StageButton>
    </div>
  );
}

function StageButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(event) => {
        // Or the space bar would press it again instead of playing.
        event.currentTarget.blur();
        onClick();
      }}
      className="border-line bg-paper hover:border-accent hover:text-accent flex size-10 shrink-0 items-center justify-center rounded-lg border text-2xl leading-none"
    >
      {children}
    </button>
  );
}
