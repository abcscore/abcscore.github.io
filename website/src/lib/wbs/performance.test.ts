/**
 * Tests for the mishaps of the brass group.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { ensembleFor } from "./ensemble";
import type { Conditions, ScoreNote } from "./performance";
import {
  applauseFor,
  blendConditions,
  DEFAULT_CONDITIONS,
  BURIED_FOR,
  forecast,
  frostAt,
  FROZEN_FOR,
  gustStrength,
  perform,
  rainAt,
  rainfall,
  tubaFill,
  SIP_FOR,
  snowAt,
  TUMBLE_FOR,
  warp,
} from "./performance";
import { seededRandom } from "./seeded-random";

/** Sixty-four quarter notes going up and down. */
const SCORE: ScoreNote[][] = [0, 1].map((voice) =>
  Array.from({ length: 64 }, (_, index) => ({
    pitch: 60 + voice * 4 + (index % 5),
    start: index * 0.25,
    end: index * 0.25 + 0.24,
    volume: 85,
  })),
);

const PERFECT: Conditions = {
  pressure: 0.6,
  practice: 1,
  alcohol: 0,
  temperature: 10,
  precipitation: 0,
  wind: 0,
  intonation: [1, 1],
};

function play(conditions: Partial<Conditions>, seed = 7) {
  return perform(SCORE, { ...PERFECT, ...conditions }, seededRandom(seed));
}

function share(notes: { flaw: string }[][], flaw: string): number {
  const all = notes.flat();
  return all.filter((note) => note.flaw === flaw).length / all.length;
}

describe("perform", () => {
  it("plays a perfect group almost as written", () => {
    const played = play({});
    expect(played.map((track) => track.length)).toEqual([64, 64]);
    for (const [index, note] of played[0].entries()) {
      expect(note.cents).toBe(0);
      expect(note.flaw).toBe("none");
      expect(note.pitch).toBe(SCORE[0][index].pitch);
      expect(Math.abs(note.start - SCORE[0][index].start)).toBeLessThan(0.004);
    }
  });

  it("repeats a performance for the same seed", () => {
    const wild = { ...DEFAULT_CONDITIONS, alcohol: 2, practice: 0.3 };
    expect(play(wild, 3)).toEqual(play(wild, 3));
    expect(play(wild, 3)).not.toEqual(play(wild, 4));
  });

  it("makes an unpractised group play wrong notes", () => {
    expect(share(play({ practice: 1 }), "wrong")).toBe(0);
    expect(share(play({ practice: 0 }), "wrong")).toBeGreaterThan(0.12);
    expect(share(play({ practice: 0 }), "wrong")).toBeLessThan(0.3);
  });

  it("lets the cold pull the pitch down", () => {
    const cents = play({ temperature: -20 })
      .flat()
      .filter((note) => note.flaw === "none")
      .map((note) => note.cents);
    expect(cents.length).toBeGreaterThan(20);
    expect(Math.max(...cents)).toBeLessThan(0);
  });

  it("cracks notes when blown too hard and loses them when too soft", () => {
    expect(share(play({ pressure: 1 }), "crack")).toBeGreaterThan(0.05);
    expect(play({ pressure: 0 }).flat().length).toBeLessThan(110);
    const loud = play({ pressure: 1 })[0][0].volume;
    const soft = play({ pressure: 0.3 })[0][0].volume;
    expect(loud).toBeGreaterThan(soft);
  });

  it("keeps every note inside the tune and in a valid range", () => {
    const chaos = play({
      alcohol: 3,
      practice: 0,
      pressure: 1,
      temperature: -20,
      wind: 1,
      precipitation: 1,
      intonation: [0, 0],
    });
    for (const note of chaos.flat()) {
      expect(note.start).toBeGreaterThanOrEqual(0);
      expect(note.end).toBeLessThanOrEqual(16);
      expect(note.end).toBeGreaterThan(note.start);
      expect(note.volume).toBeGreaterThanOrEqual(1);
      expect(note.volume).toBeLessThanOrEqual(127);
    }
  });

  it("uses the intonation of each voice", () => {
    const played = play({ intonation: [1, 0] });
    const off = (track: { cents: number }[]) =>
      track.reduce((sum, note) => sum + Math.abs(note.cents), 0);
    expect(off(played[0])).toBe(0);
    expect(off(played[1])).toBeGreaterThan(500);
  });
});

