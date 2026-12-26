import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchNewVersion, isNewer } from "./new-version";

describe("isNewer", () => {
  it("compares the parts as numbers", () => {
    expect(isNewer("0.1.10", "0.1.9")).toBe(true);
    expect(isNewer("1.0.0", "0.9.9")).toBe(true);
    expect(isNewer("0.1.0", "0.1.0")).toBe(false);
    expect(isNewer("0.1.9", "0.2.0")).toBe(false);
  });

  it("does not take anything else for a version", () => {
    expect(isNewer("latest", "0.1.0")).toBe(false);
    expect(isNewer("", "0.1.0")).toBe(false);
  });
});

describe("fetchNewVersion", () => {
  afterEach(() => vi.unstubAllGlobals());

  function answer(body: unknown, ok = true): void {
    vi.stubGlobal("fetch", async () => ({ ok, json: async () => body }));
  }

  it("finds a newer release", async () => {
    answer({ tag_name: "v0.2.0" });
    expect(await fetchNewVersion("0.1.0")).toBe("0.2.0");
  });

  it("finds nothing without a newer release, a release or a network", async () => {
    answer({ tag_name: "v0.1.0" });
    expect(await fetchNewVersion("0.1.0")).toBe("");
    answer({ message: "Not Found" }, false);
    expect(await fetchNewVersion("0.1.0")).toBe("");
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    expect(await fetchNewVersion("0.1.0")).toBe("");
  });
});
