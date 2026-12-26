/**
 * The stage of the simulator: the group on a snowy Christmas market.
 *
 * @module
 */
import type {
  CSSProperties,
  PointerEvent,
  ReactElement,
  RefObject,
} from "react";
import { MarketBackdrop } from "@/components/wbs/market-backdrop";
import { PlayerFigure } from "@/components/wbs/player-figure";
import { INSTRUMENTS } from "@/lib/instruments";
import type { InstrumentChoice } from "@/lib/instruments";
import type { Player } from "@/lib/wbs/ensemble";
import { DRUMS_LABEL, DRUMS_PROGRAM, NO_INSTRUMENT } from "@/lib/wbs/ensemble";
import type { Conditions } from "@/lib/wbs/performance";
import { MAX_ALCOHOL, OVERBLOW_FROM } from "@/lib/wbs/performance";

type StageProps = {
  players: Player[];
  conditions: Conditions;
  /** The stage itself, for the gusts that move everything on it. */
  rootRef: RefObject<HTMLDivElement | null>;
  /** Hands over the element of each player, for the frame updates. */
  registerPlayer: (index: number, element: HTMLElement | null) => void;
  /** The user gives the player of a voice another instrument, by program. */
  onInstrument: (index: number, program: number) => void;
  /** The user throws a snowball at the figure of a player. */
  onThrow: (index: number, event: PointerEvent<HTMLElement>) => void;
  /** Whether the group takes its bow after a tune. */
  bowing: boolean;
  /**
   * What stands on the stage to help the group: any of "wind" (pegs on
   * the sheets), "snow" (a canopy), "cold" (a heater), "wine" (coffee).
   */
  gear: readonly string[];
  /** Whether the mulled wine vendor is on his way to the group. */
  vendor: boolean;
  /** The user throws a snowball at the vendor. */
  onVendor: (event: PointerEvent<HTMLElement>) => void;
  /** Something to announce across the stage, or "". */
  notice: string;
  /** Whether the stage fills the whole screen. */
  full: boolean;
  /** The user wants the stage to fill the screen, or not any more. */
  onFull: () => void;
};

/** The drummer has the choice between the drums and going home. */
const DRUM_KIT: readonly InstrumentChoice[] = [
  { program: DRUMS_PROGRAM, label: DRUMS_LABEL },
];

const COATS = [
  "#2f5d50",
  "#7a2e3a",
  "#33507a",
  "#5a4a7a",
  "#7a5a2e",
  "#2e6a7a",
];
const ACCENTS = [
  "#c8352b",
  "#e2b23c",
  "#c8352b",
  "#3f9a6b",
  "#c8352b",
  "#e2b23c",
];
const LIGHTS = ["#ffd166", "#ef476f", "#06d6a0", "#8ecae6"];

/** Flakes or drops at the heaviest precipitation. */
const MAX_PARTICLES = 90;
/** Snow falls much denser than rain, and denser still in a storm. */
const SNOW_DENSITY = 2.5;
const STORM_DENSITY = 1.5;
/** Least snowfall that a strong wind whips into a snowstorm. */
const STORM_FROM = 0.3;
/** How much further and faster a snowstorm drives the flakes. */
const STORM_DRIFT = 1100;
const STORM_SPEED = 3;
/** Streaks of snow that race across the stage in the fiercest storm. */
const MAX_SQUALLS = 14;
const SQUALL_SLOWEST = 1.1;
/** At and above this temperature it rains instead of snowing. */
const RAIN_FROM = 3;
/** Largest sway of a player to each side, in degrees. */
const MAX_SWAY = 11;
/** Share of the wind that moves things while nobody plays. */
const IDLE_GUST = 0.35;
/** Largest shiver to each side, in pixels. */
const MAX_SHIVER = 1.6;
/** Below this temperature the players shiver. */
const SHIVER_BELOW = 3;
const SHIVER_RANGE = 20;
/** Below this pressure the players visibly lack air. */
const TIMID_BELOW = 0.45;
/** Alcohol level from which a mug stands at the feet, in per mille. */
const MUG_FROM = 0.3;
const SWAY_STAGGER = -0.7;
/** Nobody sways like the next: how long one round of swaying takes. */
const SWAY_PACE = { fastest: 2.6, range: 1.8, steps: 7 };
const LIGHT_COUNT = 16;
const LIGHT_STAGGER = 0.23;
/**
 * The wire of the fairy lights, in the units of its drawing: how high it
 * hangs at the left, in the middle and at the right, and the two points
 * that pull it down into a sag and up into a rise in between.
 */
