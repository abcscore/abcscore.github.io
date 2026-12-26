/**
 * Tests for reading and writing ringtones.
 *
 * @module
 */
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { fixAbcProblems } from "../editor/abc-problems";
import { tonesOf } from "../tone-sound";
import { editRtttl } from "./edit";
import { exportRtttl, exportRtttlVoices } from "./export";
import { isRtttlFileName, ringtonesIn } from "./format";
import { highlightRtttl, highlightRtttlLines } from "./highlight";
import { importRtttl, readRtttl } from "./import";
import { findRtttlProblems } from "./problems";

const HEADER = "X:1\nT:Probe\nM:4/4\nL:1/8\nQ:1/4=110\n";

/** The music lines of an imported ringtone. */
function musicOf(rtttl: string): string {
  return (
    importRtttl(rtttl, "Datei")
      ?.split(/^K:.*\n/m)[1]
      .trim() ?? ""
  );
}

/** The notes of an exported voice, without name and defaults. */
function notesOf(abc: string, voice = "1"): string | undefined {
  return exportRtttl(abc, voice, "Datei")?.split(":")[2];
}

describe("isRtttlFileName", () => {
  it("knows ringtones by their ending", () => {
    expect(isRtttlFileName("Lied.RTTTL")).toBe(true);
    expect(isRtttlFileName("lied.rtx")).toBe(true);
    expect(isRtttlFileName("lied.abc")).toBe(false);
    expect(isRtttlFileName(".rtttl")).toBe(false);
  });
});

describe("importRtttl", () => {
  it("reads name, tempo, lengths, octaves and rests", () => {
    expect(importRtttl("Probe:d=8,o=5,b=110:c,4d,e.,16p,2f4", "x")).toBe(
      "X:1\nT:Probe\nM:4/4\nL:1/8\nQ:1/4=110\nV:1 clef=treble\nK:C\n" +
        "c d2 e3/ z/ F3- | F |]\n",
    );
  });

  it("takes the defaults of the format for what is missing", () => {
    expect(importRtttl(":: c", "Datei")).toContain("T:Datei");
    expect(importRtttl(":: c", "Datei")).toContain("Q:1/4=63");
    expect(musicOf(":: c")).toBe("c'2 |]");
  });

  it("reads the dot on both sides of the octave", () => {
    expect(musicOf("a:d=4,o=5,b=100:c.6")).toBe(musicOf("a:d=4,o=5,b=100:c6."));
  });

  it("chooses the key with the fewest accidentals", () => {
    const abc = importRtttl("a:d=4,o=5,b=100:a#4,c,d,d#,f,g,a,a#", "x");
    expect(abc).toContain("K:Bb\nB2 c2 d2 e2 | f2 g2 a2 b2 |]");
  });

  it("rejects what is no ringtone", () => {
    for (const text of [
      "",
      "X:1\nT:A\nK:C\nCDE|",
      "a:d=4,o=5,b=100:p",
      "a:d=4,o=5,b=100:",
    ]) {
      expect(importRtttl(text, "x"), text).toBeNull();
    }
  });
});

describe("readRtttl", () => {
  it("leaves out what cannot be read", () => {
    const text = "a:d=3,o=5,b=100: 4c ,x, 4d,16";
    const ringtone = readRtttl(text, "x");
    expect(ringtone.abc).toContain("K:C\nc2 d2 |]");
  });

  it("tells where every note is written in the ABC text", () => {
    const text = "a:d=2,o=5,b=100:\n c., 1d,8p,8a#";
    const { abc, notes } = readRtttl(text, "x");
    expect(
      notes.map((note) => [
        text.slice(note.start, note.end),
        note.places.map((place) => abc?.slice(place.start, place.end)),
      ]),
    ).toEqual([
      ["c.", ["c6"]],
      ["1d", ["d2-", "d6"]],
      ["8p", ["z"]],
      ["8a#", ["b"]],
    ]);
  });
});

/** Every problem as "severity place -> text of the fix". */
function problemsOf(text: string): string[] {
  return findRtttlProblems(text).map(
    ({ severity, start, end, fix }) =>
      `${severity} ${text.slice(start, end)} -> ${fix ? fix.text || "remove" : "none"}`,
  );
}

/** A ringtone with all suggestions taken. */
function fixed(text: string): string {
  return fixAbcProblems(text, findRtttlProblems(text));
}

