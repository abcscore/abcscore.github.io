/**
 * One brass player of the simulator, drawn as SVG.
 *
 * @module
 */
import type { CSSProperties, ReactElement } from "react";
import type { FigureKind } from "@/lib/wbs/ensemble";

type PlayerFigureProps = {
  kind: FigureKind;
  /** Colour of the coat. */
  coat: string;
  /** Colour of scarf and hat. */
  accent: string;
  /** Whether a mug of mulled wine stands at the player's feet. */
  mug: boolean;
  /** How far into its sway the figure starts, in seconds. */
  delay: string;
  /** How long one round of swaying takes, as a CSS time. */
  pace: string;
};

const BRASS = "#e2b23c";
const BRASS_DARK = "#a97a1d";
const DRUM_SHELL = "#b23a48";
const GUITAR_BODY = "#d2452f";
const GUITAR_NECK = "#7a5230";
const GUITAR_DARK = "#22262e";
const TROUSERS = "#2b3446";
const FAR_TROUSERS = "#232b3a";
const HAIR = "#6b4a32";
const WOOL = "#f5f2ea";
const BOOT = "#141a24";
const FAR_BOOT = "#0f141c";

/** Where the near hand holds each instrument. */
const HANDS: Record<FigureKind, { x: number; y: number }> = {
  trumpet: { x: 104, y: 70 },
  horn: { x: 100, y: 96 },
  trombone: { x: 108, y: 78 },
  tuba: { x: 100, y: 118 },
  piano: { x: 106, y: 112 },
  clarinet: { x: 103, y: 92 },
  flute: { x: 116, y: 68 },
  saxophone: { x: 100, y: 100 },
  guitar: { x: 96, y: 122 },
  drums: { x: 100, y: 104 },
};
/** The far hand holds a little further back and higher. */
const FAR_HAND = { x: -6, y: -4 };
/** How far below the hand the elbow of the near arm hangs. */
const ELBOW_DROP = 36;
const MITTEN_THUMB = 8;
const MITTEN_CUFF = 9;

/**
 * How far each instrument is from the ground - that far it goes down when
 * the player puts it away. The keyboard stays on its own legs.
 */
const PUT_DOWN: Record<FigureKind, number> = {
  trumpet: 124,
  horn: 104,
  trombone: 110,
  tuba: 50,
  piano: 0,
  clarinet: 72,
  flute: 134,
  saxophone: 72,
  guitar: 52,
  drums: 0,
};

/** The sides the fountain of the tuba showers: to the left and the right. */
const SHOWER_SIDES = [-1, 1];

/** Where the drops of an overflowing tuba let go of the bell. */
const OVERFLOW_TOP = 64;

/** The drops falling off an overflowing tuba, one after the other. */
const OVERFLOW_DROPS = [
  { x: 96, radius: 2.6, delay: 0 },
  { x: 128, radius: 2.4, delay: 0.45 },
  { x: 97, radius: 2, delay: 0.8 },
  { x: 127, radius: 2.8, delay: 1.05 },
];

const ICE = "#d6ecff";
/** The icicles that grow under the bell of each instrument. */
const BELL_ICE: Record<FigureKind, string> = {
  piano: "M98 124l1.5 10 1.5-10zM118 124l1.5 15 1.5-15zM140 124l1.5 9 1.5-9z",
  clarinet: "M112 118l1.5 9 1.5-9zM118 121l1.5 13 1.5-13z",
  flute: "M100 66l1.5 9 1.5-9zM124 66l1.5 13 1.5-13zM136 66l1.5 8 1.5-8z",
  saxophone: "M103 131l1.5 9 1.5-9zM112 131l1.5 13 1.5-13z",
  trumpet: "M123 67l1.5 9 1.5-9zM129 70l1.5 14 1.5-14zM134 73l1.5 8 1.5-8z",
  horn: "M102 99l1.5 10 1.5-10zM119 75l1.5 9 1.5-9zM126 79l1.5 15 1.5-15zM133 84l1.5 9 1.5-9z",
  trombone: "M123 67l1.5 9 1.5-9zM129 71l1.5 14 1.5-14zM134 75l1.5 8 1.5-8z",
  guitar: "M70 140l1.5 9 1.5-9zM80 143l1.5 13 1.5-13zM91 141l1.5 8 1.5-8z",
  tuba: "M87 34l1.5 11 1.5-11zM92 37l1.5 7 1.5-7zM131 37l1.5 13 1.5-13z",
  drums: "M114 86l1.5 9 1.5-9zM126 87l1.5 13 1.5-13zM138 86l1.5 8 1.5-8z",
};

