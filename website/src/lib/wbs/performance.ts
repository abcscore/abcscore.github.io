/**
 * How a brass group really plays a carol on a Christmas market: the notes of
 * the score, bent by cold fingers, mulled wine and too little practice.
 *
 * @module
 */
import type { Random } from "./seeded-random";
import { spread } from "./seeded-random";

/** A note as the score has it. Times are in whole notes. */
export type ScoreNote = {
  pitch: number;
  start: number;
  end: number;
  /** Loudness from 0 to 127. */
  volume: number;
};

/** What went wrong with a note. */
export type Flaw = "none" | "wrong" | "crack" | "hiccup" | "spout" | "plop";

/** A note as it is actually played. */
export type PlayedNote<T extends ScoreNote> = T & {
  /** How far the pitch is off, in hundredths of a semitone. */
  cents: number;
  flaw: Flaw;
};

/** Everything the user can set about the group and the weather. */
export type Conditions = {
  /** How hard the players blow, from 0 to 1. */
  pressure: number;
  /** How well the notes were practised, from 0 to 1. */
  practice: number;
  /** Blood alcohol in per mille. */
  alcohol: number;
  /** Air temperature in degrees Celsius. */
  temperature: number;
  /** Rain or snow, from 0 to 1. */
  precipitation: number;
  /** Wind, from 0 to 1. */
  wind: number;
  /** How reliably each voice hits the pitch, from 0 to 1. */
  intonation: readonly number[];
};

/** What a decent group on a mild evening starts with. */
export const DEFAULT_CONDITIONS: Conditions = {
  pressure: 0.6,
  practice: 1,
  alcohol: 0,
  temperature: 5,
  precipitation: 0,
  wind: 0,
  intonation: [],
};

/** Intonation of a voice the user has not set. */
export const DEFAULT_INTONATION = 1;

/**
 * The conditions on the way from one setting to another.
 *
 * @remarks
 * Only the weather takes its time. What the players do themselves -
 * pressure, practice, wine and intonation - is there at once.
 *
 * @param from - the conditions the change started from
 * @param to - the conditions that were set
 * @param share - how far the weather has come, from 0 (not at all) to 1
 * @returns the new conditions with the weather that far between the two
 */
export function blendConditions(
  from: Conditions,
  to: Conditions,
  share: number,
): Conditions {
  const mix = (start: number, end: number): number =>
    start + (end - start) * clamp(share);
  return {
    ...to,
    temperature: mix(from.temperature, to.temperature),
    precipitation: mix(from.precipitation, to.precipitation),
    wind: mix(from.wind, to.wind),
  };
}

/** Highest alcohol level the simulator knows, in per mille. */
export const MAX_ALCOHOL = 3;

const SEMITONE = 100;
const OCTAVE = 1200;
const FIFTH = 700;
const MAX_VOLUME = 127;
/** Steps the pitch and loudness are rounded to - fewer distinct sounds. */
const CENT_STEP = 5;
const VOLUME_STEP = 4;

/** Below this the instruments go flat, in degrees Celsius. */
const COLD_BELOW = 5;
/** Flatness per degree below that, in cents, for the coldest instrument. */
const CENTS_PER_DEGREE = 2.5;
/** Below this the valves start to freeze, in degrees Celsius. */
const FREEZE_BELOW = -8;
const FREEZE_RANGE = 12;
/** How often a frozen valve sticks at the start and at the end of a tune. */
const FREEZE_CHANCE = { early: 0.04, late: 0.85 };
/** Coldest temperature the simulator knows. */
const COLDEST = -20;
/** Below this ice grows on the players, in degrees Celsius. */
const FROST_BELOW = -2;
/** Share of the tune after which the frost has done all it can. */
const FROST_FULL_AT = 0.8;
/** Below this a player can freeze solid, in degrees Celsius. */
const BLOCK_BELOW = -12;
/** How long a player stays a block of ice, in whole notes. */
export const FROZEN_FOR = 2.5;
/** How often the frost is asked whether it takes a player, in whole notes. */
const BLOCK_STEP = 0.5;
const BLOCK_CHANCE = 0.3;

/** Above this pressure the tone goes sharp and cracks. */
export const OVERBLOW_FROM = 0.75;
const OVERBLOW_CENTS = 120;
const OVERBLOW_CRACKS = 0.5;
/** Below this pressure the tone sags and notes fail. */
const WEAK_BELOW = 0.3;
const WEAK_CENTS = 150;
const WEAK_DROPS = 1.2;
const QUIET = 0.35;
const LOUD_RANGE = 0.9;

