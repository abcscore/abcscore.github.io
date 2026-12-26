/**
 * The order in which the parts of a tune sound if it has signs like
 * "D.C. al Fine". Repeats and endings are not its business: abcjs plays
 * them out already.
 *
 * @module
 */
import type { TuneObject } from "abcjs";
import type { JumpSign } from "./jump-signs";
import { jumpSignOf } from "./jump-signs";
import type { MeasureSpan, Passage } from "./measure-spans";

/** What abcjs knows of an element that can carry a sign. */
type SignedElement = {
  el_type?: string;
  startChar?: number;
  decoration?: string[];
  chord?: { name: string }[];
};

/** When the notes of a tune start. */
type Timing = { milliseconds?: number; startCharArray?: (number | null)[] };

/** A sign with the notes around it, by where they start in the text. */
export type PlacedSign = {
  sign: JumpSign;
  /** Whether it stands at a bar line. */
  atBar: boolean;
  /** The note it stands at - at a bar line the one before. */
  note: number;
  /** The note it stands at - at a bar line the one after. */
  next: number;
  /** The note that follows on the first of the two. */
  follower: number;
};

/** Places closer than this are the same one. */
const ROUNDING = 1e-6;

/** Stands for a note that is not there. */
const NOWHERE = -1;

/**
 * Finds the signs of a tune that send the player elsewhere.
 *
 * @param tune - the tune as abcjs read it
 * @returns the signs in the order of the first voice that has any
 */
export function signsOf(tune: Pick<TuneObject, "lines">): PlacedSign[] {
  const voices = new Map<string, SignedElement[]>();
  for (const line of tune.lines) {
    (line.staff ?? []).forEach((staff, staffIndex) => {
      (staff.voices ?? []).forEach((elements, voiceIndex) => {
        const key = `${staffIndex}.${voiceIndex}`;
        voices.set(key, [
          ...(voices.get(key) ?? []),
          ...(elements as SignedElement[]),
        ]);
      });
    });
  }
  return (
    [...voices.values()].map(signsOfVoice).find((signs) => signs.length > 0) ??
    []
  );
}

/**
 * Works out what sounds after what.
 *
 * @remarks
 * After a jump the repeats are not played again, as musicians do: only the
 * last time through counts. Every jump is followed once, in the order they
 * are reached. A Fine ends the tune, unless there is another jump behind the
 * one that led to it: then the tune goes on there, as in a rondo.
 *
 * @param signs - the signs of the tune
 * @param timings - when its notes start, with all repeats
 * @param measures - its measures in the order abcjs plays them
 * @param total - the length of the tune in milliseconds
 * @returns the passages to play one after another - only one, from 0 to 1,
 *   for a tune without a jump
 */
