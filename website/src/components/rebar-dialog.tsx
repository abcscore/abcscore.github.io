/**
 * The window that sets the bar lines of a tune anew.
 *
 * @module
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { meterLength, readField } from "@/lib/editor/abc-fields";
import { pickupOf } from "@/lib/editor/rebar";
import { useTranslation } from "@/lib/i18n/use-translation";
import type { Fraction } from "@/lib/musicxml/score";
import { fraction } from "@/lib/musicxml/score";

/** How the measures of a tune are to be counted. */
export type RebarChoice = { meter: string; pickup: Fraction };

type RebarDialogProps = {
  /** The ABC text of the tune. */
  abc: string;
  /** The user decided: how to count, null for leaving it as it is. */
  onChoice: (choice: RebarChoice | null) => void;
};

/** The meters to choose from, besides the one the tune has. */
const METERS = ["2/4", "3/4", "4/4", "2/2", "3/8", "6/8", "9/8", "12/8"];

/** A pickup is counted in eighths. */
const EIGHTHS = 8;

const FIELD = "border-line bg-paper rounded-md border px-2 py-1";

/**
 * A window over the program with the meter and the pickup to choose.
 *
 * @remarks
 * Escape and a click beside the window cancel.
 */
export function RebarDialog({ abc, onChoice }: RebarDialogProps): ReactElement {
  const t = useTranslation();
  const current = readField(abc, "M") || "4/4";
  const [meter, setMeter] = useState(current);
  const given = useMemo(() => pickupOf(abc), [abc]);
  /** The pickup in eighths, at most what the meter leaves room for. */
  const [pickup, setPickup] = useState((given.num / given.den) * EIGHTHS);
  const { numerator, denominator } = meterLength(`M:${meter}\nK:C`);
  const most = Math.ceil((numerator / denominator) * EIGHTHS) - 1;
  const pickups = [
    ...new Set([
      ...Array.from({ length: most + 1 }, (_eighths, count) => count),
      ...(pickup <= most ? [pickup] : []),
    ]),
  ].sort((one, other) => one - other);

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

  function agree(event: FormEvent): void {
    event.preventDefault();
    onChoice({ meter, pickup: inWholes(Math.min(pickup, most)) });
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
        aria-label={t("shell.rebar.title")}
        onSubmit={agree}
        className="border-line bg-paper text-ink flex w-full max-w-sm flex-col gap-3 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">{t("shell.rebar.title")}</h2>
        <label className="flex items-center justify-between gap-3">
          {t("shell.rebar.meter")}
          <select
            autoFocus
            value={meter}
            onChange={(event) => setMeter(event.target.value)}
            className={FIELD}
          >
            {[...new Set([current, ...METERS])].map((choice) => (
              <option key={choice}>{choice}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-3">
          {t("shell.rebar.pickup")}
          <select
            value={Math.min(pickup, most)}
            onChange={(event) => setPickup(Number(event.target.value))}
            className={FIELD}
          >
            {pickups.map((eighths) => (
              <option key={eighths} value={eighths}>
                {eighths === 0 ? "-" : nameOf(inWholes(eighths))}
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
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white"
          >
            {t("common.ok")}
          </button>
        </div>
      </form>
    </div>
  );
}

/** A number of eighths as a part of a whole note. */
function inWholes(eighths: number): Fraction {
  // Halves of an eighth are kept, should the tune start with one.
  return fraction(eighths * 2, EIGHTHS * 2);
}

function nameOf({ num, den }: Fraction): string {
  return `${num}/${den}`;
}
