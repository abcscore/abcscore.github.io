import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { jumpSignOf, jumpText } from "./jump-signs";
import type { MeasureSpan } from "./measure-spans";
import { playedOrder, signsOf } from "./played-order";

const HEAD = "X:1\nM:4/4\nL:1/4\nK:C\n";

/**
 * The measures in the order they sound. Without a sheet abcjs works out no
 * times, so the test plays the repeats out itself.
 *
 * @param music - measures of any notes
 * @param passes - the measures, counted from 0, with all repeats
 */
function played(music: string, passes: number[]): number[] {
  const abc = HEAD + music;
  const [tune] = abcjs.parseOnly(abc);
  const measures: { startChar: number; duration: number }[][] = [[]];
  for (const line of tune.lines) {
    for (const element of line.staff?.[0].voices?.[0] ?? []) {
      const { el_type, startChar, duration } = element as unknown as {
        el_type: string;
        startChar: number;
        duration: number;
      };
      if (el_type === "bar" && measures.at(-1)?.length) {
        measures.push([]);
      } else if (el_type === "note") {
        measures.at(-1)?.push({ startChar, duration });
      }
    }
  }
  const total = passes.length;
  const spans: MeasureSpan[] = passes.map((number, index) => ({
    number,
    from: index / total,
    to: (index + 1) / total,
  }));
  const timings = passes.flatMap((number, index) => {
    let at = index;
    return measures[number].map(({ startChar, duration }) => {
      const milliseconds = at;
      at += duration;
      return { milliseconds, startCharArray: [startChar] };
    });
  });
  return playedOrder(signsOf(tune), timings, spans, total).flatMap(
    ({ from, to }) => {
      const first = Math.round(from * total * 4) / 4;
      const last = to * total;
      const found: number[] = [];
      for (let at = first; at < last - 0.01; at++) {
        found.push(passes[Math.floor(at)] + (at % 1));
      }
      return found;
    },
  );
}

describe("playedOrder", () => {
  it("leaves a tune without signs alone", () => {
    expect(played("A4|B4|c4|]", [0, 1, 2])).toEqual([0, 1, 2]);
  });

  it("plays D.C. al Fine to the Fine", () => {
    expect(played("A4|B4!fine!|c4|d4!D.C.alfine!|]", [0, 1, 2, 3])).toEqual([
      0, 1, 2, 3, 0, 1,
    ]);
    expect(played('A4|"^Fine"B4|c4|"^D.C. al Fine"d4|]', [0, 1, 2, 3])).toEqual(
      [0, 1, 2, 3, 0, 1],
    );
  });

  it("plays no repeats after the jump, and the second ending", () => {
    expect(played("|:A4|1B4:|2c4!fine!|d4!D.C.!|]", [0, 1, 0, 2, 3])).toEqual([
      0, 1, 0, 2, 3, 0, 2,
    ]);
  });

  it("goes from the segno to the coda", () => {
    expect(
      played(
        "A4|!segno!B4|c4!dacoda!|d4!D.S.alcoda!|!coda!e4|f4|]",
        [0, 1, 2, 3, 4, 5],
      ),
    ).toEqual([0, 1, 2, 3, 1, 2, 4, 5]);
  });

  it("takes the first of two coda signs for the way out", () => {
    expect(played("A4|!coda!B4|c4!D.C.!|!coda!d4|]", [0, 1, 2, 3])).toEqual([
      0, 1, 2, 0, 1, 3,
    ]);
  });

  it("goes on behind a D.C. that leads nowhere else", () => {
    expect(played("A4|B4!D.C.!|c4|]", [0, 1, 2])).toEqual([0, 1, 0, 1, 2]);
  });

  it("goes on behind a Fine as long as another jump follows", () => {
    expect(
      played("A4!fine!|B4!D.C.alfine!|c4!D.C.alfine!|]", [0, 1, 2]),
    ).toEqual([0, 1, 0, 2, 0]);
  });

  it("follows a jump behind a coda", () => {
    expect(
      played(
        "A4!dacoda!|B4!dacoda!|c4!D.C.alcoda!|!coda!d4!D.C.alcoda!|!coda!e4|]",
        [0, 1, 2, 3, 4],
      ),
    ).toEqual([0, 1, 2, 0, 3, 0, 1, 4]);
  });

  it("goes back to the nearest segno", () => {
    expect(
      played("!segno!A4|B4!D.S.!|!segno!c4|d4!D.S.!|e4|]", [0, 1, 2, 3, 4]),
    ).toEqual([0, 1, 0, 1, 2, 3, 2, 3, 4]);
  });

  it("follows a jump written twice at one place once", () => {
    expect(played('A4|"^D.C."B4!D.C.!|c4|]', [0, 1, 2])).toEqual([
      0, 1, 0, 1, 2,
    ]);
  });

  it("does not stop at a Fine behind the jump", () => {
    expect(played("A4|B4!D.C.!|c4!fine!|]", [0, 1, 2])).toEqual([
      0, 1, 0, 1, 2,
    ]);
  });
});

describe("jumpSignOf", () => {
  it.each([
    ["D.C. al Fine", "D.C.alfine"],
    ["Da Capo al Fine", "D.C.alfine"],
    ["dacapo", "D.C."],
    ["D.S. al Coda", "D.S.alcoda"],
    ["dal segno", "D.S."],
    ["To Coda", "dacoda"],
    ["FINE", "fine"],
    ["Coda", "coda"],
    ["Dm7", null],
    ["D", null],
    ["Finale", null],
    ["Discofox", null],
  ])("reads %s", (text, sign) => {
    expect(jumpSignOf(text)).toBe(sign);
  });

  it("reads what it writes", () => {
    expect(jumpSignOf(jumpText("D.S.alcoda"))).toBe("D.S.alcoda");
    expect(jumpSignOf(jumpText("dacoda"))).toBe("dacoda");
  });
});
