/**
 * Tests for the shop and the album of the game.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { ALBUM, sightings } from "./album";
import { COOLDOWN_SECONDS, PLAIN_PERKS } from "./evening";
import { perksFor, priceOf, UPGRADES } from "./shop";
import type { Frame, VoiceFrame } from "./simulator-playback";

const CALM: VoiceFrame = {
  sounding: true,
  flaw: "none",
  spouting: false,
  drenched: false,
  fill: 0,
  sheetless: false,
  hatless: false,
  frozen: false,
  clogged: false,
  plopping: false,
  snowballed: false,
  buried: false,
  sipping: false,
  tumbled: false,
};

function frameOf(voices: VoiceFrame[]): Frame {
  return {
    progress: 0,
    gust: null,
    frost: null,
    snow: null,
    rain: null,
    voices,
  };
}

describe("the shop", () => {
  it("changes nothing while nothing is bought", () => {
    expect(perksFor({})).toEqual(PLAIN_PERKS);
  });

  it("asks more for every step, and nothing after the last", () => {
    const [pegs] = UPGRADES;
    const first = priceOf({}, pegs) ?? 0;
    expect(first).toBe(pegs.cost);
    expect(priceOf({ wind: 1 }, pegs)).toBeGreaterThan(first);
    expect(priceOf({ wind: pegs.steps }, pegs)).toBeNull();
  });

  it("makes remedies ready sooner and the hat fuller", () => {
    const perks = perksFor({ wind: 2, hat: 1, fans: 9 });
    expect(perks.pause.wind).toBeLessThan(COOLDOWN_SECONDS);
    expect(perks.pause.wind).toBeGreaterThan(0);
    expect(perks.pause.snow).toBe(COOLDOWN_SECONDS);
    expect(perks.coins).toBeGreaterThan(1);
    expect(perks.loyalty).toBe(perksFor({ fans: 2 }).loyalty);
  });
});

describe("the album", () => {
  it("has an entry for every mishap a frame can show", () => {
    const seen = sightings(
      frameOf([
        CALM,
        { ...CALM, frozen: true, flaw: "hiccup" },
        { ...CALM, frozen: true, buried: true },
      ]),
    );
    expect(seen.sort()).toEqual(["buried", "frozen", "hiccup"]);
    const ids = ALBUM.map((entry) => entry.id);
    expect(seen.every((id) => ids.includes(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sees nothing while all is well", () => {
    expect(sightings(frameOf([CALM]))).toEqual([]);
  });
});
