/**
 * The playback of the editor in one slim row: to the start, a measure
 * back, play and pause, a measure on, the clock, the tempo and the
 * arrows to undo and redo a change.
 *
 * @module
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { PauseIcon, PlayIcon, RedoIcon, UndoIcon } from "@/components/icons";
import { useTranslation } from "@/lib/i18n/use-translation";
import { TEMPO } from "@/lib/score-playback";
import { formatClock } from "@/lib/playback-time";
import type { PlayerStatus } from "@/components/transport-bar";

type TransportStripProps = {
  status: PlayerStatus;
  /** Position in the tune, from 0 to 1. */
  progress: number;
  /** Length of the tune in seconds at the current tempo. */
  duration: number;
  /** The tempo in beats per minute. */
  tempo: number;
  /** Tempo the tune asks for - what the reset goes back to. */
  naturalTempo: number;
  disabled: boolean;
  /** What went wrong with the sound, empty for nothing. */
  error: string;
  onPlay: () => void;
  onPause: () => void;
  /** Back to the beginning, the sound stops. */
  onRewind: () => void;
  /** A measure back (-1) or on (1). */
  onStep: (direction: number) => void;
  onTempo: (tempo: number) => void;
  /** Whether a change can be taken back, and made again. */
  canUndo: boolean;
  canRedo: boolean;
  /** The same as undo and redo in the menu. */
  onUndo: () => void;
  onRedo: () => void;
  /** What helps to practise, shown behind the tempo. */
  children?: ReactNode;
};

/** Where a pressed space bar is needed for typing or choosing. */
const TYPING_FIELDS =
  'input:not([type=range]), textarea, select, [role="dialog"] *';

/**
 * The buttons of the playback, the clock and the tempo.
 *
 * @remarks
 * The space bar is play and pause, wherever the focus is on the page.
 */
export function TransportStrip({
  status,
  progress,
  duration,
  tempo,
  naturalTempo,
  disabled,
  error,
  onPlay,
  onPause,
  onRewind,
  onStep,
  onTempo,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  children,
}: TransportStripProps): ReactElement {
  const t = useTranslation();
  const active = status === "playing" || status === "loading";
  const playButton = useRef<HTMLButtonElement>(null);
  /** The tempo as it is being typed - null while nobody types. */
  const [typed, setTyped] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      const typing =
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches(TYPING_FIELDS));
      const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
      if (event.code === "Space" && plain && !typing) {
        // Otherwise the page scrolls or the focused button is pressed.
        event.preventDefault();
        if (!event.repeat) {
          playButton.current?.click();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function typeTempo(text: string): void {
    const next = Math.round(Number(text));
    setTyped(text);
    if (next >= TEMPO.least && next <= TEMPO.most) {
      onTempo(next);
    }
  }

  return (
    <div
      role="group"
      aria-label={t("editor.transport.label")}
      className="flex flex-wrap items-center gap-0.5 px-2 text-sm whitespace-nowrap"
    >
      {error ? (
        <p
          role="alert"
          title={error}
          className="text-accent-strong max-w-64 truncate pr-2 text-xs"
        >
          {error}
        </p>
      ) : null}
      <StripButton
        title={t("editor.transport.rewind")}
        disabled={disabled || (status === "stopped" && progress === 0)}
        onClick={onRewind}
      >
        <StripIcon path="M5 5h2.5v14H5zM19 5.5v13a.5.5 0 0 1-.8.4L9 12l9.200-6.900a.5.5 0 0 1 .8.4Z" />
      </StripButton>
      <StripButton
        title={t("editor.transport.measureBack")}
        disabled={disabled}
        onClick={() => onStep(-1)}
      >
        <StripIcon path="M12 6v12l-8-6zM20 6v12l-8-6z" />
      </StripButton>
      <button
        ref={playButton}
        type="button"
        disabled={disabled}
        onClick={active ? onPause : onPlay}
        title={
          active
            ? t("editor.transport.pauseHint")
            : t("editor.transport.playHint")
        }
        aria-label={
          active ? t("editor.transport.pause") : t("editor.transport.play")
        }
        className="bg-accent hover:bg-accent-strong mx-0.5 flex size-7 items-center justify-center rounded-full text-white transition-colors disabled:opacity-40 [&_svg]:size-4"
      >
        {status === "loading" ? (
          <span
            role="status"
            aria-label={t("editor.transport.loading")}
            className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
        ) : null}
        {status === "playing" ? <PauseIcon /> : null}
        {active ? null : <PlayIcon />}
      </button>
      <StripButton
        title={t("editor.transport.measureOn")}
        disabled={disabled}
        onClick={() => onStep(1)}
      >
        <StripIcon path="M12 6v12l8-6zM4 6v12l8-6z" />
      </StripButton>
      <span className="border-line ml-1.5 border-l pl-2 tabular-nums">
        {formatClock(progress * duration)}
        <span className="text-ink-soft"> / {formatClock(duration)}</span>
      </span>
      <label
        title={t("editor.transport.tempoHint")}
        className="border-line ml-2 flex items-center gap-1 border-l pl-2"
      >
        <span aria-hidden="true">♩ =</span>
        <input
          type="number"
          min={TEMPO.least}
          max={TEMPO.most}
          value={typed ?? tempo}
          disabled={disabled}
          aria-label={t("editor.transport.tempo")}
          onChange={(event) => typeTempo(event.target.value)}
          onBlur={() => setTyped(null)}
          className="border-line focus:border-accent bg-paper w-14 rounded border px-1 py-0.5 text-right tabular-nums outline-none"
        />
      </label>
      <StripButton
        title={t("editor.transport.naturalTempo", { tempo: naturalTempo })}
        disabled={disabled || tempo === naturalTempo}
        onClick={() => onTempo(naturalTempo)}
      >
        ↺
      </StripButton>
      {children}
      <span className="border-line ml-1.5 flex border-l pl-1.5">
        <StripButton
          title={t("editor.transport.undo")}
          disabled={!canUndo}
          onClick={onUndo}
        >
          <UndoIcon />
        </StripButton>
        <StripButton
          title={t("editor.transport.redo")}
          disabled={!canRedo}
          onClick={onRedo}
        >
          <RedoIcon />
        </StripButton>
      </span>
    </div>
  );
}

function StripButton({
  title,
  disabled,
  onClick,
  children,
}: {
  title: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="hover:bg-paper flex size-7 items-center justify-center rounded transition-colors disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function StripIcon({ path }: { path: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
