/**
 * The window with the tuner: it hears a tone over the microphone and shows
 * which note it is and how far it is off.
 *
 * @module
 */
"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { readStorage, writeStorage } from "@/lib/browser-storage";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import { listenToPitch } from "@/lib/microphone";
import { TUNING_LABELS } from "@/lib/notation-labels";
import { noteOf, USUAL_PITCH } from "@/lib/pitch-detection";
import { readPreferences } from "@/lib/preferences";
import type { Tuning } from "@/lib/transposition";
import { soundShift, TUNINGS } from "@/lib/transposition";

/** What the pitch of the A is remembered under. */
const PITCH_KEY = "abcscore.concert-pitch";

/** The pitches of the A somebody tunes to, in hertz. */
const CONCERT_PITCHES = { least: 415, most: 466 };

/** The names of the twelve notes: a text, and a sharp behind it or not. */
const NAMES: readonly (readonly [MessageKey, string])[] = [
  ["editor.palette.note.c", ""],
  ["editor.palette.note.c", "♯"],
  ["editor.palette.note.d", ""],
  ["editor.palette.key.eFlat", ""],
  ["editor.palette.note.e", ""],
  ["editor.palette.note.f", ""],
  ["editor.palette.note.f", "♯"],
  ["editor.palette.note.g", ""],
  ["editor.palette.key.aFlat", ""],
  ["editor.palette.note.a", ""],
  ["editor.palette.key.bFlat", ""],
  ["editor.palette.note.b", ""],
];

/** How many tones in a row are looked at, so that a slip does not show. */
const STEADY = 5;

/** How long the last tone is shown, in rounds without a tone. */
const HOLD = 20;

/** Up to how many cents a tone counts as in tune. */
const IN_TUNE = 5;

/** The end of the scale to both sides, in cents. */
const HALF_SCALE = 50;

const SELECT = "border-line bg-paper rounded-md border px-2 py-1";

/** A window over the program; it listens as long as it is open. */
export function TunerDialog({
  onClose,
}: {
  onClose: () => void;
}): ReactElement {
  const t = useTranslation();
  const [frequency, setFrequency] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [tuning, setTuning] = useState<Tuning>(startTuning);
  const [concertPitch, setConcertPitch] = useState(readConcertPitch);
  const lastRef = useRef<number[]>([]);
  const heard =
    frequency === null
      ? null
      : noteOf(frequency, usableConcertPitch(concertPitch));
  // What the player reads for the tone that sounds.
  const written = heard ? heard.pitch - soundShift(tuning) : 0;
  const [nameKey, sign] = NAMES[modulo(written, NAMES.length)];
  const fits = heard !== null && Math.abs(heard.cents) <= IN_TUNE;

  useEffect(() => {
    let end: (() => void) | null = null;
    let closed = false;
    let silent = 0;
    function take(tone: number | null): void {
      silent = tone === null ? silent + 1 : 0;
      if (tone !== null) {
        lastRef.current = [...lastRef.current, tone].slice(-STEADY);
        setFrequency(middleOf(lastRef.current));
      } else if (silent > HOLD) {
        lastRef.current = [];
        setFrequency(null);
      }
    }
    listenToPitch(take).then(
      (stop) => {
        end = stop;
        if (closed) {
          stop();
        }
      },
      () => setFailed(true),
    );
    return () => {
      closed = true;
      end?.();
    };
  }, []);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", closeOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
  }, [onClose]);

  function changeConcertPitch(value: string): void {
    setConcertPitch(value);
    writeStorage(PITCH_KEY, value);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[12dvh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.menu.tools.tuner")}
        className="border-line bg-paper text-ink flex w-full max-w-sm flex-col gap-4 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">
          {t("shell.menu.tools.tuner")}
        </h2>
        {failed ? (
          <p>{t("shell.microphone.failed")}</p>
        ) : (
          <div
            data-in-tune={fits || undefined}
            className="flex flex-col items-center gap-3"
          >
            <span
              className={`flex h-20 items-center text-center ${
                heard
                  ? `text-6xl font-semibold ${fits ? "text-green-600" : ""}`
                  : "text-ink-soft"
              }`}
            >
              {heard ? t(nameKey) + sign : t("shell.tuner.waiting")}
            </span>
            <Scale cents={heard?.cents ?? null} fits={fits} />
            <span className="text-ink-soft h-5 tabular-nums">
              {heard && frequency !== null
                ? `${frequency.toFixed(1)} Hz, ${heard.cents > 0 ? "+" : ""}${heard.cents.toFixed(0)} ct`
                : ""}
            </span>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2">
            {t("shell.export.tuning")}
            <select
              value={tuning}
              onChange={(event) =>
                setTuning(
                  TUNINGS.find((other) => other === event.target.value) ??
                    TUNINGS[0],
                )
              }
              className={SELECT}
            >
              {TUNINGS.map((other) => (
                <option key={other} value={other}>
                  {t(TUNING_LABELS[other])}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            {t("editor.palette.note.a")} =
            <input
              type="number"
              min={CONCERT_PITCHES.least}
              max={CONCERT_PITCHES.most}
              value={concertPitch}
              onChange={(event) => changeConcertPitch(event.target.value)}
              className={`${SELECT} w-18 text-right tabular-nums`}
            />
            Hz
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="border-line hover:bg-desk rounded-md border px-3 py-1.5"
          >
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A line from too low to too high, with a mark where the tone is. */
function Scale({
  cents,
  fits,
}: {
  cents: number | null;
  fits: boolean;
}): ReactElement {
  return (
    <svg
      viewBox={`${-HALF_SCALE - 2} 0 ${2 * (HALF_SCALE + 2)} 16`}
      aria-hidden="true"
      className="w-full"
    >
      <path
        d={`M${-HALF_SCALE} 12h${2 * HALF_SCALE}M0 3v12M${-HALF_SCALE} 9v6M${HALF_SCALE} 9v6`}
        className="stroke-line"
        strokeWidth="0.8"
      />
      {cents === null ? null : (
        <circle
          cx={cents}
          cy="12"
          r="2.6"
          className={fits ? "fill-green-600" : "fill-accent"}
        />
      )}
    </svg>
  );
}

/** The tuning the notes are shown in, or that of the valves. */
function startTuning(): Tuning {
  const { viewTuning, valves } = readPreferences();
  return viewTuning === TUNINGS[0] && valves !== "off" ? valves : viewTuning;
}

function readConcertPitch(): string {
  return readStorage(PITCH_KEY) || String(USUAL_PITCH);
}

/** The typed pitch - the usual one while it makes no sense. */
function usableConcertPitch(typed: string): number {
  const pitch = Number(typed);
  return pitch >= CONCERT_PITCHES.least && pitch <= CONCERT_PITCHES.most
    ? pitch
    : USUAL_PITCH;
}

function middleOf(values: readonly number[]): number {
  const sorted = values.toSorted((one, other) => one - other);
  return sorted[Math.floor(sorted.length / 2)];
}

function modulo(value: number, by: number): number {
  return ((value % by) + by) % by;
}
