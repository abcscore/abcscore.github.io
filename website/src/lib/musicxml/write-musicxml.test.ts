import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import * as abcjs from "abcjs";
import { describe, expect, it } from "vitest";
import { parseAbcHeader } from "../abc-header";
import { applyVoiceChoices, resolveVoices } from "../abc-voices";
import { tonesOf } from "../tone-sound";
import { importMusicXml } from "./import";
import { readAbc } from "./read-abc";
import { writeMusicXml } from "./write-musicxml";

const TUNES = path.join(
  __dirname,
  "../../../../tunes/weihnachtslieder_poettschacher",
);

/** The number abcjs gives to the drums. */
const DRUMS = 128;

const HEAD = "X:1\nT:A & B\nC:Wir\nM:3/4\nL:1/8\nQ:1/4=90\nK:Bb\n";

function xmlOf(abc: string): string {
  return writeMusicXml(readAbc(abc));
}

/** The tune after a round trip through MusicXML. */
function back(abc: string): string {
  const bytes = new TextEncoder().encode(xmlOf(abc));
  return importMusicXml(bytes, "tune.musicxml") ?? "";
}

/** The pitched voices of a tune: when which tone starts. */
function sound(abc: string, voices: number): string[][] {
  const [tune] = abcjs.parseOnly(abc);
  return tonesOf(tune, 1)
    .slice(0, voices)
    .map((tones) =>
      tones.map(
        ({ start, frequency }) =>
          `${start.toFixed(3)}/${Math.round(frequency)}`,
      ),
    );
}

/** The drums of a tune: when which of them is heard. */
function drums(abc: string): string[] {
  const [tune] = abcjs.parseOnly(
    applyVoiceChoices(abc, resolveVoices(parseAbcHeader(abc).voices, {})),
  );
  return tune
    .setUpAudio({})
    .tracks.flat()
    .flatMap((item) =>
      item.cmd === "note" && item.instrument === DRUMS
        ? [`${item.start.toFixed(3)}/${item.pitch}`]
        : [],
    );
}

/** All examples take a while on a slow computer, in milliseconds. */
const ALL_EXAMPLES_TIMEOUT = 30_000;

describe("writeMusicXml", () => {
  it("keeps the flats and sharps of chord symbols", () => {
    const tune = `${HEAD}"Bbm7"B2 "F#m7b5"c2 "Bdim"d2 | "Eb"e6 |]\n`;
    const xml = xmlOf(tune);
    expect(xml).toContain(
      '<root><root-step>B</root-step><root-alter>-1</root-alter></root><kind text="m7">minor-seventh</kind>',
    );
    expect(xml).toContain(
      '<root><root-step>F</root-step><root-alter>1</root-alter></root><kind text="m7b5">half-diminished</kind>',
    );
    expect(back(tune).match(/"[^"\s]+"(?=[a-gA-G])/g)).toEqual([
      '"Bbm7"',
      '"F#m7b5"',
      '"Bdim"',
      '"Eb"',
    ]);
  });

  it("keeps the bass of a chord symbol", () => {
    const tune = `${HEAD}"C/G"B2 "Am7/F#"c2 "Bb/D"d2 |]\n`;
    expect(back(tune).match(/"[^"\s]+"(?=[a-gA-G])/g)).toEqual([
      '"C/G"',
      '"Am7/F#"',
      '"Bb/D"',
    ]);
  });

  it("reads the short signs of diminished and major seventh chords", () => {
    const xml = xmlOf(`${HEAD}"Bo"B2 "Bo7"B2 "B07"B2 | "B^7"B6 |]\n`);
    expect(xml.match(/(?<=<kind text=")[^"]*/g)).toEqual([
      "dim",
      "dim7",
      "m7b5",
      "maj7",
    ]);
  });

  it("brings back the signs that lead elsewhere", () => {
    const abc = `${HEAD}B6 | !segno!c6 !dacoda!| d6 !fine!:| "^D.S. al Coda"e6 | !coda!f6 |]\n`;
    const xml = xmlOf(abc);
    expect(xml).toContain('<sound dalsegno="segno"/>');
    expect(xml).toContain("<words>Fine</words>");
    expect(back(abc).replaceAll("\n", " ")).toContain(
      "B6 | !segno!c6 !dacoda!| d6 !fine!:| e6 !D.S.alcoda!| !coda!f6 |]",
    );
  });

  it("names the tune, with signs that XML reserves", () => {
    const xml = xmlOf(`${HEAD}B6 |]`);
    expect(xml).toContain("<work-title>A &amp; B</work-title>");
    expect(xml).toContain('<creator type="composer">Wir</creator>');
    expect(xml).toContain("<fifths>-2</fifths>");
    expect(xml).toContain("<beats>3</beats><beat-type>4</beat-type>");
  });

  it("brings back rhythm, ties, tuplets, chords, layers and words", () => {
    const abc =
      `${HEAD}|: "Gm"B2- (3Bcd {ab}=B2 | [CE^G]3/2z/ (cd) z2 |1 .e2 f4 :|` +
      `2 f2 z4 & D6 |] F5 z |]\nw: la-la lu`;
    const again = back(abc);
    expect(again).toContain('"Gm"B2-');
    expect(again).toContain("(3:2:3Bcd");
    expect(again).toContain("[CE^G]3/");
    expect(again).toContain("(cd)");
    expect(again).toContain("[1 .e2 f4 :|");
    expect(again).toContain("[2 f2 z4 & D6 |]");
    expect(again).toContain("F4- F z");
    expect(again).toContain("w: la-la lu");
  });

  it(
    "sounds the same after a round trip, in all examples",
    () => {
      for (const file of readdirSync(TUNES)) {
        const abc = readFileSync(path.join(TUNES, file), "utf8");
        // The drums come last, they are tested below.
        const pitched = (abc.match(/^V:\S+ .*$/gm) ?? []).length - 1;
        expect(sound(back(abc), pitched), file).toEqual(sound(abc, pitched));
      }
    },
    ALL_EXAMPLES_TIMEOUT,
  );

  it("keeps what the drums sound like, in all examples", () => {
    for (const file of readdirSync(TUNES)) {
      const abc = readFileSync(path.join(TUNES, file), "utf8");
      expect(drums(back(abc)), file).toEqual(drums(abc));
      expect(drums(abc).length, file).toBeGreaterThan(0);
    }
  });

  it("parts drums on the same place, and keeps their note heads", () => {
    const abc =
      "X:1\nM:4/4\nL:1/4\n%%percmap f 45\n%%percmap ^f 51 x\n" +
      "V:1 clef=perc\nK:C\nV:1\nf ^f f [Ff] |]\n";
    const xml = xmlOf(abc);
    expect(xml).toContain("<midi-unpitched>52</midi-unpitched>");
    expect(xml).toContain("<notehead>x</notehead>");
    const again = back(abc);
    expect(again).toContain("%%percmap f 45\n");
    expect(again).toContain("%%percmap ^f 51 x\n");
    expect(again).toContain("f2 ^f2 f2 [Ff]2 |]");
  });

  it("brings back every change of the tempo", () => {
    const again = back(`${HEAD}B6 | [Q:1/4=60]c6 | d2 [Q:1/4=120]e2 f2 |]`);
    expect(again).toContain("Q:1/4=90\n");
    expect(again).toContain("| [Q:1/4=60] c6 |");
    expect(again).toContain("d2 [Q:1/4=120]e2 f2 |]");
  });
});