describe("forecast", () => {
  const rainy = { ...PERFECT, precipitation: 0.8, temperature: 8 };

  it("lets the tuba spout in the rain only", () => {
    expect(
      forecast(rainy, 16, 1, seededRandom(1)).spouts.length,
    ).toBeGreaterThan(0);
    expect(
      forecast({ ...rainy, temperature: -5 }, 16, 1, seededRandom(1)).spouts,
    ).toEqual([]);
    expect(
      forecast({ ...rainy, precipitation: 0 }, 16, 1, seededRandom(1)).spouts,
    ).toEqual([]);
    expect(forecast(rainy, 16, -1, seededRandom(1)).spouts).toEqual([]);
  });

  it("spouts more often the harder it rains", () => {
    const light = forecast(
      { ...rainy, precipitation: 0.2 },
      64,
      1,
      seededRandom(5),
    );
    const heavy = forecast(
      { ...rainy, precipitation: 1 },
      64,
      1,
      seededRandom(5),
    );
    expect(heavy.spouts.length).toBeGreaterThan(light.spouts.length);
  });

  it("turns each spout into one loud blast of the tuba voice", () => {
    const weather = {
      gustPhase: 0,
      spouts: [1.1, 5],
      spoutVoice: 1,
      sheets: [],
      freezes: [],
      plops: [],
      avalanches: [],
      sips: [],
      tumbles: [],
      hats: [],
    };
    const played = perform(SCORE, rainy, seededRandom(2), weather);
    const blasts = played[1].filter((note) => note.flaw === "spout");
    expect(blasts.map((note) => note.volume)).toEqual([127, 127]);
    expect(blasts[0].start).toBeCloseTo(1.25, 1);
    expect(share([played[0]], "spout")).toBe(0);
  });
});

describe("wind losses", () => {
  const stormy = { ...PERFECT, wind: 1 };

  it("takes sheets and hats in a storm, none in a calm", () => {
    const storm = forecast(stormy, 32, -1, seededRandom(3), 6);
    expect(storm.sheets.length).toBeGreaterThan(2);
    expect(storm.hats.length).toBeGreaterThan(0);
    const calm = forecast(PERFECT, 32, -1, seededRandom(3), 6);
    expect(calm.sheets).toEqual([]);
    expect(calm.hats).toEqual([]);
  });

  it("takes things only in a gust and from players that exist", () => {
    const storm = forecast(stormy, 32, -1, seededRandom(3), 6);
    for (const loss of [...storm.sheets, ...storm.hats]) {
      expect(gustStrength(loss.time, storm.gustPhase)).toBeGreaterThan(0.3);
      expect(loss.voice).toBeGreaterThanOrEqual(0);
      expect(loss.voice).toBeLessThan(6);
    }
  });

  it("silences a player while the sheet is gone", () => {
    const weather = {
      gustPhase: 0,
      spouts: [],
      spoutVoice: -1,
      sheets: [{ voice: 1, time: 4 }],
      hats: [],
      freezes: [],
      plops: [],
      avalanches: [],
      sips: [],
      tumbles: [],
    };
    const played = perform(SCORE, PERFECT, seededRandom(2), weather);
    expect(played[0]).toHaveLength(64);
    expect(played[1]).toHaveLength(64 - 6);
    expect(
      played[1].some((note) => note.start >= 3.99 && note.start < 5.49),
    ).toBe(false);
  });
});

