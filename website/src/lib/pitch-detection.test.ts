import { describe, expect, it } from "vitest";
import { detectPitch, noteOf } from "./pitch-detection";

const RATE = 48000;

/** A tone with overtones, as a brass instrument has them. */
function tone(
  frequency: number,
  strengths = [0.3, 0.5, 0.4, 0.2],
): Float32Array {
  return Float32Array.from({ length: 4096 }, (_none, at) =>
    strengths.reduce(
      (sum, strength, index) =>
        sum +
        (strength / 3) *
          Math.sin((2 * Math.PI * frequency * (index + 1) * at) / RATE),
      0,
    ),
  );
}

describe("detectPitch", () => {
  it.each([29.14, 43.65, 116.54, 233.08, 440, 932.33, 2093])(
    "hears a tone of %d hertz",
    (frequency) => {
      const heard = noteOf(detectPitch(tone(frequency), RATE) ?? 0);
      const right = noteOf(frequency);
      expect(heard.pitch).toBe(right.pitch);
      expect(Math.abs(heard.cents - right.cents)).toBeLessThan(5);
    },
  );

  it("does not take an overtone for the tone", () => {
    const heard = detectPitch(tone(116.54, [0.05, 0.6, 0.5, 0.4]), RATE);
    expect(heard).toBeCloseTo(116.54, 0);
  });

  it("hears nothing in silence and noise", () => {
    let seed = 1;
    const noise = Float32Array.from({ length: 4096 }, () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647 - 0.5;
    });
    expect(detectPitch(new Float32Array(4096), RATE)).toBeNull();
    expect(detectPitch(noise, RATE)).toBeNull();
  });
});

describe("noteOf", () => {
  it("tells how far a tone is off", () => {
    expect(noteOf(440)).toEqual({ pitch: 69, cents: 0 });
    expect(noteOf(443, 443)).toEqual({ pitch: 69, cents: 0 });
    expect(noteOf(446).cents).toBeCloseTo(23.4, 1);
    expect(noteOf(233.08).pitch).toBe(58);
  });
});