/**
 * How much of the wine and of the missing practice is heard in the music:
 * the sliders at their worst sound like half of that.
 */
const SOUND_SHARE = 0.5;
/** Share of wrong notes per missing practice that is heard. */
const WRONG_NOTES = 0.4;
const WRONG_NOTES_PER_MILLE = 0.04;
const CRACKS_UNPRACTISED = 0.045;
const CRACKS_COLD = 0.04;
const CRACK_LENGTH = 0.6;

const DRUNK_CENTS = 20;
/** How far a tipsy player sits beside the pitch all the time, per mille. */
const DRUNK_DETUNE = 9;
/** How far behind the others a drunk player drags along, in whole notes. */
const DRUNK_LAG = 0.07;
/** How much longer a drunk player lets the notes hang - they smear. */
const DRUNK_SMEAR = 0.6;
/** A hiccup now and then turns a note into a yelp. */
const DRUNK_HICCUPS = 0.07;
/** How unevenly loud each note of a drunk player comes out... */
const DRUNK_UNEVEN = 0.3;
/** ...and how far the loudness of the whole voice lurches up and down. */
const DRUNK_LURCH = 0.3;
const LURCH_PERIOD = 1.3;
/** From this level on a mug stands at the feet, to drink from. */
export const SIP_FROM = 0.3;
/** How long a sip from the mug keeps a player from playing, in whole notes. */
export const SIP_FOR = 0.75;
const SIP_CHANCE = 0.14;
/** From this level on a player can fall over, in per mille. */
const TUMBLE_FROM = 2.3;
/** How long a player who fell over lies in the snow, in whole notes. */
export const TUMBLE_FOR = 2;
const TUMBLE_CHANCE = 0.12;
/** How often the wine is asked whether somebody sips or falls. */
const WINE_STEP = 0.5;
/**
 * The tempo of a tipsy group sways: a little for all together, much more
 * for every player alone - each with a wave of another length, between
 * these shares of {@link SWAY_PERIOD}.
 */
const SHARED_SWAY = 0.05;
const OWN_SWAY = 0.15;
const OWN_PERIOD = { shortest: 0.8, range: 0.9 };
const DRUNK_FROM = 2;
const DRUNK_DROPS = 0.15;
const DRUNK_LOUDER = 0.08;
/** Length of one wave of the swaying tempo, in whole notes. */
const SWAY_PERIOD = 2;
/** Largest tempo sway - small enough that time never runs backwards. */
const MAX_SWAY = 0.2;

/** How unsteady the timing gets, in whole notes. */
const TIMING_BASE = 0.003;
const TIMING_UNPRACTISED = 0.03;
const TIMING_PER_MILLE = 0.015;
const TIMING_COLD = 0.02;
const LATE_COLD = 0.012;
/** How much later stiff fingers come in by the end of a frosty tune. */
const LATE_FROST = 0.1;
const SHORTEST_NOTE = 0.02;

/** How long a player is without the sheet the wind took, in whole notes. */
export const SHEET_GONE = 1.5;
/** How long a player is without the hat the wind took, in whole notes. */
export const HAT_GONE = 3;
/** How often the wind is asked whether it takes something, in whole notes. */
const WIND_STEP = 0.25;
/** Gusts from this strength on take sheets, and how eagerly. */
const SHEET_FROM = 0.3;
const SHEET_CHANCE = 0.35;
/** Only stronger gusts take hats, and less eagerly. */
const HAT_FROM = 0.5;
const HAT_CHANCE = 0.5;
const GUST_DEPTH = 0.7;
/** Length of the main wave of the gusts, in whole notes. */
const GUST_PERIOD = 1.7;
/** A second, faster wave makes the gusts irregular. */
const GUST_RIPPLE = 2.3;
const GUST_MAIN = 0.4;
const GUST_SIDE = 0.25;

/** At and above this temperature the precipitation falls as rain. */
export const RAIN_FROM = 3;
/** Least precipitation that fills the tuba. */
const SPOUT_FROM = 0.05;
/** Whole notes the heaviest rain takes to fill the tuba, roughly. */
const SPOUT_EVERY = 16;
const SPOUT_SLOWDOWN = 0.25;
const SPOUT_EARLIEST = 0.6;
const SPOUT_VARIES = 0.8;
const SPOUT_LENGTH = 0.25;
const RAIN_DAMPING = 0.2;

/** Least rain that soaks the sheets and leaves puddles. */
const WET_FROM = 0.15;
/** Below this liking the audience boos and throws tomatoes, not claps. */
export const BOO_BELOW = 0.35;
/**
 * How much the audience minds wine, overblowing and frozen valves - and
 * standing in a storm or in rain and snow itself.
 */
