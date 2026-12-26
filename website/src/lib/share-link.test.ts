import { describe, expect, it } from "vitest";
import { isShareHash, readShareHash, shareLink } from "./share-link";

const PAGE = "https://example.org/";
const TUNE = {
  name: "Für Elise.abc",
  text: `X:1\nT:Für Elise\nK:Am\n${"e^de^d ".repeat(2000)}|]\n`,
};

describe("shareLink", () => {
  it("packs a tune into the address and gets it back", async () => {
    const link = await shareLink(PAGE, TUNE);
    const hash = link.slice(PAGE.length);
    expect(link).toMatch(/^https:\/\/example\.org\/#tune=[\w-]+$/);
    expect(link.length).toBeLessThan(400);
    expect(isShareHash(hash)).toBe(true);
    expect(await readShareHash(hash)).toEqual(TUNE);
  });

  it("does not trust a link that is damaged, foreign or a trap", async () => {
    const hash = (await shareLink(PAGE, TUNE)).slice(PAGE.length);
    expect(await readShareHash(hash.slice(0, -20))).toBeNull();
    expect(await readShareHash("#tune=%%%")).toBeNull();
    expect(isShareHash("#top")).toBe(false);
    const huge = { name: "x", text: "a".repeat(5_000_000) };
    const trap = async (): Promise<string> => shareLink(PAGE, huge);
    await expect(
      trap().then((link) => readShareHash(link.slice(PAGE.length))),
    ).resolves.toBeNull();
  });
});
