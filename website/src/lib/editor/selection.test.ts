import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { movedBySemitones, pitchFor } from "./accidentals";
import type { Command } from "./score-commands";
import type { ScoreItem } from "./score-items";
import { itemAt, scoreItems } from "./score-items";
import { isForAll, runOnAll, selectedItems, textOfItems } from "./selection";

const HEAD = "X:1\nM:4/4\nL:1/8\n";

function itemsOf(abc: string): ScoreItem[] {
  return scoreItems(abcjs.parseOnly(abc)[0], (position) => position);
}

/** The elements from one text to another. */
function between(
  abc: string,
  from: string,
  to: string,
  items = itemsOf(abc),
): ScoreItem[] {
  return selectedItems(items, {
    cursor: abc.lastIndexOf(to),
    anchor: abc.indexOf(from, HEAD.length + 4),
  });
}

function music(abc: string | undefined): string | undefined {
  return abc?.slice(abc.indexOf("\n", abc.indexOf("K:")) + 1).trim();
}

describe("selectedItems", () => {
  const abc = `${HEAD}K:C\nV:1\nc2 d2 | e4 |]\nV:2\nC4 | D4 |]\n`;

  it("holds everything between two places, whichever comes first", () => {
    const items = itemsOf(abc);
    const [one, other] = [abc.indexOf("d2"), abc.indexOf("e4")];
    const forward = selectedItems(items, { cursor: other, anchor: one });
    const back = selectedItems(items, { cursor: one, anchor: other });
    expect(forward).toHaveLength(3);
    expect(back).toEqual(forward);
  });

  it("stays in the voice of the cursor, and knows one or none", () => {
    const items = itemsOf(abc);
    const across = selectedItems(items, {
      cursor: abc.indexOf("D4"),
      anchor: abc.indexOf("d2"),
    });
    expect(new Set(across.map(({ voice }) => voice)).size).toBe(1);
    expect(
      selectedItems(items, { cursor: abc.indexOf("d2"), anchor: null }),
    ).toHaveLength(1);
    expect(selectedItems(items, null)).toEqual([]);
  });
});

describe("runOnAll", () => {
  const abc = `${HEAD}K:C\nc2 d2 z2 e2 |]\n`;
  const run = (
    text: string,
    command: Command,
    from = "c2",
    to = "e2",
  ): ReturnType<typeof runOnAll> =>
    runOnAll(text, between(text, from, to), command);

  it("moves all notes and keeps them selected", () => {
    const edit = run(abc, { kind: "pitch", steps: 7 });
    expect(music(edit?.abc)).toBe("c'2 d'2 z2 e'2 |]");
    const items = itemsOf(edit?.abc ?? "");
    expect(selectedItems(items, edit)).toHaveLength(4);
  });

  it("takes the grace notes along", () => {
    const graced = `${HEAD}K:C\n{^cd}e2 "Cc"f2 |]\n`;
    const edit = run(graced, { kind: "pitch", steps: 1 }, "{^", "f2");
    expect(music(edit?.abc)).toBe('{de}f2 "Cc"g2 |]');
    expect(selectedItems(itemsOf(edit?.abc ?? ""), edit)).toHaveLength(2);
  });

  it("sets lengths, dots and accidentals, off only if all have them", () => {
    const half: Command = {
      kind: "length",
      value: { numerator: 1, denominator: 8 },
    };
    expect(music(run(abc, half)?.abc)).toBe("c d z e |]");
    const sharp: Command = { kind: "accidental", accidental: "^" };
    const mixed = abc.replace("d2", "^d2");
    const all = run(mixed, sharp)?.abc ?? "";
    expect(music(all)).toBe("^c2 ^d2 z2 ^e2 |]");
    expect(music(run(all, sharp, "^c2", "^e2")?.abc)).toBe("c2 d2 z2 e2 |]");
  });

  it("ties and beams up to the last note only", () => {
    const short = `${HEAD}K:C\nc c c c |]\n`;
    const items = itemsOf(short).slice(0, 3);
    expect(music(runOnAll(short, items, { kind: "tie" })?.abc)).toBe(
      "c- c- c c |]",
    );
    expect(music(runOnAll(short, items, { kind: "beam" })?.abc)).toBe(
      "ccc c |]",
    );
  });

  it("turns notes into rests and deletes everything", () => {
    expect(music(run(abc, { kind: "rest" })?.abc)).toBe("z2 z2 z2 z2 |]");
    const gone = run(abc, { kind: "delete" }, "d2", "e2");
    expect(music(gone?.abc)?.replace(/\s+/g, " ")).toBe("c2 |]");
    expect(gone?.anchor).toBeNull();
  });

  it("tells which commands go to all", () => {
    expect(isForAll({ kind: "dot" })).toBe(true);
    expect(isForAll({ kind: "bar" })).toBe(false);
  });
});

