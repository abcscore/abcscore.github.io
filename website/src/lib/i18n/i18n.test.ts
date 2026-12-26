/**
 * Tests for the languages and the texts of the program.
 *
 * @module
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES, pickLanguage, SOURCE_LANGUAGE } from "./languages";
import { LOADERS } from "./loaders";
import { completeMessages, DE, fillText, translator } from "./messages";

const FOLDER = path.join(__dirname, "translations");
const GAP = /\{\w+\}/g;

function gapsOf(text: string): string[] {
  return (text.match(GAP) ?? []).sort();
}

describe("pickLanguage", () => {
  it("takes the language of the setting", () => {
    expect(pickLanguage("fr", ["en-US"]).code).toBe("fr");
  });

  it("follows the browser when the setting says so", () => {
    expect(pickLanguage("system", ["xx", "pt-BR", "de"]).code).toBe("pt-BR");
  });

  it("knows a language by its main part", () => {
    expect(pickLanguage("system", ["pt-PT"]).code).toBe("pt");
    expect(pickLanguage("system", ["en"]).code).toBe("en-GB");
  });

  it("falls back to German", () => {
    expect(pickLanguage("system", ["xx"]).code).toBe(SOURCE_LANGUAGE);
    expect(pickLanguage("nonsense", []).code).toBe(SOURCE_LANGUAGE);
  });
});

describe("fillText", () => {
  it("fills the gaps it has values for", () => {
    expect(fillText("{a} und {b}", { a: "x", b: 2 })).toBe("x und 2");
    expect(fillText("{a} und {b}", { a: "x" })).toBe("x und {b}");
  });
});

describe("completeMessages", () => {
  it("takes German for what a language lacks", () => {
    const messages = completeMessages({ "common.ok": "Okay", other: "x" });
    expect(translator(messages)("common.ok")).toBe("Okay");
    expect(translator(messages)("common.cancel")).toBe(DE["common.cancel"]);
    expect("other" in messages).toBe(false);
  });
});

describe("the files with texts", () => {
  const files = readdirSync(FOLDER).filter((name) => name.endsWith(".json"));

  it("has a file for every language but German, and a loader for it", () => {
    const needed = new Set(
      LANGUAGES.map((language) => language.file).filter(
        (file) => file !== SOURCE_LANGUAGE,
      ),
    );
    expect(files.map((name) => name.replace(".json", "")).sort()).toEqual(
      [...needed].sort(),
    );
    expect(Object.keys(LOADERS).sort()).toEqual([...needed].sort());
  });

  it.each(files)(
    "%s has every text with the gaps of the German one",
    (name) => {
      const texts = JSON.parse(
        readFileSync(path.join(FOLDER, name), "utf8"),
      ) as Record<string, string>;
      expect(Object.keys(texts).sort()).toEqual(Object.keys(DE).sort());
      for (const [key, german] of Object.entries(DE)) {
        expect(gapsOf(texts[key]), key).toEqual(gapsOf(german));
        expect(texts[key].trim(), key).not.toBe("");
      }
    },
  );
});
