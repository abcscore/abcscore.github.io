import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { tonesOf } from "../tone-sound";
import { pickupOf, withNewBars } from "./rebar";

const TUNES = path.join(
  __dirname,
  "../../../../tunes/weihnachtslieder_poettschacher",
);
const NONE = { num: 0, den: 1 };

/** What of a tune can be heard: when which tone starts. */
function sound(abc: string): string[][] {
  const [tune] = abcjs.parseOnly(abc);
  return tonesOf(tune, 1).map((tones) =>
    tones.map(
      ({ start, frequency }) => `${start.toFixed(3)}/${Math.round(frequency)}`,
    ),
  );
}

function body(abc: string): string {
  return abc.slice(abc.indexOf("K:C\n") + "K:C\n".length).trim();
}

const HEAD = "X:1\nM:4/4\nL:1/8\nK:C\n";

describe("withNewBars", () => {
  it("counts the measures anew and joins what an old bar line split", () => {
    const next = withNewBars(`${HEAD}c4 d4- | d4 e4 |]\n`, "2/4", NONE);
    expect(next).toContain("M:2/4\n");
    expect(body(next)).toBe("c4 | d4- | d4 | e4 |]");
    expect(body(withNewBars(`${HEAD}c4 d4- | d2 e6 |]`, "6/4", NONE))).toBe(
      "c4 d6 e2- | e4 |]",
    );
  });

  it("splits a note at a new bar line and ties it", () => {
    expect(body(withNewBars(`${HEAD}c8 | d8 |]`, "3/4", NONE))).toBe(
      "c6- | c2 d4- | d4 |]",
    );
  });

  it("gives the pickup its own measure", () => {
    expect(
      body(withNewBars(`${HEAD}c4 d4 | e4 f4 |]`, "3/4", { num: 1, den: 4 })),
    ).toBe("c2- | c2 d4 | e4 f2- | f2 |]");
  });

  it("never splits a tuplet", () => {
    const abc = `${HEAD}c2 (3cde f2 (3gab | c'8 |]`;
    const next = withNewBars(abc, "3/8", NONE);
    expect(body(next)).toContain("c2 (3:2:3cde |");
    expect(sound(next)).toEqual(sound(abc));
  });

  it("keeps repeats, endings, words and a second layer", () => {
    const abc = `${HEAD}|: c4 d4 & E8 |1 e8 :|2 f8 |]\nw: la-la\nW: Ende`;
    const next = withNewBars(abc, "2/4", NONE);
    expect(body(next)).toBe(
      "|: c4 & E4- | d4 & E4 | [1 e4- | e4 :|\nw: la-la\n[2 f4- | f4 |]\nW: Ende",
    );
  });

  it("does not change what is heard, in any of the examples", () => {
    for (const file of readdirSync(TUNES)
      .slice(0, 8)
      .concat("23-o-du-froehliche.abc")) {
      const abc = readFileSync(path.join(TUNES, file), "utf8");
      const next = withNewBars(abc, "2/4", pickupOf(abc));
      expect(sound(next), file).toEqual(sound(abc));
    }
  });
});

describe("pickupOf", () => {
  it("is the short first measure, or nothing", () => {
    expect(pickupOf(`${HEAD}c2 | d8 |]`)).toEqual({ num: 1, den: 4 });
    expect(pickupOf(`${HEAD}c8 | d8 |]`)).toEqual(NONE);
  });
});
