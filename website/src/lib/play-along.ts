/**
 * Comparing what somebody plays with what the sheet asks for.
 *
 * @module
 */

/** A note the sheet asks for. */
export type WantedNote = {
  /** Tells it from the others, e.g. by its place in the text. */
  id: number;
  /** What it sounds like, as MIDI numbers - any of a chord will do. */
  pitches: readonly number[];
};

/** A note with when it is expected to be heard. */
type Due = { note: WantedNote | null; from: number };

/**
 * How much later a played note is heard than it is asked for, in
 * milliseconds: the way to the ear, the player, the microphone.
 */
const DELAY = 120;

/** How much of a note has to be right - it also has to be found first. */
const ENOUGH = 0.3;

const OCTAVE = 12;

/**
 * Judges one note after another.
 *
 * @remarks
 * The octave does not count: many instruments read their notes in another
 * octave than they sound.
 */
export class PlayAlong {
  private readonly coming: Due[] = [];
  private current: WantedNote | null = null;
  private heard = 0;
  private right = 0;

  /** @param report - told for every note that is over whether it was right */
  constructor(private readonly report: (id: number, right: boolean) => void) {}

  /**
   * The sheet comes to a note.
   *
   * @param note - the note, null for a rest or the end
   * @param now - the time in milliseconds
   */
  expect(note: WantedNote | null, now: number): void {
    this.coming.push({ note, from: now + DELAY });
  }

  /**
   * The microphone was listened to.
   *
   * @param pitch - what was heard as a MIDI number, null for nothing
   * @param now - the time in milliseconds
   */
  hear(pitch: number | null, now: number): void {
    while (this.coming.length > 0 && this.coming[0].from <= now) {
      this.judge();
      this.current = this.coming.shift()?.note ?? null;
    }
    if (this.current) {
      const fits = this.current.pitches.some(
        (wanted) => pitch !== null && (wanted - pitch) % OCTAVE === 0,
      );
      this.heard++;
      this.right += Number(fits);
    }
  }

  /** Forgets what was asked for, e.g. because the playback stopped. */
  reset(): void {
    this.coming.length = 0;
    this.current = null;
    this.heard = 0;
    this.right = 0;
  }

  private judge(): void {
    if (this.current && this.heard > 0) {
      const share = this.right / this.heard;
      this.report(this.current.id, share >= ENOUGH);
    }
    this.heard = 0;
    this.right = 0;
  }
}