describe("findRtttlProblems", () => {
  const START = "a:d=4,o=5,b=100:";

  it("finds nothing in a sound ringtone", () => {
    expect(findRtttlProblems(`${START}c,8d#6,16p.,2a.4,b.7,1C\n`)).toEqual([]);
    expect(findRtttlProblems("a::c")).toEqual([]);
    expect(findRtttlProblems("a:d=8,o=5,b=100,l=15,s=N:c")).toEqual([]);
    expect(findRtttlProblems("")).toEqual([]);
  });

  it("suggests what was meant", () => {
    expect(problemsOf(`${START}3c,eb,8bb6,cb,8.d,4r,c9`)).toEqual([
      "error 3c -> 4c",
      "error eb -> d#",
      "error 8bb6 -> 8a#6",
      "error cb -> b4",
      "error 8.d -> 8d.",
      "error 4r -> 4p",
      "warning c9 -> c7",
    ]);
    expect(problemsOf("a:d=5,o=3,b=0:c")).toEqual([
      "error d=5 -> d=4",
      "warning o=3 -> o=4",
      "error b=0 -> b=63",
    ]);
  });

  it("warns of what not every player knows", () => {
    expect(problemsOf(`${START}h,e#,b#,c3,d,,e`)).toEqual([
      "warning h -> b",
      "warning e# -> f",
      "warning b# -> c6",
      "warning c3 -> c4",
      "warning , -> remove",
    ]);
  });

  it("takes out what makes no sense, with one comma", () => {
    expect(fixed(`${START}x,c,16,d,yy`)).toBe(`${START}c,d`);
    expect(fixed(`${START}c,x,yy`)).toBe(`${START}c,`);
    expect(findRtttlProblems(fixed(`${START}c,x,yy`))).toEqual([]);
  });

  it("sees missing sections and adds the defaults", () => {
    expect(fixed("c,d,e")).toBe(":d=4,o=6,b=63:c,d,e");
    expect(fixed("Lied:c,d")).toBe("Lied:d=4,o=6,b=63:c,d");
    expect(problemsOf("kein Ton")).toEqual(["error kein Ton -> none"]);
    expect(problemsOf(START)).toEqual([`error ${START} -> none`]);
  });

  it("tells line and column", () => {
    const [problem] = findRtttlProblems(`${START}\nc, x`);
    expect([problem.line, problem.column]).toEqual([2, 4]);
  });
});

describe("highlightRtttl", () => {
  it("splits a ringtone into its parts", () => {
    expect(
      highlightRtttl("Ab 1:d=8,o=5:16a#.4,p ?")
        .map(({ kind, text }) => `${kind}=${text}`)
        .join(" "),
    ).toBe(
      "name=Ab 1 joint=: key=d= value=8 joint=, key=o= value=5 joint=: " +
        "length=16 note=a# length=. octave=4 joint=, rest=p plain=  plain=?",
    );
  });

  it("loses nothing of the text", () => {
    for (const text of ["", "abc", "a:b", "a:d=4:c:x\n,,"]) {
      const joined = highlightRtttl(text).map((token) => token.text);
      expect(joined.join("")).toBe(text);
    }
  });
});

describe("highlightRtttlLines", () => {
  it("has the lines of the text", () => {
    for (const text of ["", "a:d=4:c\n", "a:\nd=4:c,\n\n d\nb:d=4:c"]) {
      const lines = highlightRtttlLines(text).map((line) =>
        line.map((token) => token.text).join(""),
      );
      expect(lines.join("\n")).toBe(text);
    }
  });
});

describe("tonesOf", () => {
  it("gives every note its frequency and a gap behind it", () => {
    const abc = importRtttl("a:d=4,o=4,b=60:a,a5,p,1a#", "x") ?? "";
    const [tones] = tonesOf(abcjs.parseOnly(abc)[0], 4);
    expect(tones.map((tone) => Math.round(tone.frequency))).toEqual([
      440, 880, 466,
    ]);
    expect(tones.map((tone) => tone.start)).toEqual([0, 1, 3]);
    expect(tones.map((tone) => tone.end)).toEqual([0.97, 1.97, 6.97]);
  });
});