describe("gustStrength", () => {
  it("stays between lull and full gust and does both", () => {
    const values = Array.from({ length: 400 }, (_, index) =>
      gustStrength(index * 0.05, 0.7),
    );
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(Math.min(...values)).toBeLessThan(0.2);
    expect(Math.max(...values)).toBeGreaterThan(0.8);
  });

  it("makes everyone quieter in a gust", () => {
    const weather = {
      gustPhase: 0.7,
      spouts: [],
      spoutVoice: -1,
      sheets: [],
      freezes: [],
      plops: [],
      avalanches: [],
      sips: [],
      tumbles: [],
      hats: [],
    };
    const played = perform(
      SCORE,
      { ...PERFECT, wind: 1 },
      seededRandom(2),
      weather,
    );
    const loudest = Math.max(...played[0].map((note) => note.volume));
    const quietest = Math.min(...played[0].map((note) => note.volume));
    expect(quietest).toBeLessThan(loudest * 0.6);
    // Both voices follow the same gusts: their loudness rises and falls together.
    const byStart = (voice: number) =>
      new Map(
        played[voice].map((note) => [Math.round(note.start * 4), note.volume]),
      );
    const [upper, lower] = [byStart(0), byStart(1)];
    const shared = [...upper.keys()].filter((key) => lower.has(key));
    expect(shared.length).toBeGreaterThan(20);
    for (const key of shared) {
      expect(upper.get(key)).toBe(lower.get(key));
    }
  });
});

describe("mulled wine", () => {
  /** How far the second voice is behind the first, note by note. */
  const apart = (alcohol: number): number[] => {
    const [upper, lower] = play({ alcohol }, 11);
    return upper
      .slice(0, 48)
      .map((note, index) => lower[index].start - note.start);
  };
  const range = (values: number[]): number =>
    Math.max(...values) - Math.min(...values);

  it("gives every player a tempo of their own", () => {
    expect(range(apart(0))).toBeLessThan(0.01);
    expect(range(apart(1.5))).toBeGreaterThan(0.08);
    expect(range(apart(3))).toBeGreaterThan(range(apart(1.5)));
  });

  it("smears the notes and makes them unevenly loud", () => {
    const length = (alcohol: number): number => {
      const [track] = play({ alcohol }, 11);
      return (
        track.reduce((sum, note) => sum + note.end - note.start, 0) /
        track.length
      );
    };
    expect(length(2)).toBeGreaterThan(length(0) * 1.04);
    const volumes = play({ alcohol: 2 }, 11)[0].map((note) => note.volume);
    expect(range(volumes)).toBeGreaterThan(20);
    expect(range(play({}, 11)[0].map((note) => note.volume))).toBe(0);
  });

  it("lets them sip only when there is wine, and fall only when drunk", () => {
    const weather = (alcohol: number) =>
      forecast({ ...PERFECT, alcohol }, 32, -1, seededRandom(8), 6);
    expect(weather(0).sips).toEqual([]);
    expect(weather(1).sips.length).toBeGreaterThan(0);
    expect(weather(3).sips.length).toBeGreaterThan(weather(1).sips.length);
    expect(weather(2).tumbles).toEqual([]);
    expect(weather(3).tumbles.length).toBeGreaterThan(0);
  });

  it("silences a player who sips or lies in the snow", () => {
    const weather = {
      gustPhase: 0,
      spouts: [],
      spoutVoice: -1,
      sheets: [],
      hats: [],
      freezes: [],
      plops: [],
      avalanches: [],
      sips: [{ voice: 0, time: 2 }],
      tumbles: [{ voice: 1, time: 4 }],
    };
    const played = perform(SCORE, PERFECT, seededRandom(2), weather);
    expect(played[0]).toHaveLength(64 - 3);
    expect(played[1]).toHaveLength(64 - 8);
  });

  it("hears rain only when it is warm enough", () => {
    expect(rainfall({ ...PERFECT, temperature: 5, precipitation: 0.6 })).toBe(
      0.6,
    );
    expect(rainfall({ ...PERFECT, temperature: 0, precipitation: 0.6 })).toBe(
      0,
    );
    expect(rainfall(PERFECT)).toBe(0);
  });

  it("fills the tuba until each blast empties it", () => {
    const spouts = [4, 10];
    // Before the first blast it holds what was left in it.
    expect(tubaFill(spouts, 0, 8)).toBe(0.5);
    expect(tubaFill(spouts, 3.99, 8)).toBeGreaterThan(0.99);
    expect(tubaFill(spouts, 4, 8)).toBe(0);
    expect(tubaFill(spouts, 7, 8)).toBe(0.5);
    expect(tubaFill(spouts, 10, 8)).toBe(0);
    // After the last one it goes on filling at the usual pace.
    expect(tubaFill(spouts, 14, 8)).toBe(0.5);
    expect(tubaFill(spouts, 30, 8)).toBe(1);
    expect(tubaFill([], 2, 8)).toBe(0.25);
    expect(tubaFill(spouts, 7, 0)).toBe(0);
    expect(tubaFill(spouts, -1, 8)).toBe(0);
  });

  it("hiccups only with wine", () => {
    expect(share(play({ alcohol: 3 }, 11), "hiccup")).toBeGreaterThan(0.02);
    expect(share(play({ pressure: 1 }, 11), "hiccup")).toBe(0);
  });

  it("puts every drunk player beside the pitch in their own way", () => {
    const mean = (voice: number, seed: number): number => {
      const track = play({ alcohol: 2.5 }, seed)[voice].filter(
        (note) => note.flaw === "none",
      );
      return track.reduce((sum, note) => sum + note.cents, 0) / track.length;
    };
    // How far apart the two voices sit, in a few different performances.
    const gaps = [11, 12, 13, 14, 15].map((seed) =>
      Math.abs(mean(0, seed) - mean(1, seed)),
    );
    expect(Math.max(...gaps)).toBeGreaterThan(8);
  });
});

