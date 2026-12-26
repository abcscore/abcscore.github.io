/**
 * The page about privacy, and whether it tells the truth.
 *
 * @module
 */
import { expect, test } from "@playwright/test";

test("is opened from the help menu", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("menubar")
    .getByRole("menuitem", { name: "Hilfe", exact: true })
    .click();
  const [tab] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("menuitem", { name: "Datenschutz" }).click(),
  ]);
  await expect(
    tab.getByRole("heading", { name: "Datenschutz", exact: true }),
  ).toBeVisible();
  await expect(tab.getByRole("heading", { name: "Privacy" })).toBeAttached();
});

for (const path of ["/", "/wbs/", "/datenschutz/"]) {
  test(`${path} sets no cookies and asks no other site`, async ({
    page,
    context,
    baseURL,
  }) => {
    const others: string[] = [];
    page.on("request", (request) => {
      const { protocol, origin } = new URL(request.url());
      if (protocol.startsWith("http") && origin !== baseURL) {
        others.push(request.url());
      }
    });
    await page.goto(path, { waitUntil: "networkidle" });
    expect(others).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
}