describe("editRtttl", () => {
  const TEXT = "Probe:d=8,o=5,b=110:c,4d,e,2p,1c.,p\n";

  /** Replaces a part of the ABC text and takes that over. */
  function edited(from: string, to: string): string | undefined {
    const ringtone = readRtttl(TEXT, "x");
    const abc = ringtone.abc ?? "";
    const place = abc.indexOf(from, abc.indexOf("K:") + 4);
    const next = abc.slice(0, place) + to + abc.slice(place + from.length);
    const edit = editRtttl(TEXT, ringtone, next, place, "x");
    const nextAbc = readRtttl(edit?.text ?? "", "x").abc;
    return edit
      ? `${edit.text}@${nextAbc?.slice(edit.cursor ?? 0).split(" ")[0]}`
      : undefined;
  }

  it("changes only the note that was changed", () => {
    expect(edited("d2", "f2")).toBe("Probe:d=8,o=5,b=110:c,4f,e,2p,1c.,p\n@f2");
    expect(edited("d2", "D,2")).toBe(
      "Probe:d=8,o=5,b=110:c,4d3,e,2p,1c.,p\n@D,2",
    );
  });

  it("does nothing for what RTTTL cannot tell", () => {
    expect(edited("d2", "d2 |")).toBeUndefined();
  });

  it("keeps a ringtone without a name without one", () => {
    const ringtone = readRtttl(":d=4,o=5,b=100:c", "Datei");
    const abc = (ringtone.abc ?? "").replace("c2", "d2");
    expect(editRtttl(":d=4,o=5,b=100:c", ringtone, abc, null, "Datei")).toEqual(
      { text: ":d=4,o=5,b=100:d", cursor: null },
    );
  });
});

describe("exportRtttl", () => {
  it("writes name, defaults and notes with flats as sharps", () => {
    expect(exportRtttl(`${HEADER}K:Bb\nF c/B/ F B2 z2 e|]\n`, "1", "x")).toBe(
      "Probe:d=8,o=4,b=110:f,16c5,16a#,f,4a#,4p,d#5",
    );
  });

  it("joins ties and splits lengths the format lacks", () => {
    expect(notesOf(`${HEADER}K:C\nC4-|C2 F4-F|]\n`)).toBe("c.,f,8f");
  });

  it("plays repeats out", () => {
    expect(notesOf(`${HEADER}K:C\n|:c2 d2:|\n`)).toBe("c,d,c,d");
  });

  it("keeps the highest note of chords and layers", () => {
    expect(notesOf(`${HEADER}K:C\n[CEG]4 c4 & E8|]\n`)).toBe("g,c5");
  });

  it("does not drift in triplets", () => {
    const notes = `${HEADER}K:C\n(3ccc (3ccc (3ccc (3ccc | d8|]\n`;
    const back = importRtttl(exportRtttl(notes, "1", "x") ?? "", "x");
    expect(back).toMatch(/ \| d8 \|\]\n$/);
  });

  it("writes the voice that was asked for, low ones octaves higher", () => {
    const abc = `${HEADER}K:C\nV:1\nc8|]\nV:2\nz4 C,,4|]\n`;
    expect(notesOf(abc, "1")).toBe("c");
    expect(exportRtttl(abc, "2", "x")).toBe("Probe:d=2,o=4,b=110:p,c");
  });

  it("counts the tempo in quarters", () => {
    const abc = "X:1\nT:A:B, C\nM:6/8\nL:1/8\nQ:3/8=60\nK:C\nc3 d3|]\n";
    expect(exportRtttl(abc, "1", "x")).toBe("A B C:d=4,o=5,b=90:c.,d.");
  });

  it("has nothing to write for a voice of rests", () => {
    expect(exportRtttl(`${HEADER}K:C\nz8|]\n`, "1", "x")).toBeNull();
  });

  it("gives back a ringtone that was imported", () => {
    const rtttl = "Probe:d=8,o=5,b=110:c,d#,16p,16f#.,2g,4a.4,1p,c6,32d,b4";
    const first = importRtttl(rtttl, "x") ?? "";
    expect(abcjs.parseOnly(first)[0].warnings).toBeUndefined();
    const again = importRtttl(exportRtttl(first, "1", "x") ?? "", "x");
    expect(again).toBe(first);
  });
});

