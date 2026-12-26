import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import type { JumpSign } from "../jump-signs";
import type { Mark, Span } from "./marks";
import { withSpanToggled } from "./marks";
import { runCommand } from "./score-commands";
import { scoreItems } from "./score-items";
import { runOnAll } from "./selection";

const HEAD = "X:1\nM:4/4\nL:1/8\nK:C\n";

function itemsOf(abc: string): ReturnType<typeof scoreItems> {
  return scoreItems(abcjs.parseOnly(abc)[0], (position) => position);
}

/** Sets a sign at the element with a number, and gives the music. */
function marked(music: string, index: number, mark: Mark): string | undefined {
  const abc = HEAD + music;
  const edit = runCommand(abc, itemsOf(abc)[index], { kind: "mark", mark });
  return edit?.abc.slice(HEAD.length);
}

function spanned(
  music: string,
  from: number,
  to: number,
  span: Span,
): string | undefined {
  const abc = HEAD + music;
  const items = itemsOf(abc).slice(from, to + 1);
  return withSpanToggled(abc, items, span)?.abc.slice(HEAD.length);
}

describe("the mark command", () => {
  it("puts a sign at a note and takes it away again", () => {
    expect(marked("A B |", 1, "staccato")).toBe("A .B |");
    expect(marked("A .B |", 1, "staccato")).toBe("A B |");
    expect(marked("A LB |", 1, "accent")).toBe("A B |");
    expect(marked('"C"A2 B |', 0, "fermata")).toBe('"C"!fermata!A2 B |');
  });

  it("lets one volume replace the other", () => {
    expect(marked("!p!.A B |", 0, "f")).toBe(".!f!A B |");
    expect(marked("!p!A B |", 0, "p")).toBe("A B |");
  });

  it("leaves chord symbols and grace notes with dots alone", () => {
    expect(marked('"a.b"{g}A B |', 0, "staccato")).toBe('"a.b"{g}.A B |');
  });

  it("does nothing at a bar line", () => {
    expect(marked("A B |", 2, "f")).toBeUndefined();
  });

  it("goes to all selected notes, a volume to the first alone", () => {
    const abc = `${HEAD}A .B c |`;
    const items = itemsOf(abc).slice(0, 3);
    const run = (mark: Mark): string | undefined =>
      runOnAll(abc, items, { kind: "mark", mark })?.abc.slice(HEAD.length);
    expect(run("staccato")).toBe(".A .B .c |");
    expect(run("mf")).toBe("!mf!A .B c |");
  });
});

describe("the jump command", () => {
  const jumped = (music: string, index: number, sign: JumpSign): string => {
    const abc = HEAD + music;
    const range = itemsOf(abc)[index];
    const edit = runCommand(abc, range, { kind: "jump", sign });
    return edit?.abc.slice(HEAD.length) ?? "";
  };

  it("puts a sign at a bar line or a note and takes it away again", () => {
    expect(jumped("A B |]", 2, "fine")).toBe("A B !fine!|]");
    expect(jumped("A B !fine!|]", 2, "fine")).toBe("A B |]");
    expect(jumped("A B |]", 0, "segno")).toBe("!segno!A B |]");
    expect(jumped('A B "^D.C. al Fine"|]', 2, "D.C.alfine")).toBe("A B |]");
  });
});

describe("withSpanToggled", () => {
  it.each<[Span, string]>([
    ["louder", "!<(!A B !<)!c d |"],
    ["softer", "!>(!A B !>)!c d |"],
    ["slur", "(A B c) d |"],
    ["tuplet", "(3A B c d |"],
  ])("writes %s and takes it away again", (span, expected) => {
    expect(spanned("A B c d |", 0, 2, span)).toBe(expected);
    expect(spanned(expected, 0, 2, span)).toBe("A B c d |");
  });

  it("lets one hairpin replace the other", () => {
    expect(spanned("!<(!A B !<)!c d |", 0, 2, "softer")).toBe(
      "!>(!A B !>)!c d |",
    );
  });

  it("finds brackets in front of other signs", () => {
    expect(spanned("(3!p!A B c d |", 0, 2, "tuplet")).toBe("!p!A B c d |");
    expect(spanned("(!p!A B) c d |", 0, 1, "slur")).toBe("!p!A B c d |");
  });

  it("keeps ties and knows tuplets of other sizes", () => {
    expect(spanned("A B-|B c |", 0, 1, "slur")).toBe("(A B-)|B c |");
    expect(spanned("A2 B c d |", 0, 1, "tuplet")).toBe("(3:2:2A2 B c d |");
  });

  it("fits no single note, and no triplet across a bar line", () => {
    expect(spanned("A B | c d |", 0, 0, "slur")).toBeUndefined();
    expect(spanned("A B | c d |", 0, 3, "tuplet")).toBeUndefined();
    expect(spanned("A B c d |", 0, 1, "tuplet")).toBeUndefined();
  });

  it("leaves the same notes selected", () => {
    const abc = `${HEAD}A B c d |`;
    const edit = withSpanToggled(abc, itemsOf(abc).slice(0, 3), "louder");
    const [items, places] = [
      itemsOf(edit?.abc ?? ""),
      [edit?.anchor, edit?.cursor],
    ];
    const chosen = places.map((place = -1) =>
      items.findIndex(({ start, end }) => start <= place && place < end),
    );
    expect(chosen).toEqual([0, 2]);
  });
});