const WIRE = {
  width: 800,
  height: 60,
  left: 10,
  sag: 52,
  middle: 30,
  rise: 8,
  right: 12,
};
const QUARTERS = 4;
const PERCENT = 100;

/** Numbers that scatter the particles - fixed, so rendering stays pure. */
const SCATTER_A = 37;
const SCATTER_B = 53;
const SCATTER_C = 17;
const FASTEST_FALL = 1.2;
const FALL_SPREAD = 9;
const SLOWEST_SNOW = 5;
const SMALLEST_FLAKE = 2;
const FLAKE_SIZES = 4;
const WIND_DRIFT = 260;
const WIND_SLANT = -24;

/** The players in a row, under fairy lights, in snow or rain. */
export function Stage({
  players,
  conditions,
  rootRef,
  registerPlayer,
  onInstrument,
  onThrow,
  bowing,
  gear,
  vendor,
  onVendor,
  notice,
  full,
  onFull,
}: StageProps): ReactElement {
  const tipsy = Math.min(1, conditions.alcohol / MAX_ALCOHOL);
  const cold = clamp((SHIVER_BELOW - conditions.temperature) / SHIVER_RANGE);
  const raining = conditions.temperature >= RAIN_FROM;
  // Heavy snow and wind together make a snowstorm.
  const storm = raining
    ? 0
    : conditions.wind *
      clamp((conditions.precipitation - STORM_FROM) / (1 - STORM_FROM));
  const style = {
    "--wbs-sway": `${tipsy * MAX_SWAY}deg`,
    "--wbs-tipsy": tipsy,
    "--wbs-idle-gust": conditions.wind * IDLE_GUST,
    "--wbs-shiver": `${cold * MAX_SHIVER}px`,
    "--wbs-red": `${Math.round(Math.max(tipsy, cold) * PERCENT)}%`,
    "--wbs-drift": `${conditions.wind * WIND_DRIFT + storm * STORM_DRIFT}px`,
    "--wbs-storm": storm,
    "--wbs-slant": `${conditions.wind * WIND_SLANT}deg`,
    "--wbs-press": clamp(
      (conditions.pressure - OVERBLOW_FROM) / (1 - OVERBLOW_FROM),
    ),
    "--wbs-weak": clamp((TIMID_BELOW - conditions.pressure) / TIMID_BELOW),
    "--wbs-unsure": 1 - clamp(conditions.practice),
  } as CSSProperties;
  const particles = Math.round(
    conditions.precipitation *
      MAX_PARTICLES *
      (raining ? 1 : SNOW_DENSITY + storm * STORM_DENSITY),
  );
  const squalls = Math.round(storm * MAX_SQUALLS);

  return (
    <div
      ref={rootRef}
      style={style}
      data-bow={bowing}
      data-pegs={gear.includes("wind")}
      className="wbs-stage relative aspect-[16/8] min-h-64 w-full overflow-hidden rounded-xl bg-gradient-to-b from-[#0d1b33] via-[#1b3157] to-[#34507c]"
    >
      <MarketBackdrop />
      <div
        className="wbs-swing absolute inset-x-0 top-0 h-[14%]"
        aria-hidden="true"
      >
        <svg
          viewBox={`0 0 ${WIRE.width} ${WIRE.height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full"
        >
          <path
            d={`M0 ${WIRE.left}Q${WIRE.width / QUARTERS} ${WIRE.sag} ${WIRE.width / 2} ${WIRE.middle}T${WIRE.width} ${WIRE.right}`}
            fill="none"
            stroke="#0a1322"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {Array.from({ length: LIGHT_COUNT }, (_, index) => {
          const along = (index + 1) / (LIGHT_COUNT + 1);
          return (
            <span
              key={index}
              className="wbs-light absolute size-2 -translate-x-1/2 rounded-full sm:size-3"
              style={{
                left: `${along * PERCENT}%`,
                top: `${(wireHeight(along) / WIRE.height) * PERCENT}%`,
                background: LIGHTS[index % LIGHTS.length],
                boxShadow: `0 0 10px ${LIGHTS[index % LIGHTS.length]}`,
                animationDelay: `${-index * LIGHT_STAGGER}s`,
              }}
            />
          );
        })}
      </div>

      <div className="absolute inset-x-0 bottom-0 h-[24%] rounded-t-[50%] bg-[#eef3fa] sm:h-[16%]" />
      <StageGear gear={gear} />
      <div
        onPointerDown={onVendor}
        data-here={vendor}
        className="wbs-vendor absolute right-[1%] bottom-[9%] h-[44%] cursor-crosshair"
        aria-hidden="true"
      >
        <svg viewBox="0 0 80 200" className="h-full overflow-visible">
          <ellipse cx="42" cy="196" rx="30" ry="5" fill="#000" opacity="0.2" />
          <path d="M26 140h14l-1 54H27zM44 140h14l-1 54H45z" fill="#2b3446" />
          <path
            d="M18 90c0-14 10-22 24-22s24 8 24 22l3 56c0 4-3 7-7 7H22c-4 0-7-3-7-7z"
            fill="#f5f2ea"
          />
          <path d="M30 70h24v70H30z" fill="#7a2e3a" />
          <circle cx="42" cy="48" r="19" fill="#e9b99a" />
          <path d="M24 42c0-14 8-22 18-22s18 8 18 22z" fill="#1d2531" />
          <rect x="20" y="38" width="44" height="6" rx="3" fill="#1d2531" />
          <circle cx="26" cy="52" r="3.6" fill="#d5202c" />
          <path
            d="M20 100Q4 106 2 112"
            fill="none"
            stroke="#f5f2ea"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <rect x="-26" y="110" width="44" height="5" rx="2" fill="#6b4a32" />
          <path
            d="M-22 96h9v14h-9zM-9 96h9v14h-9zM4 96h9v14H4z"
            fill="#b4431f"
          />
          <path
            className="wbs-steam"
            d="M-18 92c-3-4 3-6 0-10M-5 92c-3-4 3-6 0-10M8 92c-3-4 3-6 0-10"
            fill="none"
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="absolute inset-x-[2%] bottom-[2%] flex h-[74%] sm:bottom-[5%] sm:h-[70%] items-end justify-center">
        {players.map((player, index) => (
          <div
            key={index}
            ref={(element) => registerPlayer(index, element)}
            data-playing="false"
            data-flaw="none"
            data-sheetless="false"
            data-hatless="false"
            data-frozen="false"
            data-down="false"
            className="flex h-full max-w-40 min-w-0 flex-1 flex-col items-center justify-end"
          >
            <div
              onPointerDown={(event) => onThrow(index, event)}
              className={
                player.absent
                  ? "invisible min-h-0 w-full flex-1"
                  : "min-h-0 w-full flex-1 cursor-crosshair"
              }
            >
              <PlayerFigure
                kind={player.figure}
                coat={COATS[index % COATS.length]}
                accent={ACCENTS[index % ACCENTS.length]}
                mug={conditions.alcohol >= MUG_FROM}
                delay={`${index * SWAY_STAGGER}s`}
                pace={`${SWAY_PACE.fastest + (((index * SCATTER_A) % SWAY_PACE.steps) / SWAY_PACE.steps) * SWAY_PACE.range}s`}
              />
            </div>
            <span className="wbs-festive relative mt-1 max-w-full truncate text-xs font-bold text-[#8f1d1d] sm:text-lg sm:leading-tight">
              {player.voice}
            </span>
            <select
              aria-label={`Instrument ${player.voice}`}
              value={player.absent ? NO_INSTRUMENT : player.program}
              onChange={(event) =>
                onInstrument(index, Number(event.target.value))
              }
              className="relative max-w-full cursor-pointer appearance-none truncate rounded bg-transparent text-center text-[0.625rem] sm:appearance-auto text-[#27303f] hover:bg-white/70 sm:text-xs"
            >
              <option value={NO_INSTRUMENT}>Kein Instrument</option>
              {(player.drums ? DRUM_KIT : INSTRUMENTS).map((instrument) => (
                <option key={instrument.program} value={instrument.program}>
                  {instrument.label}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="wbs-haze absolute inset-0" />
        {Array.from({ length: squalls }, (_, index) => (
          <span
            key={index}
            className="wbs-squall"
            style={{
              top: `${(index * SCATTER_A) % PERCENT}%`,
              animationDuration: `${SQUALL_SLOWEST - ((index * SCATTER_C) % FALL_SPREAD) / FALL_SPREAD / 2}s`,
              animationDelay: `${-((index * SCATTER_B) % PERCENT) / PERCENT}s`,
            }}
          />
        ))}
        {Array.from({ length: particles }, (_, index) => {
          const size = SMALLEST_FLAKE + (index % FLAKE_SIZES);
          const fall = raining
            ? FASTEST_FALL / 2 +
              ((index * SCATTER_C) % FALL_SPREAD) / FALL_SPREAD / 2
            : SLOWEST_SNOW + ((index * SCATTER_C) % FALL_SPREAD);
          return (
            <span
              key={index}
              className={raining ? "wbs-flake wbs-drop" : "wbs-flake"}
              style={{
                left: `${((index * SCATTER_A) % PERCENT) * (1 + storm) - storm * PERCENT - conditions.wind * SCATTER_C}%`,
                width: raining ? 2 : size,
                height: raining ? size * FLAKE_SIZES : size,
                opacity: raining
                  ? 1 / 2
                  : 1 - (index % FLAKE_SIZES) / FLAKE_SIZES / 2,
                animationDuration: `${fall / (1 + conditions.wind + storm * STORM_SPEED)}s`,
                animationDelay: `${-((index * SCATTER_B) % PERCENT) / FALL_SPREAD}s`,
              }}
            />
          );
        })}
      </div>
      {notice ? (
        <p
          role="status"
          className="wbs-notice wbs-festive absolute top-[17%] left-1/2 -translate-x-1/2 rounded-full bg-[#8f1d1d]/90 px-4 py-1 text-center text-base font-bold whitespace-nowrap text-white sm:text-2xl"
        >
          {notice}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onFull}
        aria-label={full ? "Vollbild beenden" : "Vollbild"}
        title={full ? "Vollbild beenden" : "Vollbild"}
        className="absolute top-2 right-2 rounded-md bg-black/35 p-1.5 text-white hover:bg-black/60"
      >
        <svg
          viewBox="0 0 20 20"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            d={
              full
                ? "M7 3v4H3M13 3v4h4M7 17v-4H3M13 17v-4h4"
                : "M3 7V3h4M17 7V3h-4M3 13v4h4M17 13v4h-4"
            }
          />
        </svg>
      </button>
    </div>
  );
}

/** What helps the group in the game: a canopy, a heater, coffee. */
function StageGear({ gear }: { gear: readonly string[] }): ReactElement {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <svg
        data-here={gear.includes("snow")}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="wbs-gear absolute top-[31%] left-[3%] h-[61%] w-[94%]"
      >
        <path
          d="M2 16V100M98 16V100"
          stroke="#1d2531"
          strokeWidth="3"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M0 13L50 1 100 13V18H0z" fill="#c8352b" />
        <path
          d="M12.5 10l12.5-3v11H12.5zM37.5 4L50 1v17H37.5zM62.5 4L75 7v11H62.5zM87.5 10l12.5 3v5H87.5z"
          fill="#f5f2ea"
          opacity="0.85"
        />
      </svg>
      <svg
        data-here={gear.includes("cold")}
        viewBox="0 0 60 200"
        className="wbs-gear absolute bottom-[8%] left-[1%] h-[46%]"
      >
        <circle className="wbs-heat" cx="30" cy="36" r="30" fill="#ff9d3c" />
        <path d="M4 30q26-26 52 0z" fill="#8e949e" />
        <rect x="20" y="30" width="20" height="16" rx="3" fill="#ffb347" />
        <rect x="27" y="46" width="6" height="120" fill="#6d737d" />
        <path d="M14 196q0-30 16-30t16 30z" fill="#4a4f58" />
      </svg>
      <svg
        data-here={gear.includes("wine")}
        viewBox="0 0 70 60"
        className="wbs-gear absolute right-[2%] bottom-[8%] h-[13%]"
      >
        <rect x="6" y="6" width="18" height="50" rx="5" fill="#33507a" />
        <rect x="9" y="0" width="12" height="9" rx="2" fill="#d9dce0" />
        <path d="M32 34h14v22H32zM50 34h14v22H50z" fill="#f5f2ea" />
        <path
          className="wbs-steam"
          d="M39 30c-3-4 3-6 0-10M57 30c-3-4 3-6 0-10"
          fill="none"
          stroke="#fff"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

/**
 * How low the wire of the fairy lights hangs at a point - the same two
 * curves the wire is drawn with, so the lamps sit on it.
 *
 * @param along - the point, from 0 (left end) to 1 (right end)
 * @returns the height in the units of the drawing, from the top down
 */
function wireHeight(along: number): number {
  const second = along > 1 / 2;
  const t = second ? along * 2 - 1 : along * 2;
  const from = second ? WIRE.middle : WIRE.left;
  const pull = second ? WIRE.rise : WIRE.sag;
  const to = second ? WIRE.right : WIRE.middle;
  return (1 - t) ** 2 * from + 2 * t * (1 - t) * pull + t ** 2 * to;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