const TROUBLE = { wine: 1.1, pressure: 0.6, frost: 0.8, wind: 0.6, wet: 0.5 };

/** Least snowfall that piles up, clogs the tuba and slides off the roofs. */
const SNOW_FROM = 0.3;
/** Share of the tune after which the snow lies as deep as it gets. */
const SNOW_FULL_AT = 0.8;
/** Whole notes between two snowballs out of the tuba in the heaviest snow. */
const PLOP_EVERY = 4;
/** How long snow muffles the tuba before it is blown out, in whole notes. */
export const PLOP_CLOG = 1.5;
const CLOG_VOLUME = 0.3;
/** How long the snowball is in the air before it hits, in whole notes. */
export const PLOP_FLIGHT = 0.25;
/** How long a player stays under the snow of a roof, in whole notes. */
export const BURIED_FOR = 1.5;
/** How often a roof is asked whether its snow slides, in whole notes. */
const SLIDE_STEP = 0.5;
const SLIDE_CHANCE = 0.25;
/** One in this many players at each end of the row stands under a roof. */
const ROOF_SHARE = 3;
const RAIN_DROPS = 0.03;
const UNEVEN_VOLUME = 0.25;
const WARMEST_FACTOR = 0.4;
/** A coin toss, and the middle of a wave. */
const HALF = 0.5;

/** Something that happens to one player: a gust takes a hat, frost a man. */
export type Incident = {
  /** Index of the voice of the player. */
  voice: number;
  /** When it starts, in whole notes of the score. */
  time: number;
};

/** What the weather does during one performance. */
export type Weather = {
  /** Where in their wave the gusts start. */
  gustPhase: number;
  /** When the tuba has to be blown empty, in whole notes of the score. */
  spouts: readonly number[];
  /** Index of the voice with the tuba, or -1 without one. */
  spoutVoice: number;
  /** The sheets of music a gust blows off the stands. */
  sheets: readonly Incident[];
  /** The hats a gust blows off the heads. */
  hats: readonly Incident[];
  /** The players who freeze into a block of ice for a while. */
  freezes: readonly Incident[];
  /**
   * When the tuba blows out the snow that clogs it, and whom the snowball
   * hits - voice -1 if there is nobody else.
   */
  plops: readonly Incident[];
  /** The players the snow of a stall roof comes down on. */
  avalanches: readonly Incident[];
  /** The players who stop for a sip from their mug of mulled wine. */
  sips: readonly Incident[];
  /** The players who have had so much that they fall over. */
  tumbles: readonly Incident[];
};

/**
 * Decides the weather of a performance ahead of time.
 *
 * @param conditions - the state of the players and the weather
 * @param total - length of the tune in whole notes
 * @param spoutVoice - index of the voice with the tuba, or -1 without one
 * @param random - where the weather comes from; same source, same weather
 * @param voices - number of players the wind and the frost can get at
 * @returns the gusts, what they take, who freezes, and the tuba's blasts
 */
export function forecast(
  conditions: Conditions,
  total: number,
  spoutVoice: number,
  random: Random,
  voices = 0,
): Weather {
  const gustPhase = random() * 2 * Math.PI;
  const spouts: number[] = [];
  const every = fillTime(conditions);
  if (every > 0 && spoutVoice >= 0) {
    // The tuba starts with what the rain has left in it so far.
    let time = every * random();
    while (time < total) {
      spouts.push(time);
      time += every * (SPOUT_EARLIEST + SPOUT_VARIES * random());
    }
  }
  const takes = (from: number, chance: number, gone: number): Incident[] =>
    windLosses(
      { wind: conditions.wind, gustPhase, total, voices },
      { from, chance, gone },
      random,
    );
  const sheets = takes(SHEET_FROM, SHEET_CHANCE, SHEET_GONE);
  const hats = takes(HAT_FROM, HAT_CHANCE, HAT_GONE);
  const freezes = iceBlocks(conditions.temperature, total, voices, random);
  const plops = snowballs(
    snowfall(conditions),
    total,
    spoutVoice,
    voices,
    random,
  );
  const slides = roofSlides(snowfall(conditions), total, voices, random);
  const sips = nowAndThen(
    { total, voices, lasting: SIP_FOR },
    conditions.alcohol >= SIP_FROM
      ? clamp(conditions.alcohol / MAX_ALCOHOL) * SIP_CHANCE
      : 0,
    random,
  );
  const falls = nowAndThen(
    { total, voices, lasting: TUMBLE_FOR },
    clamp((conditions.alcohol - TUMBLE_FROM) / (MAX_ALCOHOL - TUMBLE_FROM)) *
      TUMBLE_CHANCE,
    random,
  );
  // Only one thing at a time happens to a player: who is a block of ice is
  // not buried, who is buried does not fall over, and nobody sips meanwhile.
  const frozen = spans(freezes, FROZEN_FOR);
  const avalanches = apart(slides, BURIED_FOR, frozen);
  const snowed = [...frozen, ...spans(avalanches, BURIED_FOR)];
  const tumbles = apart(falls, TUMBLE_FOR, snowed);
  return {
    gustPhase,
    spouts,
    spoutVoice,
    sheets,
    hats,
    freezes,
    plops,
    avalanches,
    tumbles,
    sips: apart(sips, SIP_FOR, [...snowed, ...spans(tumbles, TUMBLE_FOR)]),
  };
}

