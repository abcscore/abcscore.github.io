/**
 * Tests for the snowball fight.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { aimWith, hitZone, strike, topple, UNHARMED } from "./snowball";

describe("hitZone", () => {
  it("tells the parts of a figure apart", () => {
    expect(hitZone(62, 40)).toBe("head");
    expect(hitZone(60, 120)).toBe("body");
    expect(hitZone(50, 190)).toBe("body");
    expect(hitZone(110, 64)).toBe("instrument");
    expect(hitZone(134, 105)).toBe("stand");
    expect(hitZone(134, 180)).toBe("stand");
  });

  it("misses beside the figure", () => {
    expect(hitZone(5, 100)).toBe("miss");
    expect(hitZone(108, 180)).toBe("miss");
    expect(hitZone(62, -40)).toBe("miss");
  });
});

describe("aimWith", () => {
  it("hits sober, misses tipsy and fumbles drunk", () => {
    expect([0, 0.9, 1, 2.2, 2.3, 3].map(aimWith)).toEqual([
      "hit",
      "hit",
      "miss",
      "miss",
      "fumble",
      "fumble",
    ]);
  });

  it("lets a player who fumbles end up in the snow", () => {
    expect(topple(UNHARMED, 1000).down).toBe(4500);
  });
});

describe("strike", () => {
  it("knocks a player over with a hit on the body", () => {
    const { player, mute, revenge } = strike(UNHARMED, "body", 1000);
    expect(player.down).toBe(4500);
    expect(mute).toBe(3.5);
    expect(revenge).toBe(false);
    expect(player.hits).toBe(1);
  });

  it("takes the hat, the sheet or the tone, depending on the part", () => {
    expect(strike(UNHARMED, "head", 0)).toMatchObject({
      player: { hatless: 3000, down: 0 },
      mute: 0,
    });
    expect(strike(UNHARMED, "stand", 0)).toMatchObject({
      player: { sheetless: 2500, down: 0 },
      mute: 2.5,
    });
    const muffled = strike(UNHARMED, "instrument", 0);
    expect(muffled.mute).toBeGreaterThan(0);
    expect(muffled.player).toMatchObject({ down: 0, hatless: 0, flinch: 400 });
  });

  it("fells the stand of a player who is down, and of one who is busy", () => {
    const down = strike(UNHARMED, "body", 0).player;
    const felled = strike(down, "stand", 1000);
    expect(felled.player).toEqual({ ...down, sheetless: 3500 });
    expect(felled.revenge).toBe(false);
    // The player stays silent until both are over.
    expect(felled.mute).toBe(2.5);
    expect(strike(down, "stand", 3000).mute).toBe(2.5);
    expect(strike(down, "stand", 500).mute).toBe(3);
    const busy = { ...UNHARMED, forming: 2000 };
    expect(strike(busy, "stand", 1000).player.sheetless).toBe(3500);
  });

  it("changes nothing for a miss or a player who is already down", () => {
    expect(strike(UNHARMED, "miss", 0).player).toBe(UNHARMED);
    const down = strike(UNHARMED, "body", 0).player;
    expect(strike(down, "head", 1000)).toEqual({
      player: down,
      mute: 0,
      revenge: false,
    });
    expect(strike(down, "head", 4000).player.hatless).toBe(7000);
    const busy = { ...UNHARMED, forming: 2000 };
    expect(strike(busy, "body", 1000).player).toBe(busy);
  });

  it("lets a player throw back after the third hit, and counts anew", () => {
    const first = strike(UNHARMED, "head", 0);
    const second = strike(first.player, "head", 10);
    const third = strike(second.player, "head", 20);
    expect([first.revenge, second.revenge, third.revenge]).toEqual([
      false,
      false,
      true,
    ]);
    expect(third.player.hits).toBe(0);
  });
});
