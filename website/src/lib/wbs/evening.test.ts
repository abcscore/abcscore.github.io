/**
 * Tests for the game of the simulator.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { Evening } from "./evening";
import {
  advance,
  avert,
  conditionsOf,
  COOLDOWN_SECONDS,
  counter,
  finish,
  newEvening,
  nextRound,
  readyIn,
  REMEDY_COST,
  STARTING_COINS,
  WARNING_SECONDS,
} from "./evening";

const STEP = 0.25;
const first = (): number => 0;

/** Lets an evening run for some seconds, always picking the first trouble. */
function run(evening: Evening, seconds: number): Evening {
  let next = evening;
  for (let passed = 0; passed < seconds; passed += STEP) {
    next = advance(next, STEP, first);
  }
  return next;
}

describe("an evening", () => {
  it("starts calm, with everybody there and a little change", () => {
    const evening = newEvening();
    expect(evening.crowd).toBe(1);
    expect(evening.coins).toBe(STARTING_COINS);
    expect(conditionsOf(evening).wind).toBe(0);
    expect(conditionsOf(evening).alcohol).toBe(0);
  });

  it("fills the hat while all is well", () => {
    const evening = run(newEvening(), 4);
    expect(evening.coins).toBeGreaterThan(STARTING_COINS + 1);
    expect(evening.crowd).toBe(1);
  });

  it("announces trouble before it strikes", () => {
    const warned = run(newEvening(), 5.5);
    expect(warned.looming?.trouble).toBe("wind");
    expect(warned.active).toEqual([]);
    const struck = run(warned, WARNING_SECONDS);
    expect(struck.looming).toBeNull();
    expect(struck.active).toEqual(["wind"]);
    expect(conditionsOf(struck).wind).toBeGreaterThan(0);
  });

  it("loses its audience when nothing is done", () => {
    const evening = run(newEvening(), 120);
    expect(evening.over).toBe(true);
    expect(evening.crowd).toBe(0);
    expect(advance(evening, STEP, first)).toBe(evening);
  });

  it("gets harder with every round", () => {
    const troubled = run(newEvening(), 9);
    expect(conditionsOf(nextRound(troubled)).wind).toBeGreaterThan(
      conditionsOf(troubled).wind,
    );
  });
});

describe("a remedy", () => {
  it("ends the trouble and then needs a while", () => {
    const troubled = run(newEvening(), 9);
    const helped = counter(troubled, "wind");
    expect(helped.active).toEqual([]);
    expect(helped.coins).toBeCloseTo(troubled.coins - REMEDY_COST.wind);
    expect(readyIn(helped, "wind")).toBe(COOLDOWN_SECONDS);
    expect(counter(helped, "wind")).toBe(helped);
    expect(readyIn(run(helped, COOLDOWN_SECONDS), "wind")).toBe(0);
  });

  it("keeps announced trouble from striking", () => {
    const warned = run(newEvening(), 5.5);
    const averted = run(counter(warned, "wind"), WARNING_SECONDS);
    expect(averted.active).toEqual([]);
  });

  it("lets the audience come back", () => {
    const troubled = run(newEvening(), 20);
    expect(troubled.crowd).toBeLessThan(1);
    const calm = { ...troubled, active: [], looming: null, nextAt: Infinity };
    expect(run(calm, 5).crowd).toBeGreaterThan(troubled.crowd);
  });

  it("costs its price even when it was not needed", () => {
    const calm = run(newEvening(), 4.5);
    const wasted = counter(calm, "cold");
    expect(wasted.coins).toBeCloseTo(calm.coins - REMEDY_COST.cold, 5);
  });

  it("cannot be used while the hat does not hold its price", () => {
    const broke = { ...run(newEvening(), 9), coins: 1 };
    expect(counter(broke, "wind")).toBe(broke);
  });

  it("is not needed for trouble that is chased away", () => {
    const warned = run(newEvening(), 5.5);
    const chased = avert(warned, "wind");
    expect(chased.looming).toBeNull();
    expect(readyIn(chased, "wind")).toBe(0);
    expect(avert(warned, "snow")).toBe(warned);
    const struck = run(warned, WARNING_SECONDS);
    expect(avert(struck, "wind").active).toEqual([]);
  });

  it("does nothing once the evening is over", () => {
    const over = finish(run(newEvening(), 9));
    expect(counter(over, "wind")).toBe(over);
  });
});
