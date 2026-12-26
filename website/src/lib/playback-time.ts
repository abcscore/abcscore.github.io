/**
 * Turning beats and tempo into the times the player shows.
 *
 * @module
 */

const SECONDS_PER_MINUTE = 60;

/** Digits of the seconds in a clock time, e.g. the `05` of `1:05`. */
const SECOND_DIGITS = 2;

/**
 * How long a tune takes at a given tempo.
 *
 * @param totalBeats - length of the tune in beats
 * @param tempo - beats per minute
 * @returns the length in seconds, 0 for a tempo that makes no sense
 */
export function durationSeconds(totalBeats: number, tempo: number): number {
  return tempo > 0 ? (totalBeats / tempo) * SECONDS_PER_MINUTE : 0;
}

/**
 * Formats a time span the way a player shows it.
 *
 * @param seconds - the time span, fractions are cut off
 * @returns minutes and seconds, e.g. `1:05`
 */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / SECONDS_PER_MINUTE);
  const rest = String(whole % SECONDS_PER_MINUTE).padStart(SECOND_DIGITS, "0");
  return `${minutes}:${rest}`;
}