describe("textOfItems", () => {
  it("leaves out what stands between the lines of a voice", () => {
    const abc = `${HEAD}K:C\nV:1\nc2 d2 |\nV:2\nC4 |\nV:1\ne4 |]\n`;
    expect(textOfItems(abc, between(abc, "d2", "e4"))).toBe("d2 | e4");
  });
});

describe("movedBySemitones", () => {
  const move = (abc: string, from: string, to: string, by: number): string => {
    const items = itemsOf(abc);
    return movedBySemitones(abc, items, between(abc, from, to, items), by).abc;
  };

  it("spells the new notes to suit the key", () => {
    expect(music(move(`${HEAD}K:C\nc2 e2 g2 |]\n`, "c2", "g2", 1))).toBe(
      "^c2 f2 ^g2 |]",
    );
    expect(music(move(`${HEAD}K:Bb\nB2 c2 f2 |]\n`, "B2", "f2", 1))).toBe(
      "=B2 _d2 _g2 |]",
    );
    expect(music(move(`${HEAD}K:G\nf2 g2 |]\n`, "f2", "g2", -12))).toBe(
      "F2 G2 |]",
    );
  });

  it("knows what an accidental before or a tie does", () => {
    expect(music(move(`${HEAD}K:C\n^c2 c2 e2 |]\n`, "^c2", "^c2", 1))).toBe(
      "d2 ^c2 e2 |]",
    );
    expect(music(move(`${HEAD}K:C\n^f8- | f2 g2 |]\n`, "f2", "f2", 1))).toBe(
      "^f8- | g2 g2 |]",
    );
  });

  it("keeps the sound of the notes that stay", () => {
    expect(music(move(`${HEAD}K:C\nc2 c2 |]\n`, "c2 c2", "c2 c2", 1))).toBe(
      "^c2 =c2 |]",
    );
  });

  it("takes the grace notes along", () => {
    expect(
      music(move(`${HEAD}K:C\n{^cd}e2 "Cc"{/f}c2 c2 |]\n`, "{^", "c2", 2)),
    ).toBe('{^de}^f2 "Cc"{/g}d2 d2 |]');
    expect(music(move(`${HEAD}K:C\n{^f}g2 f2 a2 |]\n`, "a2", "a2", 1))).toBe(
      "{^f}g2 f2 ^a2 |]",
    );
  });

  it("says where a place went", () => {
    const abc = `${HEAD}K:C\nc2 e2 |]\n`;
    const items = itemsOf(abc);
    const own = between(abc, "c2", "e2", items);
    const moved = movedBySemitones(abc, items, own, 1);
    expect(moved.abc.slice(moved.placeOf(abc.indexOf("e2")))).toMatch(/^f2/);
  });
});

describe("pitchFor", () => {
  it("writes the accidental a pitch needs at its place", () => {
    const abc = `${HEAD}K:F\n^c2 d2 | z4 |]\n`;
    const items = itemsOf(abc);
    const at = (text: string): ScoreItem =>
      itemAt(items, abc.indexOf(text)) ?? items[0];
    expect(pitchFor(abc, items, at("d2"), 72)).toEqual({
      step: 7,
      accidental: "=",
    });
    expect(pitchFor(abc, items, at("d2"), 73)).toEqual({
      step: 7,
      accidental: "",
    });
    expect(pitchFor(abc, items, at("z4"), 70)).toEqual({
      step: 6,
      accidental: "",
    });
    expect(pitchFor(abc, items, at("z4"), 71).accidental).toBe("=");
    expect(pitchFor(abc, items, at("z4"), 58).step).toBe(-1);
  });
});