describe("frost", () => {
  /** How many notes of a voice sound at another pitch than written. */
  const offPitch = (notes: { cents: number; start: number }[]): number =>
    notes.filter((note) => Math.abs(note.cents) >= 100).length;

  it("grows during the tune and only below freezing", () => {
    expect(frostAt(5, 1)).toBe(0);
    expect(frostAt(-20, 0)).toBe(0);
    expect(frostAt(-20, 0.4)).toBeCloseTo(0.5);
    expect(frostAt(-20, 1)).toBe(1);
    expect(frostAt(-11, 1)).toBeCloseTo(0.5);
  });

  it("freezes the valves more and more towards the end", () => {
    const [track] = play({ temperature: -20 });
    const early = offPitch(track.filter((note) => note.start < 4));
    const late = offPitch(track.filter((note) => note.start >= 12));
    expect(early).toBeLessThan(5);
    expect(late).toBeGreaterThan(8);
  });

  it("lets the players fall behind as they get colder", () => {
    const lag = (from: number): number => {
      const notes = play({ temperature: -20 })[0];
      const late = notes
        .map((note, index) => note.start - SCORE[0][index].start)
        .slice(from, from + 8);
      return late.reduce((sum, value) => sum + value, 0) / late.length;
    };
    expect(lag(56)).toBeGreaterThan(lag(0) + 0.02);
  });

  it("turns players into blocks of ice only in hard frost", () => {
    const blocks = (temperature: number) =>
      forecast({ ...PERFECT, temperature }, 16, -1, seededRandom(3), 6).freezes;
    expect(blocks(-10)).toEqual([]);
    const hard = blocks(-20);
    expect(hard.length).toBeGreaterThan(0);
    for (const block of hard) {
      expect(block.voice).toBeGreaterThanOrEqual(0);
      expect(block.voice).toBeLessThan(6);
    }
  });

  it("silences a player while frozen", () => {
    const weather = {
      gustPhase: 0,
      spouts: [],
      spoutVoice: -1,
      sheets: [],
      hats: [],
      freezes: [{ voice: 0, time: 4 }],
      plops: [],
      avalanches: [],
      sips: [],
      tumbles: [],
    };
    const played = perform(SCORE, PERFECT, seededRandom(2), weather);
    expect(played[0].length).toBe(64 - FROZEN_FOR * 4);
    expect(played[1].length).toBe(64);
  });
});

