/**
 * Tests for the sounds that stay on the device.
 *
 * @module
 */
import { existsSync } from "node:fs";
import * as abcjs from "abcjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTRUMENTS } from "./instruments";
import { loadSound, soundsOf } from "./sound-store";

const TRUMPET = { instrument: "trumpet", name: "A4" };
const HARP = { instrument: "orchestral_harp", name: "A4" };

/** Lets only some places have sounds; the others cannot be reached. */
function stubPlaces(answers: Record<string, () => Response>): string[] {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    asked.push(url);
    const place = Object.keys(answers).find((start) => url.startsWith(start));
    if (!place) {
      throw new Error("offline");
    }
    return answers[place]();
  });
  return asked;
}

function found(): Response {
  return new Response("sound");
}

function missing(): Response {
  return new Response("", { status: 404 });
}

/** A cache that lives in memory. */
function stubCaches(): void {
  const files = new Map<string, Response>();
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async (url: string) => files.get(url)?.clone(),
      put: async (url: string, response: Response) => {
        files.set(url, response);
      },
    }),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("soundsOf", () => {
  it("names every note of every instrument once, drums as well", () => {
    const [tune] = abcjs.parseOnly(
      "X:1\nL:1/4\nK:C\nV:1\n%%MIDI program 56\nCECE|\nV:2\n%%MIDI channel 10\nC4|",
    );
    const names = soundsOf(tune.setUpAudio({})).map(
      ({ instrument, name }) => `${instrument} ${name}`,
    );
    expect(names).toEqual(["trumpet C4", "trumpet E4", "percussion C4"]);
  });
});

describe("loadSound", () => {
  it("plays without a connection what was loaded before", async () => {
    stubCaches();
    vi.stubGlobal("fetch", async () => new Response("sound"));
    await loadSound(TRUMPET);
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    const again = await loadSound(TRUMPET);
    expect(new TextDecoder().decode(again ?? undefined)).toBe("sound");
  });

  it("does not keep that a file is missing", async () => {
    stubCaches();
    vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
    expect(await loadSound(TRUMPET)).toBeNull();
    vi.stubGlobal("fetch", async () => new Response("sound"));
    expect(await loadSound(TRUMPET)).not.toBeNull();
  });

  it("works where the browser keeps nothing", async () => {
    vi.stubGlobal("fetch", async () => new Response("sound"));
    expect(await loadSound(TRUMPET)).not.toBeNull();
  });

  it("takes the usual instruments from the site itself", async () => {
    const asked = stubPlaces({ "/sounds/": found });
    expect(await loadSound(TRUMPET)).not.toBeNull();
    expect(asked).toEqual(["/sounds/trumpet-mp3/A4.mp3"]);
  });

  it("does not ask the site for instruments it does not have", async () => {
    const asked = stubPlaces({ "https://paulrosen.github.io/": found });
    expect(await loadSound(HARP)).not.toBeNull();
    expect(asked).toHaveLength(1);
  });

  it("asks the next place where one is gone or lacks the file", async () => {
    stubPlaces({
      "https://paulrosen.github.io/": missing,
      "https://gleitz.github.io/": found,
    });
    expect(await loadSound(HARP)).not.toBeNull();
    stubPlaces({ "https://gleitz.github.io/": found });
    expect(await loadSound(HARP)).not.toBeNull();
  });

  it("tells a missing connection from a missing file", async () => {
    stubPlaces({});
    await expect(loadSound(HARP)).rejects.toThrow("offline");
  });

  it("finds what older versions have kept", async () => {
    stubCaches();
    const cache = await caches.open("");
    await cache.put(
      "https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/trumpet-mp3/A4.mp3",
      found(),
    );
    stubPlaces({});
    expect(await loadSound(TRUMPET)).not.toBeNull();
  });
});

describe("the sounds of the site", () => {
  it("are complete for the instruments of the brass players", () => {
    const names: readonly string[] = abcjs.synth.instrumentIndexToName;
    for (const { program } of INSTRUMENTS) {
      for (const note of ["A0", "Db4", "C8"]) {
        const file = `public/sounds/${names[program]}-mp3/${note}.mp3`;
        expect(existsSync(file), file).toBe(true);
      }
    }
    expect(existsSync("public/sounds/percussion-mp3/C4.mp3")).toBe(true);
  });
});
