/**
 * Hearing which note is played: finds the pitch of a single tone in a
 * short piece of sound, and how far it is off.
 *
 * @module
 */

/** A note with how far a tone is off, 100 for a half step. */
export type HeardNote = {
  /** The nearest note as a MIDI number. */
  pitch: number;
  /** From -50 to 50, negative for too low. */
  cents: number;
};

/** The usual pitch of the A above middle C, in hertz. */
export const USUAL_PITCH = 440;
/** The MIDI number of that A. */
const CONCERT_A = 69;

const SEMITONES = 12;
const CENTS = 100;

/** The lowest and the highest tone that is looked for, in hertz. */
const LOWEST = 27;
const HIGHEST = 2500;

/** How loud a sound has to be to count, 1 for the loudest there is. */
const QUIET = 0.005;

/**
 * How much a sound may differ from itself one wave later. Noise differs
 * much more.
 */
const LARGEST_DIFFERENCE = 0.15;

/**
 * Finds the pitch of a tone.
 *
 * @remarks
 * This is the YIN method: it moves the sound against itself until it fits
 * again. The first good fit is the length of a wave - later ones are
 * several waves.
 *
 * @param samples - the sound; 4096 samples reach down to the lowest tuba
 * @param sampleRate - samples a second
 * @returns the pitch in hertz - null for silence, noise and several tones
 */
export function detectPitch(
  samples: Float32Array,
  sampleRate: number,
): number | null {
  const longest = Math.min(
    Math.floor(sampleRate / LOWEST),
    Math.floor(samples.length / 2),
  );
  const shortest = Math.floor(sampleRate / HIGHEST);
  const width = samples.length - longest;
  let frequency: number | null = null;
  if (loudness(samples) >= QUIET) {
    const differences = differencesOf(samples, longest, width);
    let lag = shortest;
    while (lag < longest && differences[lag] > LARGEST_DIFFERENCE) {
      lag++;
    }
    // Down to the bottom of the dip.
    while (lag + 1 < longest && differences[lag + 1] < differences[lag]) {
      lag++;
    }
    if (lag + 1 < longest) {
      frequency = sampleRate / (lag + bottomOffset(differences, lag));
    }
  }
  return frequency;
}

/**
 * The note a tone is closest to.
 *
 * @param frequency - the pitch in hertz
 * @param concertPitch - the A above middle C in hertz
 */
export function noteOf(
  frequency: number,
  concertPitch = USUAL_PITCH,
): HeardNote {
  const exact = CONCERT_A + SEMITONES * Math.log2(frequency / concertPitch);
  const pitch = Math.round(exact);
  return { pitch, cents: (exact - pitch) * CENTS };
}

/** How much the sound differs from itself, by how far it is moved. */
function differencesOf(
  samples: Float32Array,
  longest: number,
  width: number,
): Float32Array {
  const differences = new Float32Array(longest);
  let sum = 0;
  differences[0] = 1;
  for (let lag = 1; lag < longest; lag++) {
    let difference = 0;
    for (let at = 0; at < width; at++) {
      const step = samples[at] - samples[at + lag];
      difference += step * step;
    }
    sum += difference;
    // In comparison to the shorter ways, or no way at all would fit best.
    differences[lag] = sum > 0 ? (difference * lag) / sum : 1;
  }
  return differences;
}

/** Where between the samples the bottom of a dip lies. */
function bottomOffset(differences: Float32Array, lag: number): number {
  const [before, at, after] = [lag - 1, lag, lag + 1].map(
    (index) => differences[index],
  );
  const bend = before - 2 * at + after;
  return bend > 0 ? (before - after) / (2 * bend) : 0;
}

function loudness(samples: Float32Array): number {
  const energy = samples.reduce((sum, sample) => sum + sample * sample, 0);
  return Math.sqrt(energy / samples.length);
}