/**
 * A player in coat, scarf and bobble hat with an instrument.
 *
 * @remarks
 * The animation is driven from outside through `data-*` attributes such as
 * `data-playing`, `data-flaw` and `data-frozen` on a parent element and
 * through CSS variables (see globals.css).
 */
export function PlayerFigure({
  kind,
  coat,
  accent,
  mug,
  delay,
  pace,
}: PlayerFigureProps): ReactElement {
  const hand = HANDS[kind];
  return (
    <svg
      viewBox="0 0 150 210"
      preserveAspectRatio="xMidYMax meet"
      className="h-full w-full overflow-visible"
    >
      <ellipse cx="66" cy="204" rx="48" ry="6" fill="#000" opacity="0.2" />
      {/* In the rain a puddle grows around the feet. */}
      <ellipse
        className="wbs-puddle"
        cx="72"
        cy="205"
        rx="70"
        ry="7"
        fill="#7fb0e0"
      />
      {mug ? <Mug /> : null}
      <Stand />
      {/* A snowball makes the player flinch - or knocks them over. */}
      <g className="wbs-topple">
        <g
          className="wbs-player"
          style={{ animationDelay: delay, animationDuration: pace }}
        >
          <g className="wbs-shiver">
            {/* The far arm, behind everything. */}
            <g className="wbs-arm">
              <path
                d={`M76 96Q92 108 ${hand.x + FAR_HAND.x} ${hand.y + FAR_HAND.y}`}
                fill="none"
                stroke={coat}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d={`M76 96Q92 108 ${hand.x + FAR_HAND.x} ${hand.y + FAR_HAND.y}`}
                fill="none"
                stroke="#000"
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.28"
              />
            </g>

            {/* Legs and boots. */}
            <path d="M42 150h18l-1 48H44z" fill={TROUSERS} />
            <path d="M66 150h18l-1 48H68z" fill={FAR_TROUSERS} />
            <path d="M40 194h20c8 0 13 4 13 10H40z" fill={BOOT} />
            <path d="M64 194h20c8 0 13 4 13 10H64z" fill={FAR_BOOT} />
            <rect x="40" y="192" width="20" height="5" rx="2" fill="#f5f2ea" />
            <rect x="64" y="192" width="20" height="5" rx="2" fill="#f5f2ea" />

            {/* The coat: shoulders, a wide hem, buttons and a pocket. */}
            <path
              d="M32 100c0-16 12-25 30-25s30 9 30 25l4 56c0 5-3 8-8 8H36c-5 0-8-3-8-8z"
              fill={coat}
            />
            <path
              d="M62 75c18 0 30 9 30 25l4 56c0 5-3 8-8 8H62z"
              fill="#000"
              opacity="0.1"
            />
            <path
              d="M28 150h68v6c0 5-3 8-8 8H36c-5 0-8-3-8-8z"
              fill="#000"
              opacity="0.18"
            />
            <circle cx="62" cy="104" r="2.6" fill="#f5f2ea" opacity="0.85" />
            <circle cx="62" cy="120" r="2.6" fill="#f5f2ea" opacity="0.85" />
            <circle cx="62" cy="136" r="2.6" fill="#f5f2ea" opacity="0.85" />
            <path
              d="M38 132h14"
              stroke="#000"
              strokeWidth="2.5"
              strokeLinecap="round"
              opacity="0.25"
            />

            {/* The scarf with its end hanging down the back. */}
            <g className="wbs-flap">
              <path d="M36 84h13v30l-6.5 5-6.5-5z" fill={accent} />
              <path
                d="M36 98h13M36 106h13"
                stroke="#f5f2ea"
                strokeWidth="2.5"
                opacity="0.7"
              />
            </g>
            <rect x="33" y="72" width="58" height="15" rx="7.5" fill={accent} />
            <path
              d="M44 72l-4 15M58 72l-4 15M72 72l-4 15M86 72l-4 15"
              stroke="#f5f2ea"
              strokeWidth="2.5"
              opacity="0.55"
            />

            {/* The head, looking to the right. */}
            <circle className="wbs-skin" cx="62" cy="52" r="23" />
            <path d="M39 52c0 9 4 16 10 20-2-8-2-16 1-24z" fill={HAIR} />
            <ellipse className="wbs-ear" cx="51" cy="57" rx="4" ry="5.5" />
            <circle className="wbs-cheek" cx="74" cy="62" r="5.5" />
            <circle className="wbs-nose" cx="85" cy="55" r="4.8" />
            <path
              className="wbs-icicle"
              d="M83.5 58l1.5 13 1.5-13z"
              fill={ICE}
            />
            <ellipse cx="74" cy="49" rx="3.6" ry="4.2" fill="#fff" />
            <circle
              className="wbs-pupil"
              cx="75.2"
              cy="49.5"
              r="2.1"
              fill="#27303f"
            />
            {/* With the wine the lid comes down over the eye. */}
            <path
              className="wbs-skin wbs-lid"
              d="M69.8 50.4a4.2 5 0 0 1 8.4 0z"
            />
            <path
              d="M68 41q6-4 12-1"
              fill="none"
              stroke={HAIR}
              strokeWidth="2.4"
              strokeLinecap="round"
            />

            {/* Snow settles on the shoulders. */}
            <path
              className="wbs-snow"
              d="M30 94c1-8 7-11 12-8 3 2 4 5 3 8zM78 93c0-6 5-9 10-7 4 2 6 5 6 9z"
              fill="#fff"
            />

            {/* The bobble hat, pulled down to just above the eyes. */}
            <path
              d="M40 44c1-16 10-25 22-25s21 8 24 21c-8-5-15-7-23-7s-16 4-23 11z"
              fill={HAIR}
            />
            <g transform="translate(0 -6)">
              <g className="wbs-hat-tilt">
                <g className="wbs-hat">
                  <path
                    d="M37 44c0-20 11-31 25-31s25 11 25 31z"
                    fill={accent}
                  />
                  <path
                    d="M41 30l7 6 7-6 7 6 7-6 7 6 7-6"
                    fill="none"
                    stroke={WOOL}
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    opacity="0.6"
                  />
                  <rect
                    x="34"
                    y="38"
                    width="56"
                    height="12"
                    rx="6"
                    fill={WOOL}
                  />
                  <path
                    d="M42 38v12M50 38v12M58 38v12M66 38v12M74 38v12M82 38v12"
                    stroke="#000"
                    strokeWidth="1"
                    opacity="0.12"
                  />
                  <circle
                    className="wbs-bobble"
                    cx="62"
                    cy="11"
                    r="8.5"
                    fill={WOOL}
                  />
                  <path
                    className="wbs-snow"
                    d="M42 30c1-12 9-19 20-19s19 7 20 19c-4-4-8-1-12-5-3 4-9 2-13 5-5-4-10-2-15 0z"
                    fill="#fff"
                  />
                  <path
                    className="wbs-icicle"
                    d="M38 49l1.5 9 1.5-9zM45 49l1.5 6 1.5-6z"
                    fill={ICE}
                  />
                </g>
              </g>
            </g>

            {/* A snowball out of the tuba lands on the head and bursts. */}
            <circle
              className="wbs-snowball"
              cx="62"
              cy="6"
              r="11"
              fill="#fff"
            />
            <path
              className="wbs-splat"
              d="M38 22q-4-12 8-14 2-10 14-6 10-6 16 4 12 0 10 12 2 8-8 8H46q-8 0-8-4z"
              fill="#fff"
            />

            <Instrument kind={kind} />
            <path className="wbs-icicle" d={BELL_ICE[kind]} fill={ICE} />

            {/* The near arm reaches for the instrument, in a mitten. */}
            <g className="wbs-arm wbs-arm-near">
              <path
                d={`M46 98Q58 ${hand.y + ELBOW_DROP} ${hand.x} ${hand.y}`}
                fill="none"
                stroke="#000"
                strokeWidth="15"
                strokeLinecap="round"
                opacity="0.2"
              />
              <path
                d={`M46 98Q58 ${hand.y + ELBOW_DROP} ${hand.x} ${hand.y}`}
                fill="none"
                stroke={coat}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <circle cx={hand.x + 1} cy={hand.y} r="8" fill={accent} />
              <circle
                cx={hand.x + 2}
                cy={hand.y - MITTEN_THUMB}
                r="3.6"
                fill={accent}
              />
              <rect
                x={hand.x - MITTEN_CUFF}
                y={hand.y - MITTEN_CUFF}
                width="5"
                height="14"
                rx="2.5"
                fill="#f5f2ea"
              />
            </g>

            {/* A sip of mulled wine in between: the mug goes to the mouth. */}
            <g className="wbs-sip">
              <path
                d="M46 98Q66 130 95 76"
                fill="none"
                stroke={coat}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <g className="wbs-sip-mug">
                <rect
                  x="84"
                  y="56"
                  width="15"
                  height="17"
                  rx="3"
                  fill="#b4431f"
                />
                <path
                  d="M99 60c6 0 6 9 0 9"
                  fill="none"
                  stroke="#b4431f"
                  strokeWidth="3"
                />
              </g>
              <circle cx="96" cy="75" r="8" fill={accent} />
            </g>

            {/* To throw back, both hands make a snowball and one throws. */}
            <g className="wbs-scoop">
              <path
                d="M76 96Q94 122 100 108"
                fill="none"
                stroke={coat}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M76 96Q94 122 100 108"
                fill="none"
                stroke="#000"
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.28"
              />
              <path
                d="M46 98Q62 134 96 112"
                fill="none"
                stroke={coat}
                strokeWidth="12"
                strokeLinecap="round"
              />
              <circle cx="97" cy="111" r="8" fill={accent} />
              <circle
                className="wbs-scoop-ball"
                cx="106"
                cy="103"
                r="10"
                fill="#fff"
              />
            </g>
            {/* Rain drips from the hat. */}
            <g className="wbs-drips">
              <ellipse className="wbs-drip" cx="37" cy="47" rx="1.6" ry="3" />
              <ellipse className="wbs-drip" cx="90" cy="46" rx="1.6" ry="3" />
              <ellipse className="wbs-drip" cx="48" cy="48" rx="1.6" ry="3" />
            </g>
            {/* Who has not practised wonders what that note was. */}
            <text
              className="wbs-doubt wbs-festive"
              x="96"
              y="32"
              fontSize="26"
              fontWeight="700"
            >
              ?
            </text>
            <text
              className="wbs-hicks wbs-festive"
              x="92"
              y="34"
              fontSize="17"
              fontWeight="700"
            >
              Hicks!
            </text>
            <text className="wbs-note" x="128" y="50" fontSize="26">
              ♪
            </text>
          </g>
          <IceBlock />
        </g>
      </g>
      {/* Fresh snow piles up around the legs... */}
      <path
        className="wbs-mound"
        d="M-16 207q8-36 38-38 18-14 42-5 24-11 46 2 32-2 56 41z"
        fill="#eef3fa"
      />
      {/* ...and now and then a whole roof-load comes down on the player. */}
      <path
        className="wbs-heap"
        d="M0 207q-6-74 20-122 6-66 42-76 42-6 54 58 36 54 32 140z"
        fill="#f4f8fd"
        stroke="#d5e2f1"
        strokeWidth="2"
      />
    </svg>
  );
}

