import { describe, expect, it } from "vitest";
import type { DropItem, SingleFileHandle } from "./single-file";
import {
  isTuneFileName,
  sameFile,
  takeDroppedFiles,
  pathInFolder,
  readSingleFile,
  writeSingleFile,
} from "./single-file";

/** A file handle as Chrome hands it out, that records what is written. */
function fakeHandle(
  name: string,
  permission = "granted",
  afterAsking = permission,
): SingleFileHandle & { written: string[]; asked: number } {
  const handle = {
    kind: "file" as const,
    name,
    written: [] as string[],
    asked: 0,
    getFile: async () => new File(["X:1"], name),
    createWritable: async () => ({
      write: async (text: string) => {
        handle.written.push(text);
      },
      close: async () => undefined,
    }),
    queryPermission: async () => permission,
    requestPermission: async () => {
      handle.asked++;
      return afterAsking;
    },
    isSameEntry: async (other: SingleFileHandle) => other.name === name,
  };
  return handle;
}

/** An entry of a drop, with or without a handle as in Firefox. */
function item(name: string, withHandle = true): DropItem {
  return {
    kind: "file",
    getAsFile: () => new File(["X:1"], name),
    getAsFileSystemHandle: withHandle
      ? async () => fakeHandle(name)
      : undefined,
  };
}

describe("readSingleFile", () => {
  it("sees what was changed on the computer, reading only then", async () => {
    let file = new File(["X:1\r\nK:C"], "a.abc", { lastModified: 1 });
    let reads = 0;
    const handle = {
      ...fakeHandle("a.abc"),
      getFile: async () =>
        Object.assign(file, {
          text: async () => {
            reads++;
            return new Response(file).text();
          },
        }),
    };
    expect(await readSingleFile(handle)).toBe("X:1\nK:C");
    expect(await readSingleFile(handle)).toBe("X:1\nK:C");
    expect(reads).toBe(1);
    file = new File(["X:2"], "a.abc", { lastModified: 2 });
    expect(await readSingleFile(handle)).toBe("X:2");
  });

  it("gives nothing for a file that is gone", async () => {
    const handle = {
      ...fakeHandle("a.abc"),
      getFile: () => Promise.reject(new Error("NotFoundError")),
    };
    expect(await readSingleFile(handle)).toBeNull();
  });
});

describe("isTuneFileName", () => {
  it("takes ABC files, in any case", () => {
    expect(isTuneFileName("Stille Nacht.abc")).toBe(true);
    expect(isTuneFileName("LIED.ABC")).toBe(true);
    expect(isTuneFileName("lied.rtttl")).toBe(true);
  });

  it("leaves out everything else", () => {
    expect(isTuneFileName("bild.png")).toBe(false);
    expect(isTuneFileName("noten.txt")).toBe(false);
    expect(isTuneFileName("abc")).toBe(false);
  });
});

describe("takeDroppedFiles", () => {
  it("keeps the tunes with their handles and counts the rest", async () => {
    const dropped = await takeDroppedFiles([
      item("a.abc"),
      item("bild.png"),
      { kind: "string", getAsFile: () => null },
    ]);
    expect(dropped.files.map((file) => file.file.name)).toEqual(["a.abc"]);
    expect(dropped.files[0].handle?.name).toBe("a.abc");
    expect(dropped.skipped).toBe(1);
  });

  it("opens the file without a handle where the browser has none", async () => {
    const dropped = await takeDroppedFiles([item("b.abc", false)]);
    expect(dropped.files[0].handle).toBeNull();
  });

  it("counts a dropped folder as skipped", async () => {
    const folder: DropItem = {
      kind: "file",
      getAsFile: () => new File([], "Noten.abc"),
      getAsFileSystemHandle: async () =>
        ({ kind: "directory", name: "Noten.abc" }) as never,
    };
    const dropped = await takeDroppedFiles([folder]);
    expect(dropped.files).toEqual([]);
    expect(dropped.skipped).toBe(1);
  });

  it("asks for every handle while the drop is still running", async () => {
    // The browser empties the drop after the event: nothing may wait first.
    let asked = 0;
    const late: DropItem = {
      kind: "file",
      getAsFile: () => new File(["X:1"], "c.abc"),
      getAsFileSystemHandle: () => {
        asked++;
        return Promise.resolve(fakeHandle("c.abc"));
      },
    };
    const pending = takeDroppedFiles([late, late]);
    expect(asked).toBe(2);
    await pending;
  });
});

describe("writeSingleFile", () => {
  it("writes the text when access is granted", async () => {
    const handle = fakeHandle("a.abc");
    expect(await writeSingleFile(handle, "X:2")).toBe(true);
    expect(handle.written).toEqual(["X:2"]);
    expect(handle.asked).toBe(0);
  });

  it("asks for access first if needed", async () => {
    const handle = fakeHandle("a.abc", "prompt", "granted");
    expect(await writeSingleFile(handle, "X:2")).toBe(true);
    expect(handle.asked).toBe(1);
  });

  it("writes nothing when the user refuses", async () => {
    const handle = fakeHandle("a.abc", "prompt", "denied");
    expect(await writeSingleFile(handle, "X:2")).toBe(false);
    expect(handle.written).toEqual([]);
  });
});

describe("sameFile", () => {
  it("tells the same file from another one", async () => {
    expect(await sameFile(fakeHandle("a.abc"), fakeHandle("a.abc"))).toBe(true);
    expect(await sameFile(fakeHandle("a.abc"), fakeHandle("b.abc"))).toBe(
      false,
    );
  });
});

describe("pathInFolder", () => {
  it("joins the parts the folder resolves the file to", async () => {
    const folder = { resolve: async () => ["Advent", "a.abc"] };
    expect(await pathInFolder(folder, fakeHandle("a.abc"))).toBe(
      "Advent/a.abc",
    );
  });

  it("is null for a file from elsewhere or a folder that cannot tell", async () => {
    const elsewhere = { resolve: async () => null };
    expect(await pathInFolder(elsewhere, fakeHandle("a.abc"))).toBeNull();
    expect(await pathInFolder({}, fakeHandle("a.abc"))).toBeNull();
  });
});
