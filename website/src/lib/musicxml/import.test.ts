/**
 * Tests for importing MusicXML files as ABC text.
 *
 * @module
 */
import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { findAbcProblems } from "../editor/abc-problems";
import { importMusicXml } from "./import";
import { parseXml } from "./xml";

/** A note of a MusicXML file. */
function note(
  step: string,
  octave: number,
  duration: number,
  extra = "",
): string {
  const [letter, alter = ""] = step.split(":");
  return `<note><pitch><step>${letter}</step>${
    alter ? `<alter>${alter}</alter>` : ""
  }<octave>${octave}</octave></pitch><duration>${duration}</duration>${extra}</note>`;
}

/** A score in B flat major, 3/4, with a melody and a piano. */
const SCORE = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>Probe &amp; Test</work-title></work>
  <identification><creator type="composer">M. Müller</creator></identification>
  <part-list>
    <score-part id="P1"><part-name>Flöte</part-name><part-abbreviation>Fl.</part-abbreviation></score-part>
    <score-part id="P2"><part-name>Klavier</part-name></score-part>
  </part-list>
  <part id="P1">
    <measure number="0" implicit="yes">
      <attributes><divisions>6</divisions><key><fifths>-2</fifths><mode>major</mode></key>
        <time><beats>3</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>
      <direction><direction-type><dynamics><mf/></dynamics></direction-type><sound tempo="96"/></direction>
      ${note("F", 4, 6, "<lyric number='1'><syllabic>single</syllabic><text>O</text></lyric>")}
    </measure>
    <measure number="1">
      <barline location="left"><repeat direction="forward"/></barline>
      ${note("B:-1", 4, 6, "<notations><slur type='start'/></notations><lyric><syllabic>begin</syllabic><text>Tan</text></lyric>")}
      ${note("E:0", 5, 3, "<accidental>natural</accidental><beam number='1'>begin</beam><notations><slur type='stop'/></notations><lyric><syllabic>end</syllabic><text>ne</text></lyric>")}
      ${note("E:-1", 5, 3, "<beam number='1'>end</beam>")}
      <note><rest/><duration>6</duration></note>
    </measure>
    <measure number="2">
      ${note("C", 5, 2, "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><tuplet type='start'/></notations>")}
      ${note("D", 5, 2, "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>")}
      ${note("E:-1", 5, 2, "<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification><notations><tuplet type='stop'/></notations>")}
      ${note("F", 5, 12, "<tie type='start'/><notations><fermata/></notations>")}
      <barline location="right"><repeat direction="backward"/></barline>
    </measure>
    <measure number="3">
      <attributes><key><fifths>1</fifths></key></attributes>
      ${note("F:1", 5, 9)}
      ${note("G", 5, 9)}
      <barline location="right"><bar-style>light-heavy</bar-style></barline>
    </measure>
  </part>
  <part id="P2">
    <measure number="0" implicit="yes">
      <attributes><divisions>2</divisions><key><fifths>-2</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time>
        <staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      <note><rest/><duration>2</duration><voice>1</voice><staff>1</staff></note>
      <backup><duration>2</duration></backup>
      <note><rest/><duration>2</duration><voice>5</voice><staff>2</staff></note>
    </measure>
    <measure number="1">
      <harmony><root><root-step>B</root-step><root-alter>-1</root-alter></root><kind>major</kind></harmony>
      ${note("B:-1", 3, 6, "<voice>1</voice><staff>1</staff>")}
      <note><chord/><pitch><step>D</step><octave>4</octave></pitch><duration>6</duration><voice>1</voice><staff>1</staff></note>
      <backup><duration>6</duration></backup>
      <forward><duration>2</duration></forward>
      ${note("F", 4, 4, "<voice>2</voice><staff>1</staff>")}
      <backup><duration>6</duration></backup>
      ${note("B:-1", 2, 6, "<voice>5</voice><staff>2</staff>")}
    </measure>
    <measure number="2">
      <note><grace/><pitch><step>A</step><octave>3</octave></pitch><voice>1</voice><staff>1</staff></note>
      ${note("B:-1", 3, 6, "<voice>1</voice><staff>1</staff>")}
      <backup><duration>6</duration></backup>
      ${note("B:-1", 2, 6, "<voice>5</voice><staff>2</staff>")}
    </measure>
    <measure number="3">
      <attributes><key><fifths>1</fifths></key></attributes>
      ${note("G", 3, 6, "<voice>1</voice><staff>1</staff>")}
      <backup><duration>6</duration></backup>
      ${note("G", 2, 6, "<voice>5</voice><staff>2</staff>")}
      <barline location="right"><bar-style>light-heavy</bar-style></barline>
    </measure>
  </part>