function Instrument({ kind }: { kind: FigureKind }): ReactElement {
  let shape: ReactElement;
  switch (kind) {
    case "tuba":
      shape = (
        <>
          <path
            d="M84 64h9v8c0 8 6 10 10 12h-12c-4-3-7-8-7-14z"
            fill={BRASS_DARK}
          />
          <rect x="78" y="84" width="40" height="68" rx="18" fill={BRASS} />
          <rect
            x="87"
            y="96"
            width="22"
            height="44"
            rx="10"
            fill={BRASS_DARK}
          />
          <path
            d="M92 104h12M92 114h12M92 124h12"
            stroke={BRASS}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M100 34h24c-4 16-6 34-6 56h-12c0-22-2-40-6-56z"
            fill={BRASS}
          />
          <path d="M118 34h6c-4 16-6 34-6 56h-4z" fill="#000" opacity="0.12" />
          <g className="wbs-spout">
            <path d="M102 30c-8-52 28-52 20 0z" fill="#8cc4f5" />
            <path d="M108 30c-3-34 11-34 8 0z" fill="#d6ecff" />
            <circle cx="93" cy="-8" r="4" fill="#8cc4f5" />
            <circle cx="132" cy="-10" r="4.5" fill="#8cc4f5" />
            <circle cx="112" cy="-22" r="4" fill="#d6ecff" />
            <circle cx="85" cy="12" r="3" fill="#8cc4f5" />
            <circle cx="140" cy="10" r="3" fill="#8cc4f5" />
            <circle cx="100" cy="-34" r="3.5" fill="#8cc4f5" />
            <circle cx="124" cy="-36" r="3" fill="#d6ecff" />
          </g>
          {/* What goes up comes down: a shower for the players on both sides. */}
          {SHOWER_SIDES.map((side) => (
            <g
              key={side}
              className="wbs-shower"
              style={{ "--wbs-side": side } as CSSProperties}
            >
              <circle cx="112" cy="14" r="5" fill="#8cc4f5" />
              <circle cx="104" cy="4" r="4" fill="#d6ecff" />
              <circle cx="120" cy="0" r="4.5" fill="#8cc4f5" />
              <circle cx="110" cy="-12" r="3.5" fill="#8cc4f5" />
              <circle cx="118" cy="-22" r="3" fill="#d6ecff" />
              <circle cx="106" cy="-28" r="2.6" fill="#8cc4f5" />
            </g>
          ))}
          <g className="wbs-bell">
            <ellipse cx="112" cy="31" rx="26" ry="10" fill={BRASS} />
            <ellipse cx="112" cy="31" rx="18" ry="6" fill={BRASS_DARK} />
          </g>
          {/* Rain water rises in the tuba, up to the rim of the bell. */}
          <g className="wbs-water" fill="#4aa3ec">
            <rect x="78" y="84" width="40" height="68" rx="18" />
            <path d="M100 34h24c-4 16-6 34-6 56h-12c0-22-2-40-6-56z" />
            <ellipse cx="112" cy="31" rx="18" ry="6" />
          </g>
          {/* Left alone in the rain it runs over and drips to the ground. */}
          <g className="wbs-overflow" fill="#8cc4f5">
            <path d="M94 30c-3 8-1 20 2 34 1-14 1-24 2-33z" />
            <path d="M130 30c3 8 1 20-2 34-1-14-1-24-2-33z" />
            {OVERFLOW_DROPS.map((drop) => (
              <circle
                key={`${drop.x}-${drop.delay}`}
                className="wbs-overflow-drop"
                cx={drop.x}
                cy={OVERFLOW_TOP}
                r={drop.radius}
                style={{ animationDelay: `${drop.delay}s` }}
              />
            ))}
          </g>
          {/* Snow clogs the bell until one blast sends it off as a ball. */}
          <path
            className="wbs-plug"
            d="M94 31c2-10 10-13 18-13s16 3 18 13c-4 5-12 6-18 6s-14-1-18-6z"
            fill="#fff"
          />
          <circle className="wbs-plop" cx="112" cy="24" r="12" fill="#fff" />
        </>
      );
      break;
    case "trombone":
      shape = (
        <>
          <rect x="84" y="62" width="14" height="4" rx="2" fill="#d9dce0" />
          <rect x="94" y="61" width="34" height="5" rx="2" fill={BRASS} />
          <path
            d="M96 66v24h50V66"
            fill="none"
            stroke="#d9dce0"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path d="M108 66v24" stroke={BRASS_DARK} strokeWidth="3" />
          <g className="wbs-bell">
            <path
              d="M116 63.5c9-1 15-7 22-15v30c-7-8-13-14-22-15z"
              fill={BRASS}
            />
            <ellipse cx="138" cy="63.5" rx="3.5" ry="15" fill={BRASS_DARK} />
          </g>
        </>
      );
      break;
    case "drums":
      shape = (
        <>
          {/* The stands of the cymbal and of the snare drum. */}
          <path
            d="M128 84v118M102 126l-6 78M110 126l6 78"
            fill="none"
            stroke="#1d2531"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {/* The bass drum stands on its side, the skin to the front. */}
          <circle cx="112" cy="180" r="24" fill={DRUM_SHELL} />
          <circle cx="112" cy="180" r="19" fill="#f5f2ea" />
          <path
            d="M112 168l3.5 8 8.5 1-6.5 6 2 8.5-7.5-4.5-7.5 4.5 2-8.5-6.5-6 8.5-1z"
            fill={DRUM_SHELL}
            opacity="0.85"
          />
          {/* The snare drum, with the two sticks on it. */}
          <rect
            x="88"
            y="112"
            width="34"
            height="14"
            rx="3"
            fill={DRUM_SHELL}
          />
          <rect x="88" y="110" width="34" height="5" rx="2.5" fill="#f5f2ea" />
          <path
            d="M90 120h30"
            stroke="#f5f2ea"
            strokeWidth="1.5"
            opacity="0.6"
          />
          <path
            d="M96 100l20 10M92 96l12 13"
            fill="none"
            stroke="#d9b98a"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <ellipse cx="128" cy="84" rx="17" ry="4" fill={BRASS} />
            <ellipse cx="128" cy="83" rx="5" ry="1.6" fill={BRASS_DARK} />
          </g>
        </>
      );
      break;
    case "piano":
      shape = (
        <>
          <path
            d="M100 124l40 80M140 124l-40 80"
            fill="none"
            stroke="#1d2531"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect x="88" y="106" width="62" height="18" rx="3" fill="#1d2531" />
          <rect x="91" y="112" width="56" height="9" rx="1" fill="#fbf8ee" />
          <path
            d="M96 112v9M101 112v9M106 112v9M111 112v9M116 112v9M121 112v9M126 112v9M131 112v9M136 112v9M141 112v9"
            stroke="#1d2531"
            strokeWidth="0.8"
          />
          <path
            d="M98.5 112v5M103.5 112v5M113.5 112v5M118.5 112v5M123.5 112v5M133.5 112v5M138.5 112v5"
            stroke="#1d2531"
            strokeWidth="2.6"
          />
          <g className="wbs-bell">
            <circle cx="95" cy="109" r="1.6" fill="#ef476f" />
          </g>
        </>
      );
      break;
    case "clarinet":
      shape = (
        <>
          <path
            d="M84 64l28 46"
            fill="none"
            stroke="#1b1b1f"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <path
            d="M90 74l4 6.5M98 87l4 6.5M105 98.5l3 5"
            fill="none"
            stroke="#d9dce0"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <path d="M108 110l8-5 8 17-14 8z" fill="#1b1b1f" />
            <path d="M110 130l14-8" stroke="#d9dce0" strokeWidth="2" />
          </g>
        </>
      );
      break;
    case "flute":
      shape = (
        <>
          <rect x="80" y="61" width="62" height="5" rx="2.5" fill="#d9dce0" />
          <rect x="80" y="61" width="8" height="5" rx="2.5" fill="#b7bcc4" />
          <path
            d="M100 63.5h4M108 63.5h4M122 63.5h4M130 63.5h4"
            stroke="#8e949e"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <rect x="136" y="60" width="7" height="7" rx="2" fill="#b7bcc4" />
          </g>
        </>
      );
      break;
    case "guitar":
      shape = (
        <g transform="rotate(-48 88 128)">
          <rect
            x="100"
            y="125"
            width="44"
            height="6"
            rx="2"
            fill={GUITAR_NECK}
          />
          <path d="M142 122h12q4 0 4 4v4q0 4-4 4h-12z" fill={GUITAR_DARK} />
          <path
            d="M146 122v-3M151 122v-3M146 134v3M151 134v3"
            stroke="#d9dce0"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <path
              d="M62 128c0-10 7-16 15-16 6 0 8 3 13 3 4 0 6-5 12-5 3 0 4 3 1 6-3 3-4 6-4 12s1 9 4 12c3 3 2 6-1 6-6 0-8-5-12-5-5 0-7 3-13 3-8 0-15-6-15-16z"
              fill={GUITAR_BODY}
            />
            <rect
              x="80"
              y="121"
              width="4"
              height="14"
              rx="1"
              fill={GUITAR_DARK}
            />
            <rect
              x="89"
              y="121"
              width="4"
              height="14"
              rx="1"
              fill={GUITAR_DARK}
            />
            <rect x="69" y="122" width="3" height="12" rx="1" fill="#d9dce0" />
            <circle cx="72" cy="139" r="1.8" fill="#f5f2ea" />
          </g>
          <path
            d="M70 126.5h74M70 129.5h74"
            stroke="#f5f2ea"
            strokeWidth="0.8"
            opacity="0.8"
          />
        </g>
      );
      break;
    case "saxophone":
      shape = (
        <>
          <path
            d="M84 64q9-1 11 8l6 44q2 12 11 12 9 0 10-12"
            fill="none"
            stroke={BRASS}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M98 82l1 7M100 94l1 7M102 106l1 7"
            stroke={BRASS_DARK}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <path d="M113 116l2-18 16 3-6 17z" fill={BRASS} />
            <ellipse
              cx="123"
              cy="99"
              rx="8.5"
              ry="3"
              fill={BRASS_DARK}
              transform="rotate(10 123 99)"
            />
          </g>
        </>
      );
      break;
    case "horn":
      shape = (
        <>
          <rect x="84" y="62" width="16" height="4" rx="2" fill={BRASS} />
          <circle
            cx="104"
            cy="82"
            r="16"
            fill="none"
            stroke={BRASS}
            strokeWidth="6"
          />
          <circle
            cx="104"
            cy="82"
            r="8"
            fill="none"
            stroke={BRASS_DARK}
            strokeWidth="3"
          />
          <path
            d="M98 70v-8M104 68v-8M110 70v-8"
            stroke={BRASS_DARK}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <g className="wbs-bell">
            <path
              d="M112 72c10-2 18-10 26-20v36c-8-8-16-14-26-16z"
              fill={BRASS}
            />
            <ellipse cx="138" cy="70" rx="4" ry="18" fill={BRASS_DARK} />
          </g>
        </>
      );
      break;
    default:
      shape = (
        <>
          <rect x="84" y="62" width="10" height="4" rx="2" fill="#d9dce0" />
          <rect x="90" y="61" width="32" height="5" rx="2" fill={BRASS} />
          <rect x="96" y="53" width="4" height="9" rx="1" fill={BRASS_DARK} />
          <rect x="103" y="53" width="4" height="9" rx="1" fill={BRASS_DARK} />
          <rect x="110" y="53" width="4" height="9" rx="1" fill={BRASS_DARK} />
          <circle cx="98" cy="52" r="2.4" fill="#f5f2ea" />
          <circle cx="105" cy="52" r="2.4" fill="#f5f2ea" />
          <circle cx="112" cy="52" r="2.4" fill="#f5f2ea" />
          <rect
            x="93"
            y="66"
            width="24"
            height="9"
            rx="4.5"
            fill="none"
            stroke={BRASS_DARK}
            strokeWidth="3"
          />
          <g className="wbs-bell">
            <path
              d="M118 63.5c8-1 13-6 19-13v26c-6-7-11-12-19-13z"
              fill={BRASS}
            />
            <ellipse cx="137" cy="63.5" rx="3" ry="13" fill={BRASS_DARK} />
          </g>
        </>
      );
  }
  return (
    <g
      className="wbs-instrument"
      style={{ "--wbs-put-down": `${PUT_DOWN[kind]}px` } as CSSProperties}
    >
      {shape}
    </g>
  );
}

