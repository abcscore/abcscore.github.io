/**
 * What helps to practise a tune, behind one button of the playback:
 * repeating a passage, the metronome and counting in.
 *
 * @module
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { createPortal } from "react-dom";
import type { PracticeResult } from "@/lib/practice-log";
import type { PlayedNotes } from "@/lib/use-play-along";
import { useLanguageCode, useTranslation } from "@/lib/i18n/use-translation";

/** The passage to repeat, as it was chosen. */
export type PassageChoice = {
  /** Whether it is repeated at all. */
  on: boolean;
  /** The first and the last measure by their numbers on the sheet. */
  first: number;
  last: number;
  /** How much faster it gets every time, in beats per minute. */
  faster: number;
};

type PracticeMenuProps = {
  passage: PassageChoice;
  /** The numbers of the measures that can be chosen. */
  limits: { first: number; last: number };
  metronome: boolean;
  countIn: boolean;
  /** Whether the microphone hears what is played along. */
  listening: boolean;
  /** How many of the notes were right so far. */
  played: PlayedNotes;
  /** How the tries so far went, the newest first. */
  results: readonly PracticeResult[];
  /** The user wants them forgotten. */
  onForget: () => void;
  disabled: boolean;
  /** Takes the measures of the selected notes - null if none are. */
  onTakeSelection: (() => void) | null;
  onPassage: (change: Partial<PassageChoice>) => void;
  onMetronome: (on: boolean) => void;
  onCountIn: (on: boolean) => void;
  onListen: () => void;
};

/** The most a passage can get faster at once, in beats per minute. */
const MOST_FASTER = 50;

/** The space between the button and the window below it, in pixels. */
const GAP = 6;

/** How wide the window is, in pixels. */
const WIDTH = 288;

const NUMBER_FIELD =
  "border-line focus:border-accent bg-paper w-14 rounded border px-1 py-0.5 text-right tabular-nums outline-none disabled:opacity-50";

/** How many tries are listed. */
const LISTED_RESULTS = 6;

const PERCENT = 100;

const CHECK_ROW = "flex cursor-pointer items-center gap-2";

/**
 * A button that opens a small window with the settings for practising.
 *
 * @remarks
 * The window lies above everything else, as the row of the playback cuts
 * off what does not fit. A click elsewhere and Escape close it.
 */
