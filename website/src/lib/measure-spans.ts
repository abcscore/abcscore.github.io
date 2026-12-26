/**
 * The measures of a tune in the order they are played, and what follows
 * from them: the passage to repeat and the clicks of the metronome.
 *
 * @module
 */

/** A measure as it is played - one inside a repeat comes twice. */
export type MeasureSpan = {
  /** Its number on the sheet: a pickup is 0, the first full measure 1. */
  number: number;
  /** Where it starts and ends in the tune, from 0 to 1. */
  from: number;
  to: number;
};

/** A stretch of the tune, from 0 to 1. */
export type Passage = Pick<MeasureSpan, "from" | "to">;

/** A click of the metronome. */
export type Click = {
  /** When it comes, from 0 to 1. */
  at: number;
  /** Whether a measure starts with it. */
  accent: boolean;
};

/** What abcjs knows about the time of a note. */
type Timing = {
  milliseconds?: number;
  measureNumber?: number;
  measureStart?: boolean;
};

/** How much a measure may differ from a full one, as a share of it. */
const TOLERANCE = 0.02;

/**
 * Finds the measures of a drawn tune.
 *
 * @param timings - the times abcjs worked out for the notes
 * @param total - the length of the tune in milliseconds
 * @param full - the share of a full measure in the tune, from 0 to 1
 * @returns the measures in the order they sound - none for an empty tune
 */
export function measureSpans(
  timings: readonly Timing[],
  total: number,
  full: number,
): MeasureSpan[] {
  const starts = timings
    .filter((timing, index) => index === 0 || timing.measureStart)
    .map(({ milliseconds = 0, measureNumber = 0 }) => ({
      at: milliseconds / total,
      measureNumber,
    }))
    .filter(({ at }) => at < 1);
  const spans = starts.map(({ at, measureNumber }, index) => ({
    number: measureNumber + 1,
    from: at,
    to: starts[index + 1]?.at ?? 1,
  }));
  const pickup = spans.length > 1 && isShort(spans[0], full);
  return total > 0
    ? spans.map((span) => ({ ...span, number: span.number - Number(pickup) }))
    : [];
}

/**
 * The passage between two measures of the sheet.
 *
 * @param spans - the measures as they are played
 * @param first - the number of the first one
 * @param last - the number of the last one, included
 * @returns the passage the first time it sounds - null if there is none
 */
export function passageOf(
  spans: readonly MeasureSpan[],
  first: number,
  last: number,
): Passage | null {
  const start = spans.findIndex(({ number }) => number >= first);
  const end = spans.findIndex(
    ({ number }, index) => index >= start && number >= last,
  );
  return start >= 0
    ? {
        from: spans[start].from,
        to: (spans[end] ?? spans[spans.length - 1]).to,
      }
    : null;
}

/**
 * The clicks of the metronome for a whole tune.
 *
 * @remarks
 * A pickup counts towards the measure after it. If a repeat cuts a measure
 * in two, its second part goes on counting.
 *
 * @param spans - the measures as they are played
 * @param beat - the share of a beat in the tune, from 0 to 1
 * @param full - the share of a full measure in the tune, from 0 to 1
 */
export function clicksOf(
  spans: readonly MeasureSpan[],
  beat: number,
  full: number,
): Click[] {
  return spans.flatMap((span, index) => {
    const before = spans[index - 1];
    const length = span.to - span.from;
    const goesOn = before
      ? length + before.to - before.from < full * (1 + TOLERANCE)
      : isShort(span, full);
    const count = Math.ceil(length / beat - TOLERANCE);
    // What is missing of a pickup is missing at its start.
    const start = before ? span.from : span.to - count * beat;
    return Array.from({ length: count }, (_click, number) => ({
      at: start + number * beat,
      accent: number === 0 && !goesOn,
    })).filter(({ at }) => at >= span.from - beat * TOLERANCE);
  });
}

function isShort({ from, to }: Passage, full: number): boolean {
  return to - from < full * (1 - TOLERANCE);
}
