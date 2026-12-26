/**
 * The lengths a single written note can have.
 *
 * @module
 */
import type { Fraction } from "./score";
import { fraction } from "./score";

/** A length one note can be drawn with: a note value and its dots. */
export type WrittenLength = {
  /** The note value as a part of a whole note: 1, 2, 4 and so on. */
  value: number;
  dots: number;
  length: Fraction;
};

/** The shortest note value there is: a 128th. */
const SHORTEST = 128;

/** What dots make of a note value. */
const DOTS = [
  { dots: 2, num: 7, den: 4 },
  { dots: 1, num: 3, den: 2 },
  { dots: 0, num: 1, den: 1 },
];

/** Every length one note can have, the longest first. */
const WRITTEN: WrittenLength[] = Array.from(
  { length: Math.log2(SHORTEST) + 1 },
  (_value, power) => 2 ** power,
)
  .flatMap((value) =>
    DOTS.map(({ dots, num, den }) => ({
      value,
      dots,
      length: fraction(num, den * value),
    })),
  )
  .sort((one, other) => size(other.length) - size(one.length));

/**
 * Splits a length into those of single notes.
 *
 * @param length - the length, a part of a whole note
 * @returns the notes that together last as long, the longest first - one if
 *   a single note will do
 */
export function writtenLengths(length: Fraction): WrittenLength[] {
  const parts: WrittenLength[] = [];
  let left = length;
  let next = longestWithin(left);
  while (next) {
    parts.push(next);
    left = difference(left, next.length);
    next = longestWithin(left);
  }
  return parts;
}

/** Adds two lengths. */
export function sum(one: Fraction, other: Fraction): Fraction {
  return fraction(
    one.num * other.den + other.num * one.den,
    one.den * other.den,
  );
}

/** Takes a length off another one. */
export function difference(one: Fraction, other: Fraction): Fraction {
  return sum(one, { num: -other.num, den: other.den });
}

/** A length as a number, to compare it. */
export function size(length: Fraction): number {
  return length.num / length.den;
}

function longestWithin(room: Fraction): WrittenLength | undefined {
  return WRITTEN.find((written) => size(written.length) <= size(room));
}
