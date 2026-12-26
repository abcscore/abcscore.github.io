/**
 * What stands behind the group: a Christmas tree and two market stalls.
 *
 * @module
 */
import type { ReactElement } from "react";

/** A market stall, by where it stands and how it is painted. */
type Stall = {
  x: number;
  stripe: string;
  sign: string;
  /** The class of the snow on its roof, which slides off on its own side. */
  snow: string;
};

/** A light or bauble on the tree. */
type Bauble = { x: number; y: number; color: string };

const STALLS: Stall[] = [
  {
    x: 20,
    stripe: "#b23a30",
    sign: "Glühwein",
    snow: "wbs-roof-snow wbs-roof-left",
  },
  {
    x: 560,
    stripe: "#2f7a55",
    sign: "Bratwurst",
    snow: "wbs-roof-snow wbs-roof-right",
  },
];
/** The coloured stripes of a roof, which narrows towards the top. */
const STRIPES = [
  "0,160 30,112 50,112 27.5,160",
  "55,160 70,112 90,112 82.5,160",
  "110,160 110,112 130,112 137.5,160",
  "165,160 150,112 170,112 192.5,160",
];
/** Where the lamps hang under the roof of a stall. */
const LAMPS = [{ x: 45 }, { x: 110 }, { x: 175 }];
/** Lower corner points of the tiers of the tree, from the top down. */
const TIERS = [
  "400,52 352,140 448,140",
  "400,100 332,215 468,215",
  "400,160 312,300 488,300",
];
const SNOW_CAPS = [
  "M400 52 387 76Q393 71 400 78 407 71 413 76Z",
  "M400 100 383 128Q391 122 400 130 409 122 417 128Z",
  "M400 160 380 192Q390 185 400 194 410 185 420 192Z",
];
const BAUBLES: Bauble[] = [
  { x: 388, y: 112, color: "#ffd166" },
  { x: 418, y: 128, color: "#ef476f" },
  { x: 366, y: 176, color: "#8ecae6" },
  { x: 404, y: 190, color: "#ffd166" },
  { x: 440, y: 200, color: "#06d6a0" },
  { x: 346, y: 258, color: "#ef476f" },
  { x: 384, y: 274, color: "#06d6a0" },
  { x: 424, y: 256, color: "#8ecae6" },
  { x: 458, y: 282, color: "#ffd166" },
];
const TWINKLE_STAGGER = 0.31;

/**
 * The stars in the sky: how many, how they are scattered over the width
 * and the upper part of the picture, and how small and large they are.
 */
const STAR_FIELD = {
  count: 46,
  width: 800,
  height: 230,
  stepX: 137.5,
  stepY: 61.8,
  top: 6,
  smallest: 0.8,
  sizes: 3,
  grow: 0.45,
};

/**
 * The shooting stars: where each one lights up, whether it falls to the
 * left, and how long it waits between two falls, in seconds. The waits
 * share no common measure, so the sky never repeats itself noticeably.
 */
const METEORS = [
  { x: 110, y: 34, leftward: false, every: 23, offset: 17 },
  { x: 705, y: 22, leftward: true, every: 37, offset: 9 },
  { x: 285, y: 14, leftward: false, every: 53, offset: 31 },
];