</score-partwise>`;

/** The content of a file as the import takes it. */
function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

/** The lines of the ABC text the score is imported as. */
function importedLines(): string[] {
  return (importMusicXml(bytesOf(SCORE), "probe.musicxml") ?? "").split("\n");
}

describe("parseXml", () => {
  it("reads elements, attributes and text", () => {
    const root = parseXml(
      "<?xml version='1.0'?><!-- x --><a id=\"1\"><b>x &lt; y &#228;</b><c/></a>",
    );
    expect(root?.name).toBe("a");
    expect(root?.attributes.id).toBe("1");
    expect(root?.children.map((node) => node.name)).toEqual(["b", "c"]);
    expect(root?.children[0].text).toBe("x < y ä");
  });

  it("gives nothing for a text without an element", () => {
    expect(parseXml("nur Text")).toBeNull();
  });
});

describe("importMusicXml with jumps", () => {
  it("trusts what is written more than what the player is told", () => {
    const direction = (content: string, sound: string): string =>
      `<direction><direction-type>${content}</direction-type><sound ${sound}="yes"/></direction>`;
    const measures = [
      direction("<symbol>segno</symbol>", "fine"),
      direction("<words>To Coda</words><symbol>coda</symbol>", "fine"),
      `<direction><sound dacapo="yes"/></direction>`,
      direction("<coda/>", "coda"),
    ].map(
      (jump) =>
        `<measure><note><pitch><step>C</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note>${jump}</measure>`,
    );
    const abc = importMusicXml(
      new TextEncoder().encode(
        `<score-partwise><part-list><score-part id="P1"/></part-list><part id="P1">${measures.join("")}</part></score-partwise>`,
      ),
      "a.musicxml",
    );
    expect(abc).toContain("!segno!c8 | c8 !dacoda!| c8 !D.C.!| !coda!c8");
  });
});

describe("importMusicXml", () => {
  it("writes the header", () => {
    const lines = importedLines();
    expect(lines.slice(0, 7)).toEqual([
      "X:1",
      "T:Probe & Test",
      "C:M. Müller",
      "M:3/4",
      "L:1/8",
      "Q:1/4=96",
      "%%score 1 { 2 3 }",
    ]);
    expect(lines).toContain('V:1 clef=treble name="Flöte" snm="Fl."');
    expect(lines).toContain('V:2 clef=treble name="Klavier"');
    expect(lines).toContain("V:3 clef=bass");
    expect(lines).toContain("K:Bb");
  });

  it("writes pickup, repeat, slur, beam, accidentals and a rest", () => {
    const [music] = importedLines().filter((line) => line.startsWith("!mf!"));
    expect(music).toContain("!mf!F2 |: (B2 =e)_e z2 |");
  });

  it("writes a tuplet, a fermata, a tie and the end of a repeat", () => {
    const [music] = importedLines().filter((line) => line.startsWith("!mf!"));
    expect(music).toContain("(3:2:3c d e !fermata!f4- :|");
  });

  it("writes a change of key and the final bar line", () => {
    const [music] = importedLines().filter((line) => line.startsWith("!mf!"));
    expect(music.endsWith("[K:G] f3 g3 |]")).toBe(true);
  });

  it("writes the words below the notes", () => {
    expect(importedLines().filter((line) => line.startsWith("w:"))).toEqual([
      "w: O Tan-ne",
    ]);
  });

  it("writes chords, chord symbols, graces and a second layer", () => {
    const lines = importedLines();
    const piano = lines[lines.indexOf("V:2") + 1];
    expect(piano).toContain('"Bb"[B,D]6 & x2 F4 |');
    expect(piano).toContain("{A,}B,6 |");
    expect(lines[lines.indexOf("V:3") + 1]).toContain("z2 | B,,6 | B,,6 |");
  });

  it("gives a tune the notation library reads without a problem", () => {
    const abc = importMusicXml(bytesOf(SCORE), "probe.musicxml") ?? "";
    expect(findAbcProblems(abc)).toEqual([]);
  });

  it("reads a compressed file", () => {
    const packed = zipSync({
      "META-INF/container.xml": bytesOf("<container/>"),
      "score.xml": bytesOf(SCORE),
    });
    expect(importMusicXml(packed, "probe.mxl")).toBe(
      importMusicXml(bytesOf(SCORE), "probe.musicxml"),
    );
  });

  it("writes transposing instruments as they sound", () => {
    const part = (id: string, attributes: string, notes: string): string =>
      `<part id="${id}"><measure number="1"><attributes><divisions>1</divisions>${attributes}</attributes>${notes}</measure></part>`;
    const key = (fifths: number): string =>
      `<key><fifths>${fifths}</fifths></key>`;
    const root =
      "<harmony><root><root-step>D</root-step></root><kind>major</kind><bass><bass-step>A</bass-step></bass></harmony>";
    const abc =
      importMusicXml(
        bytesOf(
          `<score-partwise><part-list/>${[
            part("P1", key(-2), note("B:-1", 4, 4)),
            part(
              "P2",
              `${key(0)}<transpose><diatonic>-1</diatonic><chromatic>-2</chromatic></transpose>`,
              root + note("C", 5, 2) + note("F:1", 5, 2),
            ),
            // Without the letters, which not every program tells.
            part(
              "P3",
              `${key(1)}<transpose><chromatic>-9</chromatic><octave-change>-1</octave-change></transpose>`,
              note("G", 5, 4),
            ),
          ].join("")}</score-partwise>`,
        ),
        "x.musicxml",
      ) ?? "";
    expect(abc).toContain("K:Bb\nV:1\nB8 |");
    expect(abc).toContain('V:2\n"C/G"B4 =e4 |');
    expect(abc).toContain("V:3\nB,8 |");
  });

  it("gives nothing for a file without a score", () => {
    expect(importMusicXml(bytesOf("<html/>"), "x.xml")).toBeNull();
    expect(importMusicXml(bytesOf("kein XML"), "x.musicxml")).toBeNull();
    expect(importMusicXml(bytesOf("PK kaputt"), "x.mxl")).toBeNull();
  });
});