/** A music stand with a sheet the wind can take - a snowball fells it. */
function Stand(): ReactElement {
  return (
    <g className="wbs-stand">
      <path
        d="M134 124v78M134 190l-12 14M134 190l12 14"
        fill="none"
        stroke="#1d2531"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="116" y="96" width="36" height="30" rx="2" fill="#2b3446" />
      <g className="wbs-sheet">
        <rect x="119" y="92" width="30" height="31" rx="1.5" fill="#fbf8ee" />
        <path
          d="M123 100h22M123 106h22M123 112h22M123 118h14"
          stroke="#27303f"
          strokeWidth="1.2"
          opacity="0.55"
        />
        <circle cx="128" cy="103" r="1.8" fill="#27303f" />
        <circle cx="136" cy="109" r="1.8" fill="#27303f" />
        <circle cx="142" cy="103" r="1.8" fill="#27303f" />
        {/* In the game, pegs hold the sheet against the wind. */}
        <path
          className="wbs-pegs"
          d="M125 88v9M143 88v9"
          stroke="#c9962c"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        {/* The rain soaks the sheet from below. */}
        <path
          className="wbs-soak"
          d="M119 104q8-5 15 0t15-2v19.5q0 1.5-1.5 1.5h-27q-1.5 0-1.5-1.5z"
          fill="#7f9cc0"
        />
      </g>
      <g className="wbs-drips">
        <ellipse className="wbs-drip" cx="117" cy="131" rx="1.6" ry="3" />
        <ellipse className="wbs-drip" cx="151" cy="131" rx="1.6" ry="3" />
      </g>
      <rect x="114" y="123" width="40" height="5" rx="2" fill="#1d2531" />
      <path
        className="wbs-snow"
        d="M117 94q3-7 8-3 4-6 9-2 5-5 9 0 5-2 8 5z"
        fill="#fff"
      />
      <path
        className="wbs-icicle"
        d="M117 128l1.5 9 1.5-9zM126 128l1.5 16 1.5-16zM138 128l1.5 8 1.5-8zM147 128l1.5 12 1.5-12z"
        fill={ICE}
      />
    </g>
  );
}

/** The block of ice a player freezes into in hard frost. */
function IceBlock(): ReactElement {
  return (
    <g className="wbs-ice">
      <path
        d="M30 -4l96-6 24 14 2 196-18 8H26l-8-10z"
        fill="#bfe3ff"
        opacity="0.6"
        stroke="#f2faff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M126 -10l-4 16 28-2M122 6l4 202"
        fill="none"
        stroke="#f2faff"
        strokeWidth="2"
        opacity="0.7"
      />
      <path
        d="M36 14l-6 52M46 10l-3 22M104 150l10-34M96 176l6-16"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.75"
      />
    </g>
  );
}

function Mug(): ReactElement {
  return (
    <g className="wbs-mug">
      <rect x="8" y="184" width="16" height="18" rx="3" fill="#b4431f" />
      <path
        d="M24 188c7 0 7 10 0 10"
        fill="none"
        stroke="#b4431f"
        strokeWidth="3"
      />
      <path
        className="wbs-steam"
        d="M13 180c-3-4 3-6 0-10M19 180c-3-4 3-6 0-10"
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  );
}
