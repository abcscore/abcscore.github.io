/**
 * Tests for the valves written under the notes.
 *
 * @module
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { toSource } from "./abc-voices";
import { tonesOf } from "./tone-sound";
import { toWritten } from "./transposition";
import { withValves } from "./valves";

const TUNES = path.join(
  __dirname,
  "../../../tunes/weihnachtslieder_poettschacher",
);

const HEAD = "X:1\nM:4/4\nL:1/4\nK:C\n";

/** The numbers under the notes, one after another. */
function valves(
  abc: string,
  ...how: ["c" | "b" | "es" | "f", number?]
): string {
  const { abc: text } = withValves({ abc, stretches: [] }, ...how);
  return [...text.matchAll(/"_(\d+)"/g)].map(([, own]) => own).join(" ");
}

describe("withValves", () => {
  it("knows the scale of every tuning", () => {
    expect(valves(`${HEAD}CDEF|GABc|]`, "c")).toBe("0 13 12 1 0 12 2 0");
    // A trumpet in B flat reads these notes as the scale of C.
    expect(valves(`${HEAD}_B,CD_E|FGA_B|]`, "b")).toBe("0 13 12 1 0 12 2 0");
    expect(valves(`${HEAD}_EFG_A|_BA_B2|]`, "es")).toBe("0 1 0 1 0 2 0");
    expect(valves(`${HEAD}F,G,A,_B,|CDEF|]`, "f")).toBe("0 1 0 1 0 12 2 0");
  });

  it("goes by the sound, however the notes are written", () => {
    const abc = `${HEAD}_B,CD_E|]`;
    expect(valves(toWritten(abc, "b"), "b", -2)).toBe(valves(abc, "b"));
  });

  it("takes a low voice up", () => {
    expect(valves(`${HEAD}C,,D,,E,,F,,|]`, "c")).toBe("0 13 12 1");
  });

  it("leaves out rests, chords, drums and what a tie leads to", () => {
    expect(valves(`${HEAD}G2-G z|[CE]4|]`, "c")).toBe("0");
    expect(valves("X:1\nL:1/4\nV:1 clef=perc\nK:C\nV:1\nCDEF|]", "c")).toBe("");
  });

  it("writes them right in front of the notes", () => {
    const abc = `${HEAD}"G"!f!{a}(G2 (3DEF)|]`;
    const { abc: text } = withValves({ abc, stretches: [] }, "c");
    expect(text).toContain('"G"!f!{a}("_0"G2 (3"_13"D"_12"E"_1"F)|]');
  });

  it("still leads back to the tune", () => {
    const abc = `${HEAD}CD|EF|]`;
    const drawn = withValves(
      { abc, stretches: [{ drawn: 0, source: 0, length: abc.length }] },
      "c",
    );
    const [tune] = abcjs.parseOnly(drawn.abc);
    const starts = tune.lines[0].staff?.[0].voices?.[0].map((element) =>
      toSource(drawn, (element as { startChar: number }).startChar),
    );
    const own = abc.indexOf("CD|");
    expect(starts).toEqual([0, 1, 2, 3, 4, 5].map((offset) => own + offset));
  });

  it("changes nothing of the sound, in all examples", () => {
    for (const file of readdirSync(TUNES)) {
      const abc = readFileSync(path.join(TUNES, file), "utf8");
      const text = withValves({ abc, stretches: [] }, "b").abc;
      const sound = (source: string): unknown =>
        tonesOf(abcjs.parseOnly(source)[0], 1);
      expect(sound(text), file).toEqual(sound(abc));
      expect(text, file).toContain('"_12"');
    }
  });
});