/**
 * How wet everything is - the rain soaks in during the tune.
 *
 * @param conditions - the weather
 * @param progress - position in the tune, from 0 to 1
 * @returns from 0 (dry) to 1 (soaked, in a puddle)
 */
export function rainAt(conditions: Conditions, progress: number): number {
  return conditions.temperature >= RAIN_FROM
    ? clamp((conditions.precipitation - WET_FROM) / (1 - WET_FROM)) *
        clamp(progress / SNOW_FULL_AT)
    : 0;
}

/**
 * How hard it rains - snow makes no sound.
 *
 * @param conditions - the weather
 * @returns from 0 (dry, or snow) to 1 (cloudburst)
 */
export function rainfall(conditions: Conditions): number {
  return conditions.temperature >= RAIN_FROM
    ? clamp(conditions.precipitation)
    : 0;
}

/**
 * How long the rain takes to fill the tuba to the brim.
 *
 * @param conditions - the weather
 * @returns the time in whole notes, roughly - 0 if no rain gets in
 */
export function fillTime(conditions: Conditions): number {
  return rainfall(conditions) > SPOUT_FROM
    ? SPOUT_EVERY / (SPOUT_SLOWDOWN + conditions.precipitation)
    : 0;
}

/**
 * How full of rain water the tuba is: it rises until the next blast.
 *
 * @param spouts - when the tuba is blown empty, in order
 * @param time - the moment, in the unit of the spouts - negative for never
 * @param filling - how long the rain takes to fill it, 0 without rain
 * @returns from 0 (empty) to 1 (full to the brim)
 */
export function tubaFill(
  spouts: readonly number[],
  time: number,
  filling: number,
): number {
  const past = spouts.filter((spout) => spout <= time);
  const next = spouts.find((spout) => spout > time);
  let fill = 0;
  if (filling > 0 && time >= 0) {
    if (past.length > 0) {
      const last = past[past.length - 1];
      fill = (time - last) / ((next ?? last + filling) - last);
    } else {
      fill = 1 - ((next ?? filling) - time) / filling;
    }
  }
  return clamp(fill);
}

/**
 * How much an audience likes what the group does under some conditions.
 *
 * @param conditions - the state of the players and the weather
 * @returns from 0 (they leave) to 1 (they cheer)
 */
export function applauseFor(conditions: Conditions): number {
  const unpractised = 1 - clamp(conditions.practice);
  const off =
    conditions.intonation.length > 0
      ? 1 -
        conditions.intonation.reduce((sum, value) => sum + value, 0) /
          conditions.intonation.length
      : 0;
  const trouble = Math.max(
    unpractised ** 2,
    clamp(conditions.alcohol / MAX_ALCOHOL) * TROUBLE.wine,
    clamp((conditions.pressure - OVERBLOW_FROM) / (1 - OVERBLOW_FROM)) *
      TROUBLE.pressure,
    clamp((WEAK_BELOW - conditions.pressure) / WEAK_BELOW),
    clamp((FREEZE_BELOW - conditions.temperature) / FREEZE_RANGE) *
      TROUBLE.frost,
    clamp(conditions.wind) * TROUBLE.wind,
    clamp(conditions.precipitation) * TROUBLE.wet,
    off,
  );
  return 1 - clamp(trouble);
}

/**
 * How deep the fresh snow lies - it piles up during the tune.
 *
 * @param conditions - the weather
 * @param progress - position in the tune, from 0 to 1
 * @returns from 0 (none) to 1 (up to the knees)
 */
export function snowAt(conditions: Conditions, progress: number): number {
  return snowfall(conditions) * clamp(progress / SNOW_FULL_AT);
}

