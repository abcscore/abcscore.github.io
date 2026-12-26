import { describe, expect, it } from "vitest";
import { PlayAlong } from "./play-along";

/** Plays pitches against notes of half a second, heard every 50 ms. */
function play(wanted: number[][], heard: (number | null)[]): string {
  const verdicts: string[] = [];
  const judge = new PlayAlong((id, right) =>
    verdicts.push(`${id}${right ? "+" : "-"}`),
  );
  for (let now = 0; now <= wanted.length * 500 + 200; now += 50) {
    if (now % 500 === 0) {
      const pitches = wanted[now / 500];
      judge.expect(pitches?.length ? { id: now / 500, pitches } : null, now);
    }
    // The player follows a moment later.
    judge.hear(heard[Math.floor((now - 150) / 500)] ?? null, now);
  }
  return verdicts.join(" ");
}

describe("PlayAlong", () => {
  it("tells right notes from wrong and missing ones", () => {
    expect(play([[60], [62], [64]], [60, 61, null])).toBe("0+ 1- 2-");
  });

  it("does not mind the octave, and takes any note of a chord", () => {
    expect(play([[60], [60, 64]], [48, 76])).toBe("0+ 1+");
  });

  it("does not judge rests", () => {
    expect(play([[60], [], [62]], [60, 70, 62])).toBe("0+ 2+");
  });

  it("forgets what was asked for", () => {
    const verdicts: number[] = [];
    const judge = new PlayAlong((id) => verdicts.push(id));
    judge.expect({ id: 1, pitches: [60] }, 0);
    judge.hear(60, 200);
    judge.reset();
    judge.expect(null, 300);
    judge.hear(null, 900);
    expect(verdicts).toEqual([]);
  });
});