export function PracticeMenu({
  passage,
  limits,
  metronome,
  countIn,
  listening,
  played,
  results,
  onForget,
  disabled,
  onTakeSelection,
  onPassage,
  onMetronome,
  onCountIn,
  onListen,
}: PracticeMenuProps): ReactElement {
  const t = useTranslation();
  /** Where the window hangs, null while it is closed. */
  const [place, setPlace] = useState<{ top: number; left: number } | null>(
    null,
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const open = place !== null;
  const active = passage.on || metronome || countIn || listening;

  useEffect(() => {
    function closeOutside(event: PointerEvent): void {
      const inside = [buttonRef, windowRef].some(
        (ref) =>
          event.target instanceof Node && ref.current?.contains(event.target),
      );
      if (!inside) {
        setPlace(null);
      }
    }
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.stopPropagation();
        setPlace(null);
        buttonRef.current?.focus();
      }
    }
    function close(): void {
      setPlace(null);
    }
    if (open) {
      window.addEventListener("pointerdown", closeOutside);
      window.addEventListener("resize", close);
      // Ahead of the editor, which keeps its keys to itself.
      window.addEventListener("keydown", closeOnEscape, { capture: true });
    }
    return () => {
      window.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
    };
  }, [open]);

  function toggle(): void {
    const button = buttonRef.current?.getBoundingClientRect();
    setPlace(
      open || !button
        ? null
        : {
            top: button.bottom + GAP,
            // Under the right edge of the button, but never off the page.
            left: Math.max(GAP, button.right - WIDTH),
          },
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        onClick={toggle}
        className={`hover:bg-paper ml-1.5 rounded border px-2 py-0.5 transition-colors disabled:pointer-events-none disabled:opacity-40 ${
          active
            ? "border-accent bg-accent/10 text-accent-strong"
            : "border-line"
        }`}
      >
        {t("editor.practice.title")}
        {listening && played.all > 0 ? (
          <span className="ml-1.5 tabular-nums">
            {played.right}/{played.all}
          </span>
        ) : null}
      </button>
      {place
        ? createPortal(
            <div
              ref={windowRef}
              role="dialog"
              aria-label={t("editor.practice.title")}
              style={{ ...place, width: WIDTH }}
              className="border-line bg-paper text-ink fixed z-40 flex max-h-[calc(100dvh-8rem)] max-w-[calc(100vw-1rem)] flex-col gap-2.5 overflow-y-auto rounded-xl border p-4 text-sm shadow-lg"
            >
              <CheckRow
                label={t("editor.practice.loop")}
                checked={passage.on}
                onChange={(on) => onPassage({ on })}
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 pl-6">
                <NumberRow
                  label={t("editor.practice.from")}
                  value={passage.first}
                  least={limits.first}
                  most={limits.last}
                  onChange={(first) =>
                    onPassage({
                      on: true,
                      first,
                      last: Math.max(first, passage.last),
                    })
                  }
                />
                <NumberRow
                  label={t("editor.practice.to")}
                  value={passage.last}
                  least={limits.first}
                  most={limits.last}
                  onChange={(last) =>
                    onPassage({
                      on: true,
                      first: Math.min(passage.first, last),
                      last,
                    })
                  }
                />
                <button
                  type="button"
                  disabled={onTakeSelection === null}
                  onClick={onTakeSelection ?? undefined}
                  className="border-line hover:bg-desk rounded border px-2 py-0.5 text-xs disabled:opacity-40"
                >
                  {t("editor.practice.fromSelection")}
                </button>
                <NumberRow
                  label={t("editor.practice.faster")}
                  value={passage.faster}
                  least={0}
                  most={MOST_FASTER}
                  onChange={(faster) => onPassage({ faster })}
                />
              </div>
              <hr className="border-line" />
              <CheckRow
                label={t("editor.practice.metronome")}
                checked={metronome}
                onChange={onMetronome}
              />
              <CheckRow
                label={t("editor.practice.countIn")}
                checked={countIn}
                onChange={onCountIn}
              />
              <hr className="border-line" />
              <CheckRow
                label={t("editor.practice.listen")}
                checked={listening}
                onChange={onListen}
              />
              <p className="text-ink-soft pl-6 text-xs">
                {t("editor.practice.listenHint")}
              </p>
              {results.length > 0 ? (
                <Results results={results} onForget={onForget} />
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** The last tries, each with a bar that shows how much was right. */
function Results({
  results,
  onForget,
}: {
  results: readonly PracticeResult[];
  onForget: () => void;
}): ReactElement {
  const t = useTranslation();
  const language = useLanguageCode();
  const times = new Intl.DateTimeFormat(language, {
    day: "numeric",
    month: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const shares = new Intl.NumberFormat(language, { style: "percent" });
  return (
    <section className="flex flex-col gap-1.5 text-xs">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-semibold">{t("editor.practice.history")}</h3>
        <button
          type="button"
          onClick={onForget}
          className="text-ink-soft hover:text-accent underline"
        >
          {t("editor.practice.forget")}
        </button>
      </div>
      <ul className="flex flex-col gap-1.5" data-practice-results>
        {results
          .slice(0, LISTED_RESULTS)
          .map(({ at, right, all, tempo, measures }) => (
            <li key={at} className="flex flex-col gap-0.5 tabular-nums">
              <span className="flex justify-between gap-2">
                <span className="text-ink-soft">
                  {times.format(at)} · ♩ = {tempo}
                  {measures
                    ? ` · ${t("editor.practice.measures", measures)}`
                    : ""}
                </span>
                <span className="whitespace-nowrap">
                  {shares.format(right / all)} ({right}/{all})
                </span>
              </span>
              <span className="bg-desk h-1 overflow-hidden rounded-full">
                <span
                  className="bg-accent block h-full"
                  style={{ width: `${(right / all) * PERCENT}%` }}
                />
              </span>
            </li>
          ))}
      </ul>
    </section>
  );
}

function CheckRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}): ReactElement {
  return (
    <label className={CHECK_ROW}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-accent size-4 shrink-0"
      />
      {label}
    </label>
  );
}

/** A number to type - it counts as soon as it lies within the limits. */
function NumberRow({
  label,
  value,
  least,
  most,
  onChange,
}: {
  label: string;
  value: number;
  least: number;
  most: number;
  onChange: (value: number) => void;
}): ReactElement {
  /** The number as it is being typed - null while nobody types. */
  const [typed, setTyped] = useState<string | null>(null);

  function type(text: string): void {
    const next = Number(text);
    setTyped(text);
    if (
      text !== "" &&
      Number.isInteger(next) &&
      next >= least &&
      next <= most
    ) {
      onChange(next);
    }
  }

  return (
    <label className="flex items-center gap-1.5">
      {label}
      <input
        type="number"
        min={least}
        max={most}
        value={typed ?? value}
        onChange={(event) => type(event.target.value)}
        onBlur={() => setTyped(null)}
        className={NUMBER_FIELD}
      />
    </label>
  );
}