/**
 * How far the frost has got with the players - it grows during the tune.
 *
 * @param temperature - air temperature in degrees Celsius
 * @param progress - position in the tune, from 0 to 1
 * @returns from 0 (no ice) to 1 (iced over as far as it goes)
 */
export function frostAt(temperature: number, progress: number): number {
  return (
    clamp((FROST_BELOW - temperature) / (FROST_BELOW - COLDEST)) *
    clamp(progress / FROST_FULL_AT)
  );
}

/**
 * How hard the wind blows at a moment - the same for all players.
 *
 * @param time - the moment, in whole notes
 * @param phase - where in their wave the gusts start
 * @returns the strength of the gust, from 0 (lull) to 1
 */
export function gustStrength(time: number, phase: number): number {
  const angle = (2 * Math.PI * time) / GUST_PERIOD + phase;
  return clamp(
    HALF +
      GUST_MAIN * Math.sin(angle) +
      GUST_SIDE * Math.sin(GUST_RIPPLE * angle + 1),
  );
}

/** Weather in which nothing happens. */
const CALM: Weather = {
  gustPhase: 0,
  spouts: [],
  spoutVoice: -1,
  sheets: [],
  hats: [],
  freezes: [],
  plops: [],
  avalanches: [],
  sips: [],
  tumbles: [],
};

/**
 * Plays a score the way the group would under the given conditions.
 *
 * @param tracks - the notes of every voice, as written
 * @param conditions - the state of the players and the weather
 * @param random - where the mishaps come from; same source, same result
 * @param weather - the gusts and tuba blasts of this performance
 * @param drumVoices - indexes of the drum parts: their notes are drums, so
 *   they come late, quiet or not at all, but never at another pitch
 * @returns the notes as played - some bent, some late, some missing
 */
