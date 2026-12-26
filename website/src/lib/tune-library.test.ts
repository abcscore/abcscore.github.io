/**
 * Tests for splitting files into tunes and searching them.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { Tune } from "./tune-library";
import {
  fileNameFor,
  newTuneAbc,
  replaceTune,
  searchTunes,
  sortTunes,
  tunesOfFile,
  tuneTree,
} from "./tune-library";

function tune(title: string, composer = "", fileName = "file.abc"): Tune {
  return {
    id: `${fileName}#${title}`,
    fileName,
    index: 0,
    title,
    composer,
    abc: "",
  };
}

describe("tunesOfFile", () => {
  it("reads a file with one tune", () => {
    const tunes = tunesOfFile("a.abc", "X:1\nT:Scale\nC:Me\nK:C\nCDEF|\n");
    expect(tunes).toEqual([
      {
        id: "a.abc#0",
        fileName: "a.abc",
        index: 0,
        title: "Scale",
        composer: "Me",
        abc: "X:1\nT:Scale\nC:Me\nK:C\nCDEF|\n",
      },
    ]);
  });

  it("splits a tunebook and drops the text before the first tune", () => {
    const text = "%abc-2.1\n\nX:1\nT:One\nK:C\nC|\n\nX:2\nT:Two\nK:C\nD|";
    const tunes = tunesOfFile("book.abc", text);
    expect(tunes.map((entry) => entry.title)).toEqual(["One", "Two"]);
    expect(tunes[1].id).toBe("book.abc#1");
    expect(tunes[1].abc).toBe("X:2\nT:Two\nK:C\nD|\n");
  });

  it("falls back to the file name as title", () => {
    expect(tunesOfFile("sub/x.abc", "X:1\nK:C\nC|")[0].title).toBe("sub/x.abc");
  });

  it("ignores a byte order mark and empty files", () => {
    expect(tunesOfFile("a.abc", "\uFEFFX:1\nT:Bom\nK:C\nC|")[0].title).toBe(
      "Bom",
    );
    expect(tunesOfFile("a.abc", "  \n")).toEqual([]);
  });
});

describe("searchTunes", () => {
  const tunes = [
    tune("Alle Jahre wieder", "Friedrich Silcher"),
    tune("Stille Nacht", "Franz Gruber", "weihnachten/stille.abc"),
    tune("Böhmischer Traum", "Norbert Gälle"),
  ];

  it("finds everything for an empty query", () => {
    expect(searchTunes(tunes, "  ")).toHaveLength(3);
  });

  it("searches title, composer and file name, ignoring case", () => {
    expect(searchTunes(tunes, "JAHRE")[0].title).toBe("Alle Jahre wieder");
    expect(searchTunes(tunes, "gruber")[0].title).toBe("Stille Nacht");
    expect(searchTunes(tunes, "weihnachten")[0].title).toBe("Stille Nacht");
  });

  it("needs every word to match", () => {
    expect(searchTunes(tunes, "stille gruber")).toHaveLength(1);
    expect(searchTunes(tunes, "stille silcher")).toHaveLength(0);
  });

  it("ignores accents", () => {
    expect(searchTunes(tunes, "bohmischer galle")).toHaveLength(1);
    expect(searchTunes(tunes, "Böhmischer")).toHaveLength(1);
  });
});

describe("sortTunes", () => {
  it("orders by title, umlauts next to their base letter", () => {
    const sorted = sortTunes([
      tune("Zum Schluss"),
      tune("Ärger"),
      tune("Abend"),
    ]);
    expect(sorted.map((entry) => entry.title)).toEqual([
      "Abend",
      "Ärger",
      "Zum Schluss",
    ]);
  });
});

describe("replaceTune", () => {
  const file = "% my tunes\nX:1\nT:One\nK:C\nC |]\n\nX:2\nT:Two\nK:C\nD |]\n";

  it("replaces one tune and leaves the rest alone", () => {
    expect(replaceTune(file, 0, "X:1\nT:Uno\nK:C\nE |]\n")).toBe(
      "% my tunes\nX:1\nT:Uno\nK:C\nE |]\n\nX:2\nT:Two\nK:C\nD |]\n",
    );
    expect(replaceTune(file, 1, "X:2\nT:Due\nK:C\nF |]")).toBe(
      "% my tunes\nX:1\nT:One\nK:C\nC |]\n\nX:2\nT:Due\nK:C\nF |]\n",
    );
  });

  it("gives back tunes the library reads the same way", () => {
    const changed = replaceTune(file, 1, "X:2\nT:Due\nK:C\nF |]\n");
    expect(tunesOfFile("a.abc", changed).map((tune) => tune.title)).toEqual([
      "One",
      "Due",
    ]);
  });

  it("replaces a file without a tune number as a whole", () => {
    expect(replaceTune("K:C\nC |]\n", 0, "K:C\nD |]")).toBe("K:C\nD |]\n");
  });
});

describe("fileNameFor", () => {
  it("makes a plain file name of a title", () => {
    expect(fileNameFor("Süßer die Glocken!", [])).toBe("su-er-die-glocken.abc");
    expect(fileNameFor("  ", [])).toBe("stueck.abc");
  });

  it("avoids names that are taken", () => {
    expect(fileNameFor("Lied", ["lied.abc", "Lied-2.abc"])).toBe("lied-3.abc");
  });
});

describe("newTuneAbc", () => {
  it("is a tune the library can read", () => {
    const [tune] = tunesOfFile("neu.abc", newTuneAbc(" Mein Lied "));
    expect(tune.title).toBe("Mein Lied");
  });
});

describe("tuneTree", () => {
  it("arranges files in their folders, sorted like an explorer", () => {
    const tree = tuneTree([
      tune("Zwei", "", "b.abc"),
      tune("Tief", "", "advent/alt/x.abc"),
      tune("Zehn", "", "advent/10.abc"),
      tune("Neun", "", "advent/9.abc"),
    ]);
    expect(tree.files.map((file) => file.name)).toEqual(["b.abc"]);
    expect(tree.folders.map((folder) => folder.path)).toEqual(["advent/"]);
    const advent = tree.folders[0];
    expect(advent.files.map((file) => file.name)).toEqual(["9.abc", "10.abc"]);
    expect(advent.folders[0].path).toBe("advent/alt/");
    expect(advent.folders[0].files[0].path).toBe("advent/alt/x.abc");
  });

  it("shows empty folders too", () => {
    const tree = tuneTree(
      [tune("Eins", "", "a/x.abc")],
      ["a/", "a/leer/", "neu/"],
    );
    expect(tree.folders.map((folder) => folder.path)).toEqual(["a/", "neu/"]);
    expect(tree.folders[0].folders[0].path).toBe("a/leer/");
    expect(tree.folders[0].files).toHaveLength(1);
  });

  it("keeps the tunes of one file together, in the order of the file", () => {
    const [first, second] = tunesOfFile(
      "heft.abc",
      "X:1\nT:Zuletzt\nK:C\nC|\nX:2\nT:Anfang\nK:C\nD|\n",
    );
    const tree = tuneTree([second, first]);
    expect(tree.files).toHaveLength(1);
    expect(tree.files[0].tunes.map((entry) => entry.title)).toEqual([
      "Zuletzt",
      "Anfang",
    ]);
  });
});
