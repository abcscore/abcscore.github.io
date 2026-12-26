/**
 * Tests for importing MuseScore files as ABC text.
 *
 * @module
 */
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { findAbcProblems } from "../editor/abc-problems";
import { importMuseScore } from "./import";

/** A chord of single notes, each as "pitch:name" with more in it. */
function chord(type: string, notes: string[], extra = "", inNote = ""): string {
  return `<Chord>${extra}<durationType>${type}</durationType>${notes
    .map((note) => {
      const [pitch, tpc] = note.split(":");
      return `<Note>${inNote}<pitch>${pitch}</pitch><tpc>${tpc}</tpc></Note>`;
    })
    .join("")}</Chord>`;
}

const rest = (type: string): string =>
  `<Rest><durationType>${type}</durationType></Rest>`;

const START = "<next><location><fractions>1/4</fractions></location></next>";
const END = "<prev><location><fractions>-1/4</fractions></location></prev>";

/** A part with one staff. */
function part(name: string, instrument = "", staff = ""): string {
  return `<Part><Staff>${staff}</Staff><Instrument><longName>${name}</longName>${instrument}</Instrument></Part>`;
}

/** A file with parts and the measures of every staff. */
function file(parts: string[], staves: string[], version = "4.60"): Uint8Array {
  return strToU8(
    `<?xml version="1.0" encoding="UTF-8"?><museScore version="${version}"><Score>
    <metaTag name="workTitle">Aus den Angaben</metaTag>${parts.join("")}${staves
      .map((staff, index) => `<Staff id="${index + 1}">${staff}</Staff>`)
      .join("")}</Score></museScore>`,
  );
}

const measure = (voice: string, extra = ""): string =>
  `<Measure>${extra}<voice>${voice}</voice></Measure>`;

/** The lines of music of an import, behind the header. */
function musicOf(bytes: Uint8Array): string[] {
  const abc = importMuseScore(bytes) ?? "";
  expect(findAbcProblems(abc)).toEqual([]);
  return abc
    .slice(abc.indexOf("\nK:"))
    .trim()
    .split("\n")
    .map((line) => line.trim());
}

const HEAD = `<KeySig><concertKey>-2</concertKey></KeySig><TimeSig><sigN>3</sigN><sigD>4</sigD></TimeSig>`;

