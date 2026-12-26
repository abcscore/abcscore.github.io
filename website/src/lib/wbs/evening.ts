/**
 * The game of the simulator: an evening on the market. Trouble comes up by
 * itself - wind, snow, cold, mulled wine - and the user has to do something
 * about it, or the audience leaves and the hat stays empty.
 *
 * @module
 */
import type { Conditions } from "./performance";
import { applauseFor, DEFAULT_CONDITIONS } from "./performance";

/** What can go wrong during an evening. */
export type Trouble = "wind" | "snow" | "cold" | "wine";

/** All kinds of trouble, in the order their remedies are shown. */
export const TROUBLES: readonly Trouble[] = ["wind", "snow", "cold", "wine"];

/** The state of an evening at one moment. */
export type Evening = {
  /** How many tunes were played through, from 0. */
  round: number;
  /** How long the group has played this evening, in seconds. */
  clock: number;
  /** The coins in the hat - whole ones are shown. */
  coins: number;
  /** Share of the audience that is still there, from 0 to 1. */
  crowd: number;
  /** The trouble the group is in right now. */
  active: readonly Trouble[];
  /** Trouble that is announced, and when on the clock it strikes. */
  looming: { trouble: Trouble; at: number } | null;
  /** When on the clock the next trouble is announced. */
  nextAt: number;
  /** From when on the clock the remedy for each trouble can be used. */
  ready: Record<Trouble, number>;
  /** Whether the evening has ended. */
  over: boolean;
};

/** How long trouble is announced before it strikes, in seconds. */
export const WARNING_SECONDS = 3;
/** How long a remedy needs before it can be used again, in seconds. */
export const COOLDOWN_SECONDS = 9;

/** What using the remedy for each trouble costs, in coins from the hat. */
export const REMEDY_COST: Record<Trouble, number> = {
  wind: 2,
  snow: 3,
  cold: 4,
  wine: 3,
};

/** What the shop can improve about an evening. */
export type Perks = {
  /** How long each remedy needs before it can be used again, in seconds. */
  pause: Record<Trouble, number>;
  /** Factor on the coins that drop into the hat. */
  coins: number;
  /** How much more patient the audience is - it leaves that much slower. */
  loyalty: number;
  /** How long trouble is announced before it strikes, in seconds. */
  warning: number;
};

/** An evening without anything from the shop. */
export const PLAIN_PERKS: Perks = {
  pause: {
    wind: COOLDOWN_SECONDS,
    snow: COOLDOWN_SECONDS,
    cold: COOLDOWN_SECONDS,
    wine: COOLDOWN_SECONDS,
  },
  coins: 1,
  loyalty: 1,
  warning: WARNING_SECONDS,
};

/** The change in the hat at the start: enough for a first remedy. */
export const STARTING_COINS = 4;
/** When the first trouble is announced, in seconds. */
const FIRST_AFTER = 5;
/** Seconds of peace after trouble struck: fewer with every round. */
const PEACE = { longest: 12, lessPerRound: 2, shortest: 3.5 };
/** How bad trouble is, from 0 to 1: worse with every round. */
const SEVERITY = { first: 0.45, morePerRound: 0.14 };
/** Coins per second from a full, delighted audience. */
const COINS_PER_SECOND = 0.5;
/**
 * How fast the audience leaves: this share per second and trouble, times
 * how far the liking is below their patience.
 */
const LEAVING = { perTrouble: 0.03, patience: 1.25 };
/** Share of the audience that comes back per second of peace. */
const RETURNING = 0.02;

/** A calm evening is just cold enough for snow, in degrees Celsius. */
const CALM_TEMPERATURE = 1;
/** A cold snap: this cold at least, and so much colder at the worst. */
const COLD_SNAP = { mildest: -6, range: 14 };
/** A round of mulled wine: this level at least, and so much more. */
const WINE_ROUND = { least: 0.9, range: 2.1 };

/**
 * A new evening: everybody is there, all is calm, and the hat holds only
 * a little change.
 *
 * @returns the evening before the first note
 */
export function newEvening(): Evening {
  return {
    round: 0,
    clock: 0,
    coins: STARTING_COINS,
    crowd: 1,
    active: [],
    looming: null,
    nextAt: FIRST_AFTER,
    ready: { wind: 0, snow: 0, cold: 0, wine: 0 },
    over: false,
  };
}

/**
 * The conditions the group plays under at a moment of an evening.
 *
 * @param evening - the evening
 * @returns a well practised, sober group in calm weather - except for the
 *   trouble it is in
 */
export function conditionsOf(evening: Evening): Conditions {
  const severity = clamp(
    SEVERITY.first + evening.round * SEVERITY.morePerRound,
  );
  const troubled = (trouble: Trouble): boolean =>
    evening.active.includes(trouble);
  return {
    ...DEFAULT_CONDITIONS,
    temperature: troubled("cold")
      ? COLD_SNAP.mildest - severity * COLD_SNAP.range
      : CALM_TEMPERATURE,
    precipitation: troubled("snow") ? severity : 0,
    wind: troubled("wind") ? severity : 0,
    alcohol: troubled("wine")
      ? WINE_ROUND.least + severity * WINE_ROUND.range
      : 0,
  };
}