export function perform<T extends ScoreNote>(
  tracks: readonly (readonly T[])[],
  conditions: Conditions,
  random: Random,
  weather: Weather = CALM,
  drumVoices: readonly number[] = [],
): PlayedNote<T>[][] {
  const total = Math.max(
    0,
    ...tracks.flatMap((track) => track.map((note) => note.end)),
  );
  const cold = clamp(
    (COLD_BELOW - conditions.temperature) / (COLD_BELOW - COLDEST),
  );
  const frozen = clamp((FREEZE_BELOW - conditions.temperature) / FREEZE_RANGE);
  // Wine and missing practice are heard at half of what the sliders say.
  const alcohol = conditions.alcohol * SOUND_SHARE;
  const tipsy = clamp(alcohol / MAX_ALCOHOL);
  const unpractised = (1 - clamp(conditions.practice)) * SOUND_SHARE;
  const sway = tipsy * SHARED_SWAY;
  const swayPhase = random() * 2 * Math.PI;

  return tracks.map((track, voice) => {
    const intonation = conditions.intonation[voice] ?? DEFAULT_INTONATION;
    const drums = drumVoices.includes(voice);
    // Every instrument cools down differently.
    const chill = WARMEST_FACTOR + (1 - WARMEST_FACTOR) * random();
    // Nobody is drunk the same way: every player has a tempo of their own,
    // drags behind by their own amount and sits beside the pitch elsewhere.
    const ownPhase = random() * 2 * Math.PI;
    const ownPeriod =
      SWAY_PERIOD * (OWN_PERIOD.shortest + OWN_PERIOD.range * random());
    const drag = tipsy * DRUNK_LAG * random();
    const detune = spread(random) * alcohol * DRUNK_DETUNE;
    const lurchPhase = random() * 2 * Math.PI;
    // The notes on which the tuba is blown empty: the next after each moment.
    const spoutNotes = new Set(
      voice === weather.spoutVoice
        ? weather.spouts.map((time) =>
            track.findIndex((note) => note.start >= time),
          )
        : [],
    );
    // Snow clogs the tuba until one blast sends it flying as a ball...
    const plops =
      voice === weather.spoutVoice
        ? weather.plops.map((plop) => plop.time)
        : [];
    const plopNotes = new Set(
      plops.map((time) => track.findIndex((note) => note.start >= time)),
    );
    // ...which makes whoever it hits squeak.
    const hitNotes = new Set(
      weather.plops
        .filter((plop) => plop.voice === voice)
        .map((plop) =>
          track.findIndex((note) => note.start >= plop.time + PLOP_FLIGHT),
        ),
    );
    const buried = weather.avalanches
      .filter((slide) => slide.voice === voice)
      .map((slide) => slide.time);
    // A sip from the mug, or a fall into the snow, keeps a player busy.
    const away = [
      ...weather.sips
        .filter((sip) => sip.voice === voice)
        .map((sip) => ({ from: sip.time, to: sip.time + SIP_FOR })),
      ...weather.tumbles
        .filter((tumble) => tumble.voice === voice)
        .map((tumble) => ({ from: tumble.time, to: tumble.time + TUMBLE_FOR })),
    ];
    const played: PlayedNote<T>[] = [];
    // While the sheet is gone the player has nothing to play from.
    const sheetless = weather.sheets
      .filter((loss) => loss.voice === voice)
      .map((loss) => loss.time);
    // ...and inside a block of ice nobody plays at all.
    const iced = weather.freezes
      .filter((freeze) => freeze.voice === voice)
      .map((freeze) => freeze.time);
    // The pitch the valves last managed to set.
    let previousPitch: number | null = null;

    for (const [index, note] of track.entries()) {
      const spout = spoutNotes.has(index);
      // The longer the group stands in the cold, the worse it gets.
      const numb = total > 0 ? clamp(note.start / total / FROST_FULL_AT) : 0;
      const lost =
        sheetless.some(
          (time) => time <= note.start && note.start < time + SHEET_GONE,
        ) ||
        iced.some(
          (time) => time <= note.start && note.start < time + FROZEN_FOR,
        ) ||
        buried.some(
          (time) => time <= note.start && note.start < time + BURIED_FOR,
        ) ||
        away.some((span) => span.from <= note.start && note.start < span.to);
      const clogged = plops.some(
        (time) => time - PLOP_CLOG <= note.start && note.start < time,
      );
      const dropChance =
        Math.max(0, WEAK_BELOW - conditions.pressure) * WEAK_DROPS +
        Math.max(0, alcohol - DRUNK_FROM) * DRUNK_DROPS +
        conditions.precipitation * RAIN_DROPS;
      const dropped = lost || random() < dropChance;

      let cents =
        Math.min(0, conditions.temperature - COLD_BELOW) *
          CENTS_PER_DEGREE *
          chill +
        Math.max(0, conditions.pressure - OVERBLOW_FROM) * OVERBLOW_CENTS -
        Math.max(0, WEAK_BELOW - conditions.pressure) * WEAK_CENTS +
        spread(random) * SEMITONE * (1 - clamp(intonation)) +
        spread(random) * alcohol * DRUNK_CENTS +
        detune;
      let flaw: Flaw = "none";
      let length =
        (note.end - note.start) * (1 + tipsy * DRUNK_SMEAR * random());

      const stuck: boolean =
        previousPitch !== null &&
        random() <
          frozen *
            (FREEZE_CHANCE.early +
              (FREEZE_CHANCE.late - FREEZE_CHANCE.early) * numb);
      const wrongChance =
        unpractised * WRONG_NOTES + alcohol * WRONG_NOTES_PER_MILLE;
      const hiccupChance = tipsy ** 2 * DRUNK_HICCUPS;
      const crackChance =
        Math.max(0, conditions.pressure - OVERBLOW_FROM) * OVERBLOW_CRACKS +
        unpractised * CRACKS_UNPRACTISED +
        cold * CRACKS_COLD +
        hiccupChance;
      if (stuck && previousPitch !== null && previousPitch !== note.pitch) {
        cents += (previousPitch - note.pitch) * SEMITONE;
        flaw = "wrong";
      } else if (random() < wrongChance) {
        cents +=
          (random() < HALF ? -1 : 1) * (random() < HALF ? 1 : 2) * SEMITONE;
        flaw = "wrong";
      } else if (random() < crackChance) {
        cents += random() < HALF ? FIFTH : OCTAVE;
        length *= CRACK_LENGTH;
        // Some of the cracks are the wine's doing.
        flaw = random() * crackChance < hiccupChance ? "hiccup" : "crack";
      }
      if (hitNotes.has(index) && flaw === "none") {
        cents += FIFTH;
        length *= CRACK_LENGTH;
        flaw = "crack";
      }

      const jitter =
        TIMING_BASE +
        unpractised * TIMING_UNPRACTISED +
        alcohol * TIMING_PER_MILLE +
        cold * TIMING_COLD;
      const shift =
        spread(random) * jitter +
        cold * chill * (LATE_COLD + LATE_FROST * numb) +
        drag;
      const swayed = warp(
        warp(note.start, sway, swayPhase),
        tipsy * OWN_SWAY,
        ownPhase,
        ownPeriod,
      );
      const start = clamp(swayed + shift, 0, total);
      const end = clamp(
        Math.max(start + SHORTEST_NOTE, start + length),
        0,
        total,
      );

      const gust =
        1 -
        conditions.wind *
          GUST_DEPTH *
          gustStrength(note.start, weather.gustPhase);
      const loudness =
        (QUIET + conditions.pressure * LOUD_RANGE) *
        gust *
        (1 - conditions.precipitation * RAIN_DAMPING) *
        (1 + alcohol * DRUNK_LOUDER) *
        (1 + spread(random) * unpractised * UNEVEN_VOLUME) *
        (1 + spread(random) * tipsy * DRUNK_UNEVEN) *
        (1 +
          tipsy *
            DRUNK_LURCH *
            Math.sin((2 * Math.PI * note.start) / LURCH_PERIOD + lurchPhase)) *
        (clogged ? CLOG_VOLUME : 1);
      let blast: Flaw = "none";
      if (spout) {
        blast = "spout";
      } else if (plopNotes.has(index)) {
        blast = "plop";
      }

      // A stuck valve stays where it is until it comes loose again.
      previousPitch = stuck ? previousPitch : note.pitch;
      if (blast !== "none") {
        // A blast to get water or snow out: loud, and long enough to hear.
        played.push({
          ...note,
          start,
          end: clamp(Math.max(end, start + SPOUT_LENGTH), 0, total),
          volume: MAX_VOLUME,
          cents: roundTo(cents, CENT_STEP),
          flaw: blast,
        });
      } else if (!dropped && end > start) {
        played.push({
          ...note,
          start,
          end,
          volume: clamp(
            roundTo(note.volume * loudness, VOLUME_STEP),
            1,
            MAX_VOLUME,
          ),
          cents: drums ? 0 : roundTo(cents, CENT_STEP),
          flaw: drums ? "none" : flaw,
        });
      }
    }
    return played;
  });
}