describe("snow", () => {
  const snowy = { ...PERFECT, temperature: -3, precipitation: 1 };

  it("piles up during the tune, and only when it snows hard", () => {
    expect(snowAt(snowy, 0)).toBe(0);
    expect(snowAt(snowy, 0.4)).toBeCloseTo(0.5);
    expect(snowAt(snowy, 1)).toBe(1);
    expect(snowAt({ ...snowy, precipitation: 0.2 }, 1)).toBe(0);
    expect(snowAt({ ...snowy, temperature: 5 }, 1)).toBe(0);
  });

  it("clogs the tuba and lets its snowballs hit the others", () => {
    const weather = forecast(snowy, 16, 1, seededRandom(4), 6);
    expect(weather.spouts).toEqual([]);
    expect(weather.plops.length).toBeGreaterThan(1);
    for (const plop of weather.plops) {
      expect(plop.voice).not.toBe(1);
      expect(plop.voice).toBeGreaterThanOrEqual(0);
      expect(plop.voice).toBeLessThan(6);
    }
    expect(forecast(snowy, 16, -1, seededRandom(4), 6).plops).toEqual([]);
    const rain = { ...snowy, temperature: 8 };
    expect(forecast(rain, 16, 1, seededRandom(4), 6).plops).toEqual([]);
  });

  it("muffles the clogged tuba, blasts the snow out and startles the victim", () => {
    const weather = {
      gustPhase: 0,
      spouts: [],
      spoutVoice: 1,
      sheets: [],
      hats: [],
      freezes: [],
      plops: [{ voice: 0, time: 4 }],
      avalanches: [],
      sips: [],
      tumbles: [],
    };
    const played = perform(SCORE, PERFECT, seededRandom(2), weather);
    const tuba = played[1];
    const blast = tuba.find((note) => note.flaw === "plop");
    expect(blast?.volume).toBe(127);
    expect(blast?.start).toBeCloseTo(4, 1);
    const before = tuba.filter((note) => note.start > 2.6 && note.start < 3.9);
    expect(Math.max(...before.map((note) => note.volume))).toBeLessThan(
      tuba[0].volume / 2,
    );
    const cracks = played[0].filter((note) => note.flaw === "crack");
    expect(cracks).toHaveLength(1);
    expect(cracks[0].start).toBeCloseTo(4.25, 1);
  });

  it("slides off the roofs onto the players at the ends of the row", () => {
    const slides = forecast(snowy, 32, -1, seededRandom(6), 6).avalanches;
    expect(slides.length).toBeGreaterThan(0);
    for (const slide of slides) {
      expect([0, 1, 4, 5]).toContain(slide.voice);
    }
    const dry = { ...snowy, precipitation: 0.1 };
    expect(forecast(dry, 32, -1, seededRandom(6), 6).avalanches).toEqual([]);
  });

  it("silences a player under the snow of a roof", () => {
    const weather = {
      gustPhase: 0,
      spouts: [],
      spoutVoice: -1,
      sheets: [],
      hats: [],
      freezes: [],
      plops: [],
      avalanches: [{ voice: 1, time: 2 }],
      sips: [],
      tumbles: [],
    };
    const played = perform(SCORE, PERFECT, seededRandom(2), weather);
    expect(played[0]).toHaveLength(64);
    expect(played[1]).toHaveLength(64 - BURIED_FOR * 4);
  });
});