describe("several voices", () => {
  const DEFAULTS = "d=4,o=5,b=100";
  const TWO = `Lied - Hoch:${DEFAULTS}:c,d,e,f,g\nLied - Tief:${DEFAULTS}:c4,1p,2d4\n`;

  /** The ringtones of a text, blanks around them left out. */
  function linesOf(text: string): string[] {
    return ringtonesIn(text).map(({ start, end }) =>
      text.slice(start, end).trim(),
    );
  }

  it("finds one ringtone on every line", () => {
    expect(linesOf(TWO)).toHaveLength(2);
    expect(linesOf("\n\na:d=4:c\n\n\nb:d=4:d\n")).toEqual([
      "a:d=4:c",
      "b:d=4:d",
    ]);
    expect(linesOf("a:d=4:\nc,\nd\n,e")).toHaveLength(1);
    expect(linesOf("a:\nd=4:\nc")).toHaveLength(1);
    // While the second one is being typed.
    expect(linesOf("a:d=4:c\nBa")).toHaveLength(2);
    expect(linesOf("a:d=4:c\nBass:c")).toHaveLength(2);
    expect(ringtonesIn("")).toEqual([{ start: 0, end: 0 }]);
  });

  it("makes one tune of them, named by what the names share", () => {
    expect(importRtttl(TWO, "x")).toBe(
      "X:1\nT:Lied\nM:4/4\nL:1/8\nQ:1/4=100\n" +
        'V:1 clef=treble name="Hoch"\nV:2 clef=treble name="Tief"\nK:C\n' +
        "V:1\nc2 d2 e2 f2 | g2 |]\nV:2\nC2 z6 | z2 D4 |]\n",
    );
    const other = importRtttl(`A:${DEFAULTS}:c\nB:${DEFAULTS}:d`, "Datei");
    expect(other).toContain("T:Datei\n");
    expect(other).toContain('name="B"');
    const same = importRtttl(`A:${DEFAULTS}:c\nA:${DEFAULTS}:d`, "Datei");
    expect(same).toContain("T:A\n");
  });

  it("tells where the notes of every voice are written", () => {
    const { abc, notes } = readRtttl(TWO, "x");
    const last = notes.at(-1);
    expect(TWO.slice(last?.start, last?.end)).toBe("2d4");
    expect(
      last?.places.map(({ start, end }) => abc?.slice(start, end)),
    ).toEqual(["D4"]);
  });

  it("leaves out a voice that cannot be read yet", () => {
    const abc = importRtttl(`${TWO}Bass`, "x");
    expect(abc).toBe(importRtttl(TWO, "x"));
  });

  it("plays all voices at once", () => {
    const [tune] = abcjs.parseOnly(importRtttl(TWO, "x") ?? "");
    const voices = tonesOf(tune, 4);
    expect(voices.map((tones) => tones.map((tone) => tone.start))).toEqual([
      [0, 1, 2, 3, 4],
      [0, 5],
    ]);
  });

  it("changes only the voice that was changed", () => {
    const loose = TWO.replace("c,d,e", "c, 4d ,e");
    const ringtone = readRtttl(loose, "x");
    const abc = ringtone.abc ?? "";
    const next = abc.replace("D4", "E4");
    const edit = editRtttl(loose, ringtone, next, next.indexOf("E4"), "x");
    expect(edit?.text).toBe(loose.replace("2d4", "2e4"));
    const nextAbc = importRtttl(edit?.text ?? "", "x");
    expect(nextAbc?.slice(edit?.cursor ?? 0)).toMatch(/^E4/);
  });

  it("changes the title in every name", () => {
    const ringtone = readRtttl(TWO, "x");
    const next = (ringtone.abc ?? "").replace("T:Lied", "T:Neu");
    expect(editRtttl(TWO, ringtone, next, null, "x")?.text).toBe(
      TWO.replaceAll("Lied", "Neu"),
    );
  });

  it("exports them into one file and reads them back", () => {
    const abc = `${HEADER}K:C\nV:1\nc4 d4|]\nV:2\nz8|]\nV:3\nE8|]\n`;
    const voices = [
      { id: "1", name: "Horn: 1" },
      { id: "2", name: "Pause" },
      { id: "3", name: "Tuba" },
    ];
    const file = exportRtttlVoices(abc, voices, "x");
    expect(file).toBe(
      "Probe - Horn 1:d=2,o=5,b=110:c,d\nProbe - Tuba:d=1,o=4,b=110:e",
    );
    expect(importRtttl(file ?? "", "x")).toContain("V:1\nc4 d4 |]\nV:2\nE8 |]");
    expect(exportRtttlVoices(abc, [voices[1]], "x")).toBeNull();
  });

  it("finds problems in every voice at their place in the file", () => {
    const text = TWO.replace("1p", "xx");
    const [problem, ...others] = findRtttlProblems(text);
    expect(others).toEqual([]);
    expect(text.slice(problem.start, problem.end)).toBe("xx");
    expect([problem.line, problem.column]).toEqual([2, 30]);
    expect(findRtttlProblems(fixed(text))).toEqual([]);
  });

  it("warns of a tempo that differs from the first voice", () => {
    for (const settings of ["d=4,b=90,o=5", "d=4,o=5", ""]) {
      const text = `a:${DEFAULTS}:c\nb:${settings}:d`;
      expect(findRtttlProblems(text).map(({ kind }) => kind)).toEqual([
        "rtttlTempo",
      ]);
      expect(fixed(text).split("\n")[1]).toContain("b=100");
      expect(findRtttlProblems(fixed(text))).toEqual([]);
    }
  });

  it("colours every line as a ringtone", () => {
    const names = highlightRtttl(TWO).filter(({ kind }) => kind === "name");
    expect(names.map(({ text }) => text)).toEqual([
      "Lied - Hoch",
      "Lied - Tief",
    ]);
  });
});
