/**
 * The controls of the game: what is in the hat, and the remedies against
 * whatever trouble the evening brings.
 *
 * @module
 */
import type { ReactElement } from "react";
import type { Evening, Trouble } from "@/lib/wbs/evening";
import { readyIn, REMEDY_COST, TROUBLES } from "@/lib/wbs/evening";
import type { Savings } from "@/lib/wbs/savings";
import type { Upgrade } from "@/lib/wbs/shop";
import { levelOf, priceOf, UPGRADES } from "@/lib/wbs/shop";

type GamePanelProps = {
  evening: Evening;
  savings: Savings;
  /** Whether the group plays - remedies only work then. */
  playing: boolean;
  /** The user uses the remedy for a kind of trouble. */
  onCounter: (trouble: Trouble) => void;
  /** The user starts another evening. */
  onNewEvening: () => void;
  /** The user buys the next step of an upgrade. */
  onBuy: (upgrade: Upgrade, price: number) => void;
};

/** How each kind of trouble is announced, and what helps against it. */
const TEXTS: Record<Trouble, { warning: string; remedy: string }> = {
  wind: {
    warning: "Der Wind frischt auf!",
    remedy: "Wäscheklammern",
  },
  snow: {
    warning: "Schneewolken ziehen auf!",
    remedy: "Pavillon",
  },
  cold: {
    warning: "Es wird eisig!",
    remedy: "Heizpilz",
  },
  wine: {
    warning: "Der Glühweinverkäufer kommt!",
    remedy: "Kaffee",
  },
};

const PERCENT = 100;

/**
 * What the stage should announce at a moment of an evening.
 *
 * @param evening - the evening
 * @returns the warning of the trouble that is about to strike, or ""
 */
export function noticeFor(evening: Evening): string {
  return evening.looming && !evening.over
    ? `Achtung: ${TEXTS[evening.looming.trouble].warning}`
    : "";
}

/** The game below the stage. */
export function GamePanel({
  evening,
  savings,
  playing,
  onCounter,
  onNewEvening,
  onBuy,
}: GamePanelProps): ReactElement {
  const coins = Math.floor(evening.coins);
  return (
    <section
      aria-label="Spiel"
      className="border-line bg-paper flex flex-col gap-4 rounded-xl border p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 className="font-serif text-lg">Ein Abend auf dem Markt</h2>
        <p className="text-sm tabular-nums">
          Stück {evening.round + 1} - Im Hut: <strong>{coins}</strong> Münzen -
          Publikum: {Math.round(evening.crowd * PERCENT)} %
        </p>
      </div>
      {evening.over ? (
        <div className="flex flex-wrap items-center gap-3">
          <p>
            {evening.crowd <= 0
              ? "Das Publikum ist gegangen - der Abend ist vorbei."
              : "Feierabend."}{" "}
            <strong>{coins} Münzen</strong> wandern ins Ersparte.
          </p>
          <button
            type="button"
            onClick={onNewEvening}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 text-sm text-white"
          >
            Neuer Abend
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TROUBLES.map((trouble) => {
            const wait = Math.ceil(readyIn(evening, trouble));
            return (
              <button
                key={trouble}
                type="button"
                disabled={
                  !playing || wait > 0 || evening.coins < REMEDY_COST[trouble]
                }
                onClick={() => onCounter(trouble)}
                className="wbs-remedy border-line hover:border-accent flex flex-col items-center rounded-lg border px-2 py-2 disabled:opacity-45 disabled:hover:border-line"
              >
                <span className="font-medium">{TEXTS[trouble].remedy}</span>
                <span className="text-ink-soft text-xs">
                  {wait > 0
                    ? `wieder in ${wait} s`
                    : `${REMEDY_COST[trouble]} Münzen`}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <p className="text-ink-soft text-sm">
        Wetter und Glühwein kommen von selbst. Erkenne, was los ist, und setze
        das passende Mittel ein: Wäscheklammern halten die Noten im Wind fest,
        der Pavillon hält Schnee ab, der Heizpilz taut auf, Kaffee macht
        nüchtern. Jeder Einsatz kostet Münzen aus dem Hut und braucht danach
        eine Pause - aber ohne ihn klingt es schief, das Publikum geht, und es
        kommt nichts mehr in den Hut. Den Glühweinverkäufer vertreibt auch ein
        Schneeball, und der kostet nichts. Mit jedem Stück wird es schwerer.
      </p>
      <details>
        <summary className="cursor-pointer text-sm tabular-nums">
          Laden - Erspartes: <strong>{savings.coins}</strong> Münzen, bester
          Abend: {savings.best} Münzen
        </summary>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {UPGRADES.map((upgrade) => {
            const price = priceOf(savings.levels, upgrade);
            return (
              <li
                key={upgrade.id}
                className="border-line flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{upgrade.label}</span>
                  <span className="text-ink-soft block text-xs">
                    {upgrade.effect} - Stufe {levelOf(savings.levels, upgrade)}{" "}
                    von {upgrade.steps}
                  </span>
                </span>
                {price === null ? (
                  <span className="text-ink-soft text-xs">fertig</span>
                ) : (
                  <button
                    type="button"
                    disabled={savings.coins < price}
                    onClick={() => onBuy(upgrade, price)}
                    className="border-line hover:border-accent hover:text-accent rounded-md border px-2 py-1 whitespace-nowrap tabular-nums disabled:opacity-40 disabled:hover:border-line disabled:hover:text-inherit"
                  >
                    {price} Münzen
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </details>
    </section>
  );
}