/**
 * The swaying tempo of a tipsy group: where a moment of the score ends up.
 *
 * @param time - the written time, in whole notes
 * @param depth - how far the tempo sways, at most {@link MAX_SWAY}
 * @param phase - where in its wave the sway starts
 * @param period - length of one wave, in whole notes
 * @returns the played time - later times always stay later
 */
export function warp(
  time: number,
  depth: number,
  phase: number,
  period = SWAY_PERIOD,
): number {
  const wave = (2 * Math.PI) / period;
  return (
    time +
    Math.min(depth, MAX_SWAY) *
      (Math.sin(wave * time + phase) - Math.sin(phase))
  );
}

function clamp(value: number, low = 0, high = 1): number {
  return Math.min(high, Math.max(low, value));
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * Walks through a performance and lets strong gusts take things away.
 *
 * @param scene - the wind, its gusts, the length and the number of players
 * @param taking - from which gust strength, how eagerly, and for how long
 * @param random - decides which gust takes from whom
 * @returns what is taken, in order of time - nobody loses twice at once
 */
function windLosses(
  scene: { wind: number; gustPhase: number; total: number; voices: number },
  taking: { from: number; chance: number; gone: number },
  random: Random,
): Incident[] {
  const losses: Incident[] = [];
  const steps = scene.voices > 0 ? Math.floor(scene.total / WIND_STEP) : 0;
  for (let step = 1; step < steps; step++) {
    const time = step * WIND_STEP;
    const strength = scene.wind * gustStrength(time, scene.gustPhase);
    const voice = Math.floor(random() * scene.voices);
    const free = losses.every(
      (loss) => loss.voice !== voice || loss.time + taking.gone <= time,
    );
    if (free && random() < (strength - taking.from) * taking.chance) {
      losses.push({ voice, time });
    }
  }
  return losses;
}

/**
 * Walks through a performance and lets hard frost freeze players solid -
 * hardly at the start, more and more towards the end.
 *
 * @param temperature - air temperature in degrees Celsius
 * @param total - length of the tune in whole notes
 * @param voices - number of players
 * @param random - decides whom the frost takes and when
 * @returns who freezes, in order of time - nobody twice at once
 */
function iceBlocks(
  temperature: number,
  total: number,
  voices: number,
  random: Random,
): Incident[] {
  const blocks: Incident[] = [];
  const bitter = clamp((BLOCK_BELOW - temperature) / (BLOCK_BELOW - COLDEST));
  const steps = voices > 0 && bitter > 0 ? Math.floor(total / BLOCK_STEP) : 0;
  for (let step = 1; step < steps; step++) {
    const time = step * BLOCK_STEP;
    const voice = Math.floor(random() * voices);
    const free = blocks.every(
      (block) => block.voice !== voice || block.time + FROZEN_FOR <= time,
    );
    if (free && random() < bitter * (time / total) * BLOCK_CHANCE) {
      blocks.push({ voice, time });
    }
  }
  return blocks;
}

/** How heavily it snows, from 0 (not worth mentioning) to 1. */
function snowfall(conditions: Conditions): number {
  return conditions.temperature < RAIN_FROM
    ? clamp((conditions.precipitation - SNOW_FROM) / (1 - SNOW_FROM))
    : 0;
}

/**
 * Decides when the tuba blows the snow out and whom the snowball hits.
 *
 * @param snowing - how heavily it snows, from 0 to 1
 * @param total - length of the tune in whole notes
 * @param tubaVoice - index of the voice with the tuba, or -1 without one
 * @param voices - number of players
 * @param random - decides the moments and the victims
 * @returns the blasts in order of time, each with the voice that is hit
 */
function snowballs(
  snowing: number,
  total: number,
  tubaVoice: number,
  voices: number,
  random: Random,
): Incident[] {
  const balls: Incident[] = [];
  if (snowing > 0 && tubaVoice >= 0) {
    const every = PLOP_EVERY / (SPOUT_SLOWDOWN + snowing);
    let time = PLOP_CLOG + every * random();
    while (time < total) {
      const other = Math.floor(random() * (voices - 1));
      const victim = other >= tubaVoice ? other + 1 : other;
      balls.push({ voice: voices > 1 ? victim : -1, time });
      time += every * (SPOUT_EARLIEST + SPOUT_VARIES * random());
    }
  }
  return balls;
}

/**
 * Walks through a performance and lets the snow slide off the stall roofs
 * onto the players at the ends of the row - the later, the more often.
 *
 * @param snowing - how heavily it snows, from 0 to 1
 * @param total - length of the tune in whole notes
 * @param voices - number of players
 * @param random - decides which roof lets go and when
 * @returns who is buried, in order of time - nobody twice at once
 */
function roofSlides(
  snowing: number,
  total: number,
  voices: number,
  random: Random,
): Incident[] {
  const slides: Incident[] = [];
  const steps = voices > 0 && snowing > 0 ? Math.floor(total / SLIDE_STEP) : 0;
  // So many players stand under a roof at each end of the row.
  const under = Math.max(1, Math.floor(voices / ROOF_SHARE));
  for (let step = 1; step < steps; step++) {
    const time = step * SLIDE_STEP;
    const pick = Math.floor(random() * 2 * under);
    const voice = Math.max(0, pick < under ? pick : voices - 2 * under + pick);
    const free = slides.every(
      (slide) => slide.voice !== voice || slide.time + BURIED_FOR <= time,
    );
    if (free && random() < snowing * (time / total) * SLIDE_CHANCE) {
      slides.push({ voice, time });
    }
  }
  return slides;
}

/**
 * Walks through a performance and lets something happen to a random player
 * now and then, always with the same chance.
 *
 * @param scene - the length, the number of players, and how long it lasts
 * @param chance - how likely it happens at each step, from 0 to 1
 * @param random - decides when and to whom
 * @returns the incidents in order of time - nobody twice at once
 */
function nowAndThen(
  scene: { total: number; voices: number; lasting: number },
  chance: number,
  random: Random,
): Incident[] {
  const incidents: Incident[] = [];
  const steps =
    scene.voices > 0 && chance > 0 ? Math.floor(scene.total / WINE_STEP) : 0;
  for (let step = 1; step < steps; step++) {
    const time = step * WINE_STEP;
    const voice = Math.floor(random() * scene.voices);
    const free = incidents.every(
      (incident) =>
        incident.voice !== voice || incident.time + scene.lasting <= time,
    );
    if (free && random() < chance) {
      incidents.push({ voice, time });
    }
  }
  return incidents;
}

/** A while during which something keeps one player busy. */
type Span = { voice: number; from: number; to: number };

/** The whiles some incidents take. */
function spans(incidents: readonly Incident[], lasting: number): Span[] {
  return incidents.map((incident) => ({
    voice: incident.voice,
    from: incident.time,
    to: incident.time + lasting,
  }));
}

/**
 * Leaves out the incidents that would happen to a player who is busy.
 *
 * @param incidents - what is to happen
 * @param lasting - how long each of them takes, in whole notes
 * @param taken - when which player is busy already
 * @returns the incidents that do not overlap any of those whiles
 */
function apart(
  incidents: readonly Incident[],
  lasting: number,
  taken: readonly Span[],
): Incident[] {
  return incidents.filter((incident) =>
    taken.every(
      (span) =>
        span.voice !== incident.voice ||
        span.to <= incident.time ||
        incident.time + lasting <= span.from,
    ),
  );
}