/**
 * Lets time pass while the group plays: coins drop into the hat, listeners
 * leave or come back, trouble is announced and strikes.
 *
 * @param evening - the evening so far
 * @param seconds - how much time passes
 * @param random - random numbers from 0 to 1, to pick the next trouble
 * @param perks - what the shop has improved
 * @returns the evening afterwards - unchanged once it is over
 */
export function advance(
  evening: Evening,
  seconds: number,
  random: () => number,
  perks: Perks = PLAIN_PERKS,
): Evening {
  let next = evening;
  if (!evening.over) {
    const clock = evening.clock + seconds;
    const liking = applauseFor(conditionsOf(evening));
    const leaving =
      (LEAVING.perTrouble *
        evening.active.length *
        (LEAVING.patience - liking)) /
      perks.loyalty;
    const crowd = clamp(
      evening.crowd +
        seconds * (evening.active.length > 0 ? -leaving : RETURNING),
    );
    let { active, looming, nextAt } = evening;
    if (looming && clock >= looming.at) {
      active = [...active, looming.trouble];
      looming = null;
      nextAt = clock + peaceIn(evening.round);
    } else if (!looming && clock >= nextAt) {
      const calm = TROUBLES.filter((trouble) => !active.includes(trouble));
      looming =
        calm.length > 0
          ? {
              trouble: calm[Math.floor(random() * calm.length) % calm.length],
              at: clock + perks.warning,
            }
          : null;
    }
    next = {
      ...evening,
      clock,
      coins:
        evening.coins +
        seconds * COINS_PER_SECOND * perks.coins * liking * crowd,
      crowd,
      active,
      looming,
      nextAt,
      over: crowd <= 0,
    };
  }
  return next;
}

/**
 * Uses the remedy for a kind of trouble: it ends that trouble, or keeps it
 * from striking while it is only announced. That costs coins from the hat,
 * whether the remedy was needed or not.
 *
 * @param evening - the evening so far
 * @param trouble - what the remedy is for
 * @param perks - what the shop has improved
 * @returns the evening afterwards - unchanged while the remedy is not ready
 *   or the hat does not hold its price
 */
export function counter(
  evening: Evening,
  trouble: Trouble,
  perks: Perks = PLAIN_PERKS,
): Evening {
  let next = evening;
  if (
    !evening.over &&
    readyIn(evening, trouble) <= 0 &&
    evening.coins >= REMEDY_COST[trouble]
  ) {
    const averted = evening.looming?.trouble === trouble;
    next = {
      ...evening,
      coins: evening.coins - REMEDY_COST[trouble],
      active: evening.active.filter((other) => other !== trouble),
      looming: averted ? null : evening.looming,
      nextAt: averted ? evening.clock + peaceIn(evening.round) : evening.nextAt,
      ready: {
        ...evening.ready,
        [trouble]: evening.clock + perks.pause[trouble],
      },
    };
  }
  return next;
}

/**
 * Gets rid of trouble without using its remedy - e.g. by chasing the
 * mulled wine vendor away: it ends that trouble, or keeps it from striking.
 *
 * @param evening - the evening so far
 * @param trouble - the trouble to get rid of
 * @returns the evening afterwards - unchanged if that trouble is neither
 *   announced nor there
 */
export function avert(evening: Evening, trouble: Trouble): Evening {
  const announced = evening.looming?.trouble === trouble;
  const there = evening.active.includes(trouble);
  return !evening.over && (announced || there)
    ? {
        ...evening,
        active: there
          ? evening.active.filter((other) => other !== trouble)
          : evening.active,
        looming: announced ? null : evening.looming,
        nextAt: announced
          ? evening.clock + peaceIn(evening.round)
          : evening.nextAt,
      }
    : evening;
}

/**
 * How long the remedy for a kind of trouble still needs.
 *
 * @param evening - the evening
 * @param trouble - what the remedy is for
 * @returns the seconds until it can be used - 0 if it is ready
 */
export function readyIn(evening: Evening, trouble: Trouble): number {
  return Math.max(0, evening.ready[trouble] - evening.clock);
}

/**
 * A tune is over and the next one follows: everything gets harder.
 *
 * @param evening - the evening so far
 * @returns the evening at the start of the next round
 */
export function nextRound(evening: Evening): Evening {
  return { ...evening, round: evening.round + 1 };
}

/**
 * Ends the evening, e.g. because the user packs up.
 *
 * @param evening - the evening so far
 * @returns the evening, over
 */
export function finish(evening: Evening): Evening {
  return { ...evening, looming: null, over: true };
}

/** How long the peace lasts after trouble struck in a round. */
function peaceIn(round: number): number {
  return Math.max(PEACE.shortest, PEACE.longest - round * PEACE.lessPerRound);
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