describe("importMuseScore", () => {
  it("reads the signs that lead elsewhere", () => {
    const note =
      "<Chord><durationType>whole</durationType><Note><pitch>72</pitch><tpc>14</tpc></Note></Chord>";
    const marker = (label: string): string =>
      `<Marker><label>${label}</label></Marker>`;
    const staff = [
      measure(note, marker("segno")),
      measure(note, marker("coda")),
      measure(
        note,
        "<Jump><text>D.S. al Coda</text><jumpTo>segno</jumpTo><playUntil>coda</playUntil></Jump>",
      ),
      measure(note, marker("codab")),
    ].join("");
    expect(musicOf(file([part("Horn")], [staff])).join(" ")).toContain(
      "!segno!c8 | c8 !dacoda!| c8 !D.S.alcoda!| !coda!c8 |]",
    );
  });

  it("reads title, tempo, signs, words, tuplets and layers", () => {
    const staff =
      `<VBox><Text><style>title</style><text><b>Pro</b>be</text></Text><Text><style>composer</style><text>Ich</text></Text></VBox>` +
      measure(
        `${HEAD}<Harmony><harmonyInfo><name>m7</name><root>12</root></harmonyInfo></Harmony><Tempo><tempo>1.5</tempo></Tempo><Dynamic><subtype>p</subtype></Dynamic>` +
          chord(
            "quarter",
            ["70:12"],
            `<Lyrics><syllabic>begin</syllabic><text>Hal</text></Lyrics><Lyrics><no>1</no><text>zwei</text></Lyrics><Spanner type="Slur"><Slur/>${START}</Spanner>`,
          ) +
          "<Tuplet><normalNotes>2</normalNotes><actualNotes>3</actualNotes></Tuplet>" +
          chord(
            "eighth",
            ["72:14"],
            `<Lyrics><text>lo</text></Lyrics><Spanner type="Slur">${END}</Spanner>`,
          ) +
          chord("eighth", ["74:16"]) +
          chord("eighth", ["76:18"]) +
          "<endTuplet/>" +
          rest("quarter"),
        "<startRepeat/>",
      ) +
      `<Measure><endRepeat>2</endRepeat><voice>${chord("eighth", ["79:15"], "<appoggiatura/>")}<Fermata><subtype>fermataAbove</subtype></Fermata>${chord("half", ["65:13", "70:12"], "<dots>1</dots><Articulation><subtype>articStaccatoAbove</subtype></Articulation>")}</voice><voice><location><fractions>1/4</fractions></location>${chord("half", ["58:12"])}</voice></Measure>`;
    const abc = importMuseScore(file([part("Flöte")], [staff])) ?? "";
    expect(abc.split("\n").map((line) => line.trim())).toEqual([
      "X:1",
      "T:Probe",
      "C:Ich",
      "M:3/4",
      "L:1/8",
      "Q:1/4=90",
      'V:1 clef=treble name="Flöte"',
      "K:Bb",
      '|: "Bbm7"!p!(B2 (3:2:3c)d=e z2 | !fermata!.{g}[FB]6 & x2 B,4 :|',
      "w: Hal-lo",
      "w: zwei",
      "",
    ]);
    expect(findAbcProblems(abc)).toEqual([]);
  });

  it("writes instruments as they sound, also those of MuseScore 3", () => {
    const trumpet =
      "<transposeDiatonic>-1</transposeDiatonic><transposeChromatic>-2</transposeChromatic>";
    const notes = measure(
      `<KeySig><accidental>2</accidental></KeySig>${chord("whole", ["70:12"])}`,
    );
    const flute = measure(chord("whole", ["72:14"]));
    const bytes = file(
      [part("Flöte"), part("Trompete", trumpet)],
      [flute, notes],
      "3.02",
    );
    expect(musicOf(bytes)).toEqual(["K:C", "V:1", "c8 |]", "V:2", "_B8 |]"]);
  });

  it("takes repeats of the first staff over to the others", () => {
    const plain = measure(chord("whole", ["60:14"]));
    const first =
      measure(chord("whole", ["72:14"]), "<startRepeat/>") +
      measure(chord("whole", ["72:14"]), "<endRepeat>2</endRepeat>");
    const music = musicOf(file([part("A"), part("B")], [first, plain + plain]));
    expect(music).toEqual([
      "K:C",
      "V:1",
      "|: c8 | c8 :|",
      "V:2",
      "|: C8 | C8 :|",
    ]);
  });

  it("reads ties, endings, changes and hairpins over the bar line", () => {
    const volta = (number: number): string =>
      `<Spanner type="Volta"><Volta><endings>${number}</endings></Volta>${START}</Spanner>`;
    const staff =
      measure(
        volta(1) +
          `<Spanner type="HairPin"><HairPin><subtype>0</subtype></HairPin>${START}</Spanner>` +
          chord(
            "whole",
            ["72:14"],
            "",
            `<Spanner type="Tie"><Tie/>${START}</Spanner>`,
          ),
        "<endRepeat>2</endRepeat>",
      ) +
      measure(
        `<Spanner type="Volta">${END}</Spanner>${volta(2)}<Spanner type="HairPin">${END}</Spanner><Dynamic><subtype>f</subtype></Dynamic>` +
          chord(
            "whole",
            ["72:14"],
            "",
            `<Spanner type="Tie">${END}</Spanner>`,
          ) +
          "<BarLine><subtype>double</subtype></BarLine><Clef><concertClefType>F</concertClefType></Clef>",
      ) +
      measure(
        `<KeySig><concertKey>1</concertKey></KeySig><TimeSig><sigN>2</sigN><sigD>4</sigD></TimeSig><Rest><durationType>measure</durationType><duration>2/4</duration></Rest>`,
      ) +
      measure("<MeasureRepeat><subtype>1</subtype></MeasureRepeat>");
    expect(musicOf(file([part("A")], [staff]))[1]).toBe(
      "[1 !<(!c8- :| [2 !<)!!f!c8 || [K:C clef=bass] [K:G] [M:2/4] z4 | z4 |]",
    );
  });

  it("gives drums their sound and their place", () => {
    const drums =
      '<Drum pitch="36"><head>normal</head><line>7</line></Drum><Drum pitch="42"><head>cross</head><line>-1</line></Drum>';
    const staff = measure(
      chord("half", ["36:14", "42:20"]) + chord("half", ["56:14"]),
    );
    const abc = importMuseScore(
      file(
        [part("Schlagzeug", drums, '<StaffType group="percussion"/>')],
        [staff],
      ),
    );
    expect(abc).toContain("%%percmap F 36\n%%percmap g 42 x\n%%percmap B 56\n");
    expect(abc).toContain("clef=perc");
    expect(abc).toContain("[Fg]4 B4 |]");
  });

  it("beams the notes of a beat unless the file says otherwise", () => {
    const eighth = (mode = ""): string =>
      chord("eighth", ["72:14"], mode && `<BeamMode>${mode}</BeamMode>`);
    const staff = measure(
      eighth() +
        eighth() +
        eighth() +
        eighth("no") +
        eighth("begin") +
        eighth("mid") +
        eighth("mid") +
        eighth("mid"),
    );
    expect(musicOf(file([part("A")], [staff]))[1]).toBe("cc c c cccc |]");
  });

  it("reads the whole score out of a compressed file", () => {
    const score = file([part("A")], [measure(chord("whole", ["72:14"]))]);
    const other = file([part("B")], [measure(rest("whole"))]);
    const bytes = zipSync({
      "Excerpts/0_B/B.mscx": other,
      "score.mscx": score,
      "audiosettings.json": strToU8("{}"),
    });
    expect(importMuseScore(bytes)).toBe(importMuseScore(score));
    expect(importMuseScore(bytes)).toContain("T:Aus den Angaben");
  });

  it("refuses what it cannot read", () => {
    expect(importMuseScore(file([part("A")], [""], "2.06"))).toBeNull();
    expect(importMuseScore(strToU8("PK kaputt"))).toBeNull();
    expect(importMuseScore(strToU8("<html></html>"))).toBeNull();
    expect(importMuseScore(new Uint8Array())).toBeNull();
  });
});
