/**
 * The snowball fight: what a snowball thrown at a player hits and what
 * that does to them.
 *
 * @module
 */

/** What a snowball can hit. */
export type HitZone = "head" | "instrument" | "stand" | "body" | "miss";

/**
 * What snowballs have done to one player. The times are moments in
 * milliseconds until which something lasts - in the past means over.
 */
export type Pelted = {
  /** Lies in the snow until then. */
  down: number;
  /** Flinches until then. */
  flinch: number;
  /** Has no hat until then. */
  hatless: number;
  /** The stand lies in the snow, and the sheet is gone, until then. */
  sheetless: number;
  /** Is busy making a snowball to throw back until then. */
  forming: number;
  /** Hits taken since the last snowball thrown back. */
  hits: number;
};

/** What one snowball does. */
export type Strike = {
  player: Pelted;
  /** How long the player makes no sound, in seconds. */
  mute: number;
  /** The player has had enough and throws one back. */
  revenge: boolean;
};

/** How a snowball thrown back by a player ends up. */
export type Aim = "hit" | "miss" | "fumble";

/** From this level of alcohol on a player misses the viewer, in per mille. */
const MISS_FROM = 1;
/** From this level on the ball just drops, and the player after it. */
const FUMBLE_FROM = 2.3;

/** A player nobody has thrown at. */
export const UNHARMED: Pelted = {
  down: 0,
  flinch: 0,
  hatless: 0,
  sheetless: 0,
  forming: 0,
  hits: 0,
};

const MILLISECONDS = 1000;
/** How long the effects of a hit last, in seconds. */
export const DOWN_SECONDS = 3.5;
export const HAT_SECONDS = 3;
export const SHEET_SECONDS = 2.5;
export const FLINCH_SECONDS = 0.4;
/** How long a player takes to put the instrument down and make a ball. */
export const FORM_SECONDS = 1.8;
/** A ball in the bell stops the tone for a moment. */
const MUFFLED_SECONDS = 0.9;
/** After this many hits a player throws a snowball back. */
const REVENGE_AFTER = 3;

/**
 * The parts of a figure, in the units of its drawing (see
 * components/wbs/player-figure.tsx), each as a box. The first box a point
 * lies in decides - the stand comes first because it overlaps the rest.
 */
const BOXES: readonly {
  zone: HitZone;
  left: number;
  right: number;
  top: number;
  bottom: number;
}[] = [
  { zone: "stand", left: 112, right: 156, top: 88, bottom: 130 },
  { zone: "stand", left: 118, right: 150, top: 130, bottom: 208 },
  { zone: "head", left: 30, right: 96, top: -8, bottom: 78 },
  { zone: "instrument", left: 84, right: 150, top: 24, bottom: 152 },
  { zone: "body", left: 24, right: 100, top: 78, bottom: 206 },
];

/**
 * Tells what a snowball hits.
 *
 * @param x - where it lands, in the units of the drawing of a figure
 * @param y - the same, from the top down
 * @returns the part of the figure, or "miss"
 */
export function hitZone(x: number, y: number): HitZone {
  const box = BOXES.find(
    (candidate) =>
      candidate.left <= x &&
      x <= candidate.right &&
      candidate.top <= y &&
      y <= candidate.bottom,
  );
  return box?.zone ?? "miss";
}

/**
 * Tells how well a player throws back after some mulled wine.
 *
 * @param alcohol - blood alcohol in per mille
 * @returns a hit when sober, a miss when tipsy, and when drunk the ball
 *   just slips out of the hand
 */
export function aimWith(alcohol: number): Aim {
  let aim: Aim = "hit";
  if (alcohol >= FUMBLE_FROM) {
    aim = "fumble";
  } else if (alcohol >= MISS_FROM) {
    aim = "miss";
  }
  return aim;
}

/**
 * Knocks a player over, whatever they were doing.
 *
 * @param player - the player before
 * @param now - the moment, in milliseconds
 * @returns the player lying in the snow for a while
 */
export function topple(player: Pelted, now: number): Pelted {
  return { ...player, down: now + DOWN_SECONDS * MILLISECONDS };
}

/**
 * Lets a snowball land on a player.
 *
 * @param player - what earlier snowballs have done to the player
 * @param zone - what this one hits
 * @param now - the moment of the hit, in milliseconds
 * @returns the player afterwards, how long they are silent and whether
 *   they throw one back - nothing changes for a miss, and a player who is
 *   down or busy making a snowball only loses the music stand
 */
export function strike(player: Pelted, zone: HitZone, now: number): Strike {
  let result: Strike = { player, mute: 0, revenge: false };
  const busyUntil = Math.max(player.down, player.forming);
  if (zone === "stand" && busyUntil > now) {
    // The stand falls all the same - its player just does not notice yet.
    result = {
      player: { ...player, sheetless: now + SHEET_SECONDS * MILLISECONDS },
      mute: Math.max(SHEET_SECONDS, (busyUntil - now) / MILLISECONDS),
      revenge: false,
    };
  } else if (zone !== "miss" && busyUntil <= now) {
    const revenge = player.hits + 1 >= REVENGE_AFTER;
    const hit: Pelted = {
      ...player,
      flinch: now + FLINCH_SECONDS * MILLISECONDS,
      hits: revenge ? 0 : player.hits + 1,
    };
    switch (zone) {
      case "head":
        result = {
          player: { ...hit, hatless: now + HAT_SECONDS * MILLISECONDS },
          mute: 0,
          revenge,
        };
        break;
      case "stand":
        result = {
          player: { ...hit, sheetless: now + SHEET_SECONDS * MILLISECONDS },
          mute: SHEET_SECONDS,
          revenge,
        };
        break;
      case "instrument":
        result = { player: hit, mute: MUFFLED_SECONDS, revenge };
        break;
      default:
        result = {
          player: { ...hit, down: now + DOWN_SECONDS * MILLISECONDS },
          mute: DOWN_SECONDS,
          revenge,
        };
    }
  }
  return result;
}
