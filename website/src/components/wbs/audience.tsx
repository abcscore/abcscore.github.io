/**
 * The audience of the simulator, seen from behind: it sways along, covers
 * its ears or walks away - and claps or jeers when a tune is over.
 *
 * @module
 */
import type { CSSProperties, ReactElement } from "react";
import { BOO_BELOW } from "@/lib/wbs/performance";

type AudienceProps = {
  /** How much they like what they hear, from 0 to 1. */
  liking: number;
  /** Whether the group plays right now. */
  playing: boolean;
  /** Whether a tune just ended, and they liked it well enough to clap. */
  clapping: boolean;
  /** Whether a tune just ended, and they boo and throw tomatoes. */
  jeering: boolean;
  /**
   * In the game: the share of the audience that is still there, from 0 to
   * 1 - without it they come and go with their liking.
   */
  crowd?: number;
  /** In the game: the coins in the hat that stands in front of them. */
  coins?: number;
};

/** How a listener takes the music. */
type Mood = "happy" | "fine" | "pained";

const LISTENERS = 13;
/** Scatters how much each listener puts up with - fixed, so it stays pure. */
const SCATTER = 37;
/** Below this liking the first listeners leave; at 0 only one stays. */
const LEAVE_BELOW = 0.55;
/** From this liking on they sway along, below the other they suffer. */
const HAPPY_FROM = 0.7;
const BOB_STAGGER = -0.17;

const COATS = ["#3c4a63", "#5b3a46", "#3a5a52", "#4d4468", "#5c4a34"];
const HATS = ["#c8352b", "#e2b23c", "#3f9a6b", "#8ecae6", "#f5f2ea"];

/** A row of listeners in front of the stage. */
export function Audience({
  liking,
  playing,
  clapping,
  jeering,
  crowd,
  coins,
}: AudienceProps): ReactElement {
  const mood = moodFor(liking);
  return (
    <div
      aria-hidden="true"
      data-playing={playing}
      className="wbs-audience relative flex h-14 shrink-0 items-end justify-center overflow-hidden rounded-xl bg-gradient-to-b from-[#dfe8f3] to-[#b9c8dc] px-2 sm:h-20"
    >
      {Array.from({ length: LISTENERS }, (_, index) => {
        // Nobody is as patient as the next - one stays whatever happens.
        const nerve = ((index * SCATTER) % LISTENERS) / LISTENERS;
        const gone =
          crowd === undefined ? liking < nerve * LEAVE_BELOW : nerve >= crowd;
        const coat = COATS[index % COATS.length];
        const hat = HATS[index % HATS.length];
        return (
          <svg
            key={index}
            viewBox="0 -14 60 84"
            preserveAspectRatio="xMidYMax meet"
            data-gone={gone}
            data-mood={mood}
            data-claps={clapping && !gone && nerve <= liking}
            data-jeers={jeering && !gone}
            className="wbs-fan h-full max-w-20 min-w-0 flex-1 overflow-visible"
            style={
              {
                "--wbs-way": index < LISTENERS / 2 ? -1 : 1,
                "--wbs-bob-delay": `${index * BOB_STAGGER}s`,
              } as CSSProperties
            }
          >
            <g className="wbs-fan-body">
              <g className="wbs-clap">
                <path
                  className="wbs-clap-left"
                  d="M10 50L23 0"
                  stroke={coat}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <path
                  className="wbs-clap-right"
                  d="M50 50L37 0"
                  stroke={coat}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle
                  className="wbs-clap-left"
                  cx="23"
                  cy="-3"
                  r="5.5"
                  fill={hat}
                />
                <circle
                  className="wbs-clap-right"
                  cx="37"
                  cy="-3"
                  r="5.5"
                  fill={hat}
                />
              </g>
              <path d="M4 70c0-18 10-26 26-26s26 8 26 26z" fill={coat} />
              <rect x="17" y="38" width="26" height="9" rx="4.5" fill={hat} />
              <circle cx="30" cy="27" r="14" fill="#6b4a32" />
              <path d="M15 26c0-13 7-20 15-20s15 7 15 20z" fill={hat} />
              <rect
                x="13"
                y="23"
                width="34"
                height="7"
                rx="3.5"
                fill="#f5f2ea"
              />
              <circle cx="30" cy="6" r="5" fill="#f5f2ea" />
              {/* Hands over the ears when it gets too much. */}
              <g className="wbs-cover">
                <path
                  d="M8 52Q2 40 14 31M52 52Q58 40 46 31"
                  fill="none"
                  stroke={coat}
                  strokeWidth="7"
                  strokeLinecap="round"
                />
                <circle cx="15" cy="30" r="5.5" fill={hat} />
                <circle cx="45" cy="30" r="5.5" fill={hat} />
              </g>
            </g>
          </svg>
        );
      })}
      {coins === undefined ? null : (
        <div className="absolute inset-x-0 bottom-0 flex h-full flex-col items-center justify-end">
          <span key={coins} className="wbs-coin" />
          <svg viewBox="0 0 80 40" className="h-[55%]">
            <ellipse cx="40" cy="12" rx="38" ry="9" fill="#1d2531" />
            <path d="M12 12c0 18 8 26 28 26s28-8 28-26z" fill="#2b3446" />
            <ellipse cx="40" cy="12" rx="26" ry="5" fill="#0f141c" />
            <text
              x="40"
              y="32"
              textAnchor="middle"
              fontSize="15"
              fontWeight="700"
              fill="#ffd166"
            >
              {coins}
            </text>
          </svg>
        </div>
      )}
    </div>
  );
}

function moodFor(liking: number): Mood {
  let mood: Mood = "fine";
  if (liking >= HAPPY_FROM) {
    mood = "happy";
  } else if (liking < BOO_BELOW) {
    mood = "pained";
  }
  return mood;
}