describe("all at once", () => {
  it("lets only one thing at a time happen to a player", () => {
    const wild = {
      ...PERFECT,
      alcohol: 3,
      temperature: -20,
      precipitation: 1,
    };
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const weather = forecast(wild, 48, -1, seededRandom(seed), 6);
      const busy = [
        ...weather.freezes.map((one) => ({
          ...one,
          to: one.time + FROZEN_FOR,
        })),
        ...weather.avalanches.map((one) => ({
          ...one,
          to: one.time + BURIED_FOR,
        })),
        ...weather.tumbles.map((one) => ({
          ...one,
          to: one.time + TUMBLE_FOR,
        })),
        ...weather.sips.map((one) => ({ ...one, to: one.time + SIP_FOR })),
      ];
      for (const [index, one] of busy.entries()) {
        for (const other of busy.slice(index + 1)) {
          const overlap =
            one.voice === other.voice &&
            one.time < other.to &&
            other.time < one.to;
          expect(overlap).toBe(false);
        }
      }
    }
  });
});

describe("rain", () => {
  it("soaks in during the tune, and only when it rains", () => {
    const rainy = { ...PERFECT, temperature: 8, precipitation: 1 };
    expect(rainAt(rainy, 0)).toBe(0);
    expect(rainAt(rainy, 1)).toBe(1);
    expect(rainAt({ ...rainy, temperature: -2 }, 1)).toBe(0);
    expect(rainAt({ ...rainy, precipitation: 0.1 }, 1)).toBe(0);
  });
});

describe("applauseFor", () => {
  it("is full for a good group and gone for a hopeless one", () => {
    expect(applauseFor(PERFECT)).toBe(1);
    expect(applauseFor({ ...PERFECT, practice: 0 })).toBe(0);
    expect(applauseFor({ ...PERFECT, alcohol: 3 })).toBe(0);
    expect(applauseFor({ ...PERFECT, pressure: 0 })).toBe(0);
    expect(applauseFor({ ...PERFECT, intonation: [0.5, 0.5] })).toBe(0.5);
  });

  it("minds a little wine or frost only a little", () => {
    const tipsy = applauseFor({ ...PERFECT, alcohol: 1 });
    expect(tipsy).toBeGreaterThan(0.5);
    expect(tipsy).toBeLessThan(1);
    expect(applauseFor({ ...PERFECT, temperature: -5 })).toBe(1);
    expect(applauseFor({ ...PERFECT, temperature: -20 })).toBeLessThan(0.5);
  });

  it("thins out in a storm and in the wet, but does not turn to boos", () => {
    for (const weather of [{ wind: 1 }, { precipitation: 1 }]) {
      const liking = applauseFor({ ...PERFECT, ...weather });
      expect(liking).toBeLessThan(0.7);
      expect(liking).toBeGreaterThan(0.35);
    }
  });
});

describe("warp", () => {
  it("never lets time run backwards", () => {
    let previous = -1;
    for (let time = 0; time < 8; time += 0.01) {
      const warped = warp(time, 1, 1.3);
      expect(warped).toBeGreaterThan(previous);
      previous = warped;
    }
  });

  it("starts at zero and leaves a sober group alone", () => {
    expect(warp(0, 0.2, 2)).toBe(0);
    expect(warp(3.5, 0, 2)).toBe(3.5);
  });
});

