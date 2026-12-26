/**
 * Random numbers that repeat for the same seed, so a performance can be
 * rendered again unchanged.
 *
 * @module
 */

/** A source of random numbers from 0 (inclusive) to 1 (exclusive). */
export type Random = () => number;

/** Constants of the mulberry32 generator. */
const INCREMENT = 0x6d2b79f5;
const SHIFT_A = 15;
const SHIFT_B = 7;
const SHIFT_C = 14;
const MIX = 61;
const RANGE = 4294967296;

/**
 * Makes a random source that always yields the same numbers for a seed.
 *
 * @param seed - any integer
 * @returns the random source
 */
export function seededRandom(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (state + INCREMENT) >>> 0;
    let mixed = Math.imul(state ^ (state >>> SHIFT_A), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> SHIFT_B), mixed | MIX);
    return ((mixed ^ (mixed >>> SHIFT_C)) >>> 0) / RANGE;
  };
}

/**
 * A number from -1 to 1 that is more often near 0.
 *
 * @param random - the random source
 * @returns the sum of two uniform numbers, centred on 0
 */
export function spread(random: Random): number {
  return random() + random() - 1;
}