export function playedOrder(
  signs: readonly PlacedSign[],
  timings: readonly Timing[],
  measures: readonly MeasureSpan[],
  total: number,
): Passage[] {
  const jumps = signs
    .filter(({ sign }) => /^D\.[CS]\./.test(sign))
    .map((jump) => ({ jump, end: endsOf(jump).at(-1) ?? 0 }))
    .sort((one, other) => one.end - other.end);
  /** The ways out and the codas that were taken already. */
  const taken = new Set<PlacedSign>();
  const order: Passage[] = [];
  let at: number | null = 0;
  for (const { jump, end } of jumps) {
    // A coda may have led past a jump, or two signs stand for the same one.
    if (at !== null && end > at + ROUNDING) {
      const more = jumps.some((other) => other.end > end + ROUNDING);
      const { passages, next } = again(jump, end, more);
      order.push({ from: at, to: end }, ...passages);
      at = next;
    }
  }
  return joined([
    ...order,
    ...(at !== null && at < 1 - ROUNDING ? [{ from: at, to: 1 }] : []),
  ]);

  /**
   * What is played once a jump is reached.
   *
   * @param jump - the jump
   * @param end - where it stands
   * @param more - whether there is another one behind it
   * @returns the passages, and where to go on - null for the end
   */
  function again(
    jump: PlacedSign,
    end: number,
    more: boolean,
  ): { passages: Passage[]; next: number | null } {
    const start = jump.sign.startsWith("D.S.") ? segnoBefore(end) : 0;
    const within = (sign: PlacedSign): boolean =>
      endsOf(sign).some(
        (out) => out > start + ROUNDING && out <= end + ROUNDING,
      );
    const toCoda = jump.sign.endsWith("alfine") ? undefined : wayOut(within);
    const coda = toCoda && codaBehind(end, toCoda);
    const fine = signs.find((sign) => sign.sign === "fine" && within(sign));
    const stops = fine && !(coda && jump.sign.endsWith("alcoda"));
    let exits: number[] = [];
    if (stops) {
      exits = endsOf(fine);
    } else if (toCoda && coda) {
      exits = endsOf(toCoda);
      taken.add(toCoda).add(coda.sign);
    }
    const { passages, left } = walk(start, end, exits);
    let next: number | null = end;
    if (left && stops) {
      next = more ? end : null;
    } else if (left && coda) {
      next = coda.at;
    }
    return { passages, next };
  }

  /** Where the last segno in front of a place stands - failing that 0. */
  function segnoBefore(end: number): number {
    const places = signs
      .filter(({ sign }) => sign === "segno")
      .flatMap(startsOf)
      .filter((place) => place < end - ROUNDING);
    return Math.max(0, ...places);
  }

  /** The sign where the way to the coda leaves: the next one not taken. */
  function wayOut(
    within: (sign: PlacedSign) => boolean,
  ): PlacedSign | undefined {
    const written = signs.filter(({ sign }) => sign === "dacoda");
    // Without one the first of two coda signs is the way out.
    const ways = (
      written.length > 0 ? written : signs.filter(({ sign }) => sign === "coda")
    ).filter(within);
    return ways.find((sign) => !taken.has(sign)) ?? ways.at(-1);
  }

  /** The first coda behind a jump, with where it starts. */
  function codaBehind(
    end: number,
    toCoda: PlacedSign,
  ): { sign: PlacedSign; at: number } | undefined {
    return signs
      .filter((sign) => sign.sign === "coda" && sign !== toCoda)
      .flatMap((sign) => startsOf(sign).map((at) => ({ sign, at })))
      .filter(({ at }) => at >= end - ROUNDING)
      .sort((one, other) => one.at - other.at)[0];
  }

  /** The measures from one place to another, each the last time it comes. */
  function walk(
    start: number,
    end: number,
    exits: readonly number[],
  ): { passages: Passage[]; left: boolean } {
    const before = measures.filter((span) => span.from < end - ROUNDING);
    const passages: Passage[] = [];
    let left = false;
    let index = before.findLastIndex((span) => span.from <= start + ROUNDING);
    while (index >= 0 && index < before.length && !left) {
      const { number } = before[index];
      const last = before.findLastIndex((span) => span.number === number);
      const span = before[last];
      const offset = passages.length > 0 ? 0 : start - before[index].from;
      const exit = exits.find(
        (at) => at > span.from + offset + ROUNDING && at <= span.to + ROUNDING,
      );
      left = exit !== undefined;
      passages.push({
        from: span.from + offset,
        to: exit ?? Math.min(span.to, end),
      });
      index = last + 1;
    }
    return { passages, left };
  }

  /** Every time the note after a sign starts. */
  function startsOf({ next }: PlacedSign): number[] {
    return timesOf(next);
  }

  /** Every time the part before a sign is over. */
  function endsOf({ sign, atBar, note, follower }: PlacedSign): number[] {
    return timesOf(note).map((at) => {
      const span = measures.findLast(({ from }) => from <= at + ROUNDING);
      const close = span?.to ?? 1;
      // A Fine in the middle of a measure stands at the very last note.
      const cut =
        sign === "fine" && !atBar
          ? timesOf(follower).find((time) => time > at && time < close)
          : undefined;
      return cut ?? close;
    });
  }

  function timesOf(start: number): number[] {
    return timings
      .filter(({ startCharArray }) => startCharArray?.includes(start))
      .map(({ milliseconds = 0 }) => milliseconds / total);
  }
}

/** The signs of one voice with the notes around them. */
function signsOfVoice(elements: readonly SignedElement[]): PlacedSign[] {
  return elements.flatMap((element, index) => {
    const atBar = element.el_type === "bar";
    const before = elements.slice(0, index).findLast(isNote);
    const after = elements.slice(index + 1).find(isNote);
    const texts = [
      ...(element.decoration ?? []),
      ...(element.chord ?? []).map(({ name }) => name),
    ];
    const signs = new Set(
      texts.flatMap((text) => {
        const sign = jumpSignOf(text);
        return sign ? [sign] : [];
      }),
    );
    return [...signs].map((sign) => ({
      sign,
      atBar,
      note: (atBar ? before : element)?.startChar ?? NOWHERE,
      next: (atBar ? after : element)?.startChar ?? NOWHERE,
      follower: after?.startChar ?? NOWHERE,
    }));
  });
}

function isNote({ el_type: type }: SignedElement): boolean {
  return type === "note";
}

/** Puts passages together that follow each other. */
function joined(passages: readonly Passage[]): Passage[] {
  const result: Passage[] = [];
  for (const { from, to } of passages) {
    const last = result.at(-1);
    if (last && Math.abs(last.to - from) < ROUNDING) {
      last.to = to;
    } else {
      result.push({ from, to });
    }
  }
  return result;
}