describe("ensembleFor", () => {
  it("seats six players from trumpets down to the tuba", () => {
    const players = ensembleFor(6);
    expect(players.map((player) => player.voice)).toEqual([
      "1. Stimme",
      "2. Stimme",
      "3. Stimme",
      "4. Stimme",
      "5. Stimme",
      "Bass",
    ]);
    expect(players.map((player) => player.instrument)).toEqual([
      "Trompete",
      "Trompete",
      "Horn",
      "Posaune",
      "Posaune",
      "Tuba",
    ]);
  });

  it("gives a voice the instrument the user chose", () => {
    const players = ensembleFor(3, [null, 60, 71]);
    expect(players.map((player) => player.figure)).toEqual([
      "trumpet",
      "horn",
      "clarinet",
    ]);
    expect(players[2]).toMatchObject({ program: 71, voice: "Bass" });
    expect(players[1]).toMatchObject({ program: 60, instrument: "Horn" });
    expect(players[2].voice).toBe("Bass");
    expect(ensembleFor(1, [999])[0].figure).toBe("trumpet");
  });

  it("sends a player home when the voice gets no instrument", () => {
    const players = ensembleFor(3, [null, -1]);
    expect(players.map((player) => player.absent)).toEqual([
      false,
      true,
      false,
    ]);
    expect(players[1].voice).toBe("2. Stimme");
  });

  it("handles small and large groups", () => {
    expect(ensembleFor(0)).toEqual([]);
    expect(ensembleFor(1)[0]).toMatchObject({
      figure: "trumpet",
      program: 56,
      voice: "1. Stimme",
    });
    expect(
      ensembleFor(8)
        .map((player) => player.figure)
        .slice(-2),
    ).toEqual(["trombone", "tuba"]);
  });

  it("seats a drummer for a drum part, beside the usual line-up", () => {
    const players = ensembleFor(7, [], [6]);
    expect(players.map((player) => player.figure)).toEqual([
      ...ensembleFor(6).map((player) => player.figure),
      "drums",
    ]);
    expect(players[5].voice).toBe("Bass");
    expect(players[6]).toMatchObject({ voice: "Schlagzeug", drums: true });
    // The drummer keeps the drums, but can be sent home like anyone.
    const changed = ensembleFor(7, [0, 0, 0, 0, 0, 0, 0], [6]);
    expect(changed[6].figure).toBe("drums");
    expect(changed[0].figure).toBe("piano");
    expect(
      ensembleFor(7, [null, null, null, null, null, null, -1], [6])[6],
    ).toMatchObject({ absent: true });
  });
});

describe("a drum part", () => {
  it("never changes its pitch, whatever goes wrong", () => {
    const wild = {
      ...DEFAULT_CONDITIONS,
      practice: 0,
      alcohol: 3,
      pressure: 1,
      temperature: -20,
      intonation: [0, 0],
    };
    const [winds, drums] = perform(
      SCORE,
      wild,
      seededRandom(4),
      undefined,
      [1],
    );
    expect(winds.some((note) => note.cents !== 0)).toBe(true);
    expect(drums.length).toBeGreaterThan(0);
    for (const note of drums) {
      expect(note.cents).toBe(0);
      expect(note.flaw).toBe("none");
    }
  });
});

describe("blendConditions", () => {
  const dry: Conditions = { ...DEFAULT_CONDITIONS, intonation: [1] };
  const storm: Conditions = {
    ...DEFAULT_CONDITIONS,
    precipitation: 1,
    wind: 0.5,
    temperature: -5,
    intonation: [1, 0.5],
  };

  it("starts at the old weather and ends at the new conditions", () => {
    const start = blendConditions(dry, storm, 0);
    expect(start.precipitation).toBe(dry.precipitation);
    expect(start.wind).toBe(dry.wind);
    expect(start.temperature).toBe(dry.temperature);
    expect(blendConditions(dry, storm, 1)).toEqual(storm);
  });

  it("is half way in between at half the time", () => {
    const half = blendConditions(dry, storm, 0.5);
    expect(half.precipitation).toBeCloseTo(0.5);
    expect(half.wind).toBeCloseTo(0.25);
    expect(half.temperature).toBeCloseTo(0);
  });

  it("sets what the players do at once", () => {
    const loud: Conditions = {
      ...storm,
      pressure: 1,
      practice: 0,
      alcohol: 2,
    };
    const early = blendConditions(dry, loud, 0.25);
    expect(early.pressure).toBe(1);
    expect(early.practice).toBe(0);
    expect(early.alcohol).toBe(2);
    expect(early.intonation).toEqual([1, 0.5]);
    expect(early.precipitation).toBeCloseTo(0.25);
    expect(early.wind).toBeCloseTo(0.125);
  });

  it("does not go beyond either end", () => {
    expect(blendConditions(dry, storm, 2)).toEqual(storm);
    expect(blendConditions(dry, storm, -1).precipitation).toBe(0);
  });
});