/** The market behind the players - a picture only, without any meaning. */
export function MarketBackdrop(): ReactElement {
  return (
    <svg
      viewBox="0 0 800 400"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 size-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="wbs-halo">
          <stop offset="0" stopColor="#fff6c9" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="#ffe08a" stopOpacity="0.4" />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        {/* Cuts the dark side out of the moon and leaves a sickle. */}
        <linearGradient
          id="wbs-trail"
          gradientUnits="userSpaceOnUse"
          x1="-52"
          y1="-21"
          x2="0"
          y2="0"
        >
          <stop offset="0" stopColor="#fffbe6" stopOpacity="0" />
          <stop offset="1" stopColor="#fffbe6" />
        </linearGradient>
        <mask id="wbs-sickle">
          <rect width="800" height="400" fill="#fff" />
          <circle cx="578" cy="73" r="22" fill="#000" />
        </mask>
      </defs>

      {/* The night sky: stars and the sickle of the moon between tree and stall. */}
      {Array.from({ length: STAR_FIELD.count }, (_, index) => (
        <circle
          key={index}
          cx={(index * STAR_FIELD.stepX) % STAR_FIELD.width}
          cy={STAR_FIELD.top + ((index * STAR_FIELD.stepY) % STAR_FIELD.height)}
          r={STAR_FIELD.smallest + (index % STAR_FIELD.sizes) * STAR_FIELD.grow}
          fill="#fffbe6"
        />
      ))}
      {/* Now and then a shooting star crosses the sky. */}
      {METEORS.map((meteor) => (
        <g
          key={meteor.every}
          transform={`translate(${meteor.x} ${meteor.y})${meteor.leftward ? " scale(-1 1)" : ""}`}
        >
          <g
            className="wbs-meteor"
            style={{
              animationDuration: `${meteor.every}s`,
              animationDelay: `${-meteor.offset}s`,
            }}
          >
            <path
              d="M-52-21L0 0"
              stroke="url(#wbs-trail)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <circle r="1.7" fill="#fff" />
          </g>
        </g>
      ))}
      <circle cx="566" cy="80" r="25" fill="#fff8d8" mask="url(#wbs-sickle)" />

      <g className="wbs-tree">
        <rect x="390" y="296" width="20" height="60" fill="#4a3424" />
        {TIERS.map((points) => (
          <polygon key={points} points={points} fill="#1f5a3f" />
        ))}
        {SNOW_CAPS.map((path) => (
          <path key={path} d={path} fill="#eef3fa" opacity="0.9" />
        ))}
        {BAUBLES.map((bauble, index) => (
          <circle
            key={index}
            className="wbs-light"
            cx={bauble.x}
            cy={bauble.y}
            r="5"
            fill={bauble.color}
            style={{ animationDelay: `${-index * TWINKLE_STAGGER}s` }}
          />
        ))}
        <circle
          className="wbs-glow"
          cx="400"
          cy="52"
          r="46"
          fill="url(#wbs-halo)"
        />
        <path
          className="wbs-star"
          d="M400 28 406 44 423 45 410 56 414 73 400 63 386 73 390 56 377 45 394 44Z"
          fill="#ffe48a"
        />
      </g>

      {STALLS.map((stall) => (
        <g key={stall.x} transform={`translate(${stall.x} 0)`}>
          <rect x="14" y="160" width="192" height="200" fill="#5b3d28" />
          <rect x="26" y="176" width="168" height="74" fill="#ffcf7a" />
          <rect
            x="26"
            y="176"
            width="168"
            height="74"
            fill="#ff9d3c"
            opacity="0.35"
          />
          <rect x="14" y="250" width="192" height="12" fill="#7a5436" />
          <rect x="52" y="76" width="116" height="32" rx="4" fill="#f3e6c8" />
          <text
            x="110"
            y="99"
            textAnchor="middle"
            className="wbs-festive"
            fontSize="20"
            fontWeight="700"
            fill="#4a3424"
          >
            {stall.sign}
          </text>
          <polygon points="0,160 30,112 190,112 220,160" fill="#f6efe2" />
          {STRIPES.map((points) => (
            <polygon key={points} points={points} fill={stall.stripe} />
          ))}
          <path d="M24 116Q60 96 110 104T196 116L190 112H30Z" fill="#eef3fa" />
          <path
            className="wbs-awning"
            d="M0 160q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0q13.75 16 27.5 0Z"
            fill="#f6efe2"
          />
          {LAMPS.map((lamp) => (
            <circle
              key={lamp.x}
              cx={lamp.x}
              cy="186"
              r="5"
              fill="#fff3c4"
              opacity="0.95"
            />
          ))}
        </g>
      ))}
      {/* Dusk over everything, so the players stand out in front of it. */}
      <rect width="800" height="400" fill="#0d1b33" opacity="0.28" />
      {/* In heavy snowfall the snow piles up on the roofs - and slides. */}
      {STALLS.map((stall) => (
        <path
          key={stall.x}
          className={stall.snow}
          transform={`translate(${stall.x} 0)`}
          d="M30 112Q60 99 110 104T190 112L216 152Q192 170 165 154 138 172 110 156 82 172 55 154 28 170 4 152Z"
          fill="#f4f8fd"
        />
      ))}
    </svg>
  );
}
