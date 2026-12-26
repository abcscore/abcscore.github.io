/**
 * Bringing played notes onto the grid notes are written in: starts and ends
 * move to the next sixteenth or triplet, and overlaps become voices.
 *
 * @module
 */
import { groupBy } from "./group-by";

/** A note or chord between two places, counted in {@link UNITS}. */
export type Chord = { start: number; end: number; pitches: number[] };

/** A note between two places, in quarter notes. */
export type Played = { start: number; end: number; pitch: number };

/** How many parts a quarter note has: enough for 32nds and triplets. */
export const UNITS = 24;

/**
 * The grids of a beat, by the parts they divide it into - and how much
 * closer to the notes one has to be than the one before it to be taken.
 */
const GRIDS = [
  { parts: 4, handicap: 0 },
  { parts: 3, handicap: 0.02 },
  { parts: 8, handicap: 0.04 },
  { parts: 6, handicap: 0.045 },
];

/** A gap or an overlap up to a sixteenth is only the way it was played. */
const PLAYED_GAP = 6;

/** How early a note may come and still count for the next beat. */
const EARLY = 0.08;

/** Voices that share a staff. */
const LAYERS = 2;

/** The longest note of a drum: its sound does not depend on the length. */
const DRUM_LENGTH = UNITS;

/**
 * Moves notes onto the grid.
 *
 * @param notes - the notes of one voice
 * @returns the chords in their order; they may overlap
 */
export function quantized(notes: readonly Played[]): Chord[] {
  const beats = groupBy(notes, ({ start }) => beatOf(start));
  const grids = new Map(
    [...beats].map(([beat, own]) => [beat, gridOf(own.map((n) => n.start))]),
  );
  const onGrid = (time: number): number => {
    const beat = beatOf(time);
    const parts = grids.get(beat) ?? GRIDS[0].parts;
    return Math.round((time - beat) * parts) * (UNITS / parts) + beat * UNITS;
  };
  const chords = new Map<string, Chord>();
  for (const { start, end, pitch } of notes) {
    const from = onGrid(start);
    const parts = grids.get(beatOf(start)) ?? GRIDS[0].parts;
    const to = Math.max(onGrid(end), from + UNITS / parts);
    const key = `${from}-${to}`;
    const chord = chords.get(key) ?? { start: from, end: to, pitches: [] };
    if (!chord.pitches.includes(pitch)) {
      chord.pitches.push(pitch);
    }
    chords.set(key, chord);
  }
  return [...chords.values()].sort(
    (one, other) =>
      one.start - other.start ||
      Math.max(...other.pitches) - Math.max(...one.pitches),
  );
}

/**
 * Parts chords that overlap into voices without overlaps.
 *
 * @param chords - the chords in their order
 * @returns one voice, or two if the notes need them
 */
export function layered(chords: readonly Chord[]): Chord[][] {
  const starts = [...new Set(chords.map(({ start }) => start))];
  const layers: Chord[][] = Array.from({ length: LAYERS }, () => []);
  for (const chord of chords) {
    const next = starts.find((start) => start > chord.start) ?? Infinity;
    const own = { ...chord, end: smoothed(chord, next) };
    const ends = layers.map((layer) => layer.at(-1)?.end ?? 0);
    const free = ends.findIndex((end) => end <= own.start);
    if (free >= 0) {
      layers[free].push(own);
    } else {
      // No voice is free: the one that started first gives way.
      const [yielding] = [...layers].sort(
        (one, other) => (one.at(-1)?.start ?? 0) - (other.at(-1)?.start ?? 0),
      );
      const last = yielding[yielding.length - 1];
      if (last.start < own.start) {
        last.end = own.start;
        yielding.push(own);
      } else {
        last.pitches.push(...own.pitches);
      }
    }
  }
  return layers.filter((layer) => layer.length > 0);
}

/**
 * The strokes of the drums, one after another.
 *
 * @param chords - the chords in their order
 * @returns one voice in which every stroke lasts until the next, at most a
 *   quarter
 */
export function struck(chords: readonly Chord[]): Chord[] {
  const strokes = [...groupBy(chords, ({ start }) => start)];
  return strokes.map(([start, together], index) => ({
    start,
    end: Math.min(strokes[index + 1]?.[0] ?? Infinity, start + DRUM_LENGTH),
    pitches: [...new Set(together.flatMap(({ pitches }) => pitches))],
  }));
}

/** The end of a chord without what comes from the way it was played. */
function smoothed({ start, end }: Chord, next: number): number {
  const gap = Math.abs(next - end);
  // A short note with a rest of the same length is meant that way.
  return gap <= PLAYED_GAP && 2 * gap < next - start ? next : end;
}

/** The beat a time belongs to - also if it comes a little early. */
function beatOf(time: number): number {
  return Math.floor(time + EARLY);
}

/** The grid that lies closest to the starts of the notes of a beat. */
function gridOf(starts: readonly number[]): number {
  const cost = ({ parts, handicap }: (typeof GRIDS)[number]): number =>
    handicap +
    starts.reduce(
      (sum, start) =>
        sum + Math.abs(start * parts - Math.round(start * parts)) / parts,
      0,
    ) /
      starts.length;
  return GRIDS.reduce((best, grid) => (cost(grid) < cost(best) ? grid : best))
    .parts;
}
