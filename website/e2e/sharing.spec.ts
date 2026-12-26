/**
 * What search engines and messengers read from the site.
 *
 * @module
 */
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const SITE = "https://abcscore.github.io";
const PAGES = [
  { path: "/", title: /ABC-Notation.*ABCScore|ABCScore.*ABC-Notation/ },
  { path: "/wbs/", title: /Weihnachtsbläser-Simulator/ },
];

async function contentOf(page: Page, name: string): Promise<string> {
  const tag = page.locator(`meta[property="${name}"], meta[name="${name}"]`);
  await expect(tag).toHaveCount(1);
  return (await tag.getAttribute("content")) ?? "";
}

for (const { path, title } of PAGES) {
  test(`${path} tells what it is when its link is shared`, async ({
    page,
    request,
  }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      SITE + path,
    );
    expect(await contentOf(page, "og:url")).toBe(SITE + path);
    expect(await contentOf(page, "og:title")).toMatch(title);
    expect(await contentOf(page, "og:description")).toBe(
      await contentOf(page, "description"),
    );
    expect(await contentOf(page, "twitter:card")).toBe("summary_large_image");
    expect(await contentOf(page, "og:image:alt")).not.toBe("");
    const image = await contentOf(page, "og:image");
    expect(image).toContain(`${SITE}/`);
    expect((await request.get(image.replace(SITE, ""))).ok()).toBe(true);
  });
}

test("search engines find every page", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(robots).not.toMatch(/^Disallow: \/$/m);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const addresses = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)];
  expect(addresses.map(([, address]) => address)).toEqual(
    PAGES.map(({ path }) => SITE + path),
  );
});
