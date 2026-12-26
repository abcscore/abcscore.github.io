/**
 * The note editor in real browsers: what a user does first.
 *
 * @module
 */
import { readFileSync } from "node:fs";
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const TUNE =
  "X:1\nT:Probe\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC D E F | G A B c |]\n";
const JUMP =
  "X:1\nT:Sprung\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC4 | D4 !fine! | E4 !D.C.alfine! |]\n";
/** A ringtone is played by the program itself, without any download. */
const RINGTONE = "Probe:d=4,o=5,b=240:c,d,e,f,g,a,b,c6,c,d,e,f,g,a,b,c6";
/** It takes four seconds, and a busy computer needs some more to start it. */
const PLAYED = { timeout: 15_000 };

/** Errors the page ran into; none are expected in any test. */
let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

/** Opens a text as a file, as if it was picked in the dialog. */
async function openFile(page: Page, name: string, text: string): Promise<void> {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
}

function abcText(page: Page): Locator {
  return page.locator("textarea[data-abc-text]");
}

/** Switches to the text where a narrow page shows only the sheet. */
async function showText(page: Page): Promise<void> {
  const text = page.getByRole("button", { name: "Text", exact: true });
  if (await text.isVisible()) {
    await text.click();
  }
}

function notes(page: Page): Locator {
  return page.locator("svg .abcjs-note");
}

/** Chooses an entry of a menu, or one folded out of it. */
async function choose(page: Page, ...path: string[]): Promise<void> {
  const [menu, ...entries] = path;
  await page
    .getByRole("menubar")
    .getByRole("menuitem", { name: menu, exact: true })
    .click();
  for (const entry of entries) {
    await page
      .getByRole("menu")
      .getByRole("menuitem", { name: entry })
      .first()
      .click();
  }
}

/** The content of the file an entry of a menu saves. */
async function saved(page: Page, ...path: string[]): Promise<Buffer> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    choose(page, ...path),
  ]);
  return readFileSync(await download.path());
}

test("draws one of the examples", async ({ page }) => {
  // The list moves once the page knows what the browser can do.
  const able = await page.evaluate(() => "showDirectoryPicker" in window);
  await expect(page.getByRole("note")).toHaveCount(able ? 0 : 1);
  await page.locator("summary", { hasText: "Beispiele" }).click();
  await page.locator("details li button").first().click();
  await expect(notes(page).first()).toBeVisible();
});

test("changes a note, takes it back and saves the file", async ({ page }) => {
  await openFile(page, "probe.abc", TUNE);
  await expect(notes(page)).toHaveCount(8);
  await notes(page).nth(1).locator("path").first().click({ force: true });
  await page.keyboard.press("ArrowUp");
  await expect(abcText(page)).toHaveValue(/C E E F/);
  await page.keyboard.press("Control+z");
  await expect(abcText(page)).toHaveValue(TUNE);
  await page.keyboard.press("Control+y");
  await expect(abcText(page)).toHaveValue(/C E E F/);
  const file = await saved(page, "Datei", "Als Datei herunterladen");
  expect(file.toString()).toContain("C E E F | G A B c");
});

test("follows the text with the sheet", async ({ page }) => {
  await openFile(page, "probe.abc", TUNE);
  await expect(notes(page)).toHaveCount(8);
  await showText(page);
  await abcText(page).fill(TUNE.replace("C D E F", "C2 D2"));
  await expect(notes(page)).toHaveCount(6);
});

test("plays to the end", async ({ page }) => {
  const silent = await page.evaluate(() => !("AudioContext" in window));
  test.skip(silent, "WebKit for Windows comes without any sound");
  await openFile(page, "probe.rtttl", RINGTONE);
  await expect(notes(page).first()).toBeVisible();
  const play = page.getByRole("button", { name: "Abspielen", exact: true });
  await play.click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect(play).toBeVisible(PLAYED);
});

test("plays a tune without sounds from other sites", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "Not every build of WebKit has sound");
  const outside: string[] = [];
  await page.route(/github\.io/, (route) => {
    outside.push(route.request().url());
    return route.abort();
  });
  await openFile(page, "probe.abc", TUNE);
  await expect(notes(page).first()).toBeVisible();
  await page.getByRole("button", { name: "Abspielen", exact: true }).click();
  await expect(page.locator("svg .note-playing").first()).toBeVisible();
  expect(outside).toEqual([]);
});

test("writes the jumps of a tune into the MIDI file", async ({ page }) => {
  await openFile(page, "sprung.abc", JUMP);
  await expect(notes(page)).toHaveCount(3);
  const file = await saved(page, "Datei", "Exportieren", "MIDI");
  const pitches = [...file].flatMap((byte, index) =>
    byte === 0x90 && file[index + 2] > 0 ? [file[index + 1]] : [],
  );
  expect(pitches).toEqual([60, 62, 64, 60, 62]);
});

test("offers folders only where the browser can open them", async ({
  page,
}) => {
  const able = await page.evaluate(() => "showDirectoryPicker" in window);
  await expect(page.getByRole("note")).toHaveCount(able ? 0 : 1);
  await expect(page.getByRole("button", { name: "Ordner öffnen" })).toHaveCount(
    able ? 1 : 0,
  );
});

test("keeps an open menu on the screen", async ({ page }) => {
  await choose(page, "Hilfe");
  await expect(page.getByRole("menu")).toBeInViewport({ ratio: 1 });
});

test("writes chord symbols above the notes", async ({ page }) => {
  await openFile(page, "probe.abc", TUNE);
  await notes(page).first().locator("path").first().click({ force: true });
  await page.keyboard.press("k");
  const field = page.locator("[data-chord-input]");
  await field.pressSequentially("am hm");
  await field.press("Enter");
  await field.press("Escape");
  await expect(abcText(page)).toHaveValue(/"Am"C "Bm"D E F \|/);
  await expect(page.locator("svg .abcjs-chord")).toHaveText(["Am", "Bm"]);
});

test("suggests chords, as one step to undo", async ({ page }) => {
  await openFile(page, "probe.abc", TUNE);
  await expect(notes(page).first()).toBeVisible();
  await choose(page, "Hinzufügen", "Akkorde vorschlagen");
  await expect(abcText(page)).toHaveValue(/"C"C D E F \| G A B c/);
  await choose(page, "Bearbeiten", "Rückgängig");
  await expect(abcText(page)).toHaveValue(TUNE);
});

test("lays the palette over everything below the toolbar", async ({ page }) => {
  await openFile(page, "probe.abc", TUNE);
  await notes(page).first().locator("path").first().click({ force: true });
  await page.getByRole("button", { name: "Palette", exact: true }).click();
  await page.locator("summary", { hasText: "Akkorde" }).click();
  await page.getByRole("button", { name: /^G7 / }).click();
  await expect(abcText(page)).toHaveValue(/"G7"C D E F/);
});

test("shows the sheet or the text on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFile(page, "probe.abc", TUNE);
  await expect(notes(page).first()).toBeInViewport();
  await expect(abcText(page)).toBeHidden();
  // The file list makes room for the file, and comes back when asked for.
  const examples = page.locator("summary", { hasText: "Beispiele" });
  await expect(examples).toBeHidden();
  await page.getByRole("button", { name: "Dateiliste aufklappen" }).click();
  await expect(examples).toBeVisible();
  await page.getByRole("button", { name: "Dateiliste einklappen" }).click();

  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(notes(page).first()).toBeHidden();
  await abcText(page).fill(TUNE.replace("C D E F", "C2 D2"));
  await page
    .getByRole("button", { name: "Noten", exact: true })
    .first()
    .click();
  await expect(abcText(page)).toBeHidden();
  await expect(notes(page)).toHaveCount(6);
  const title = await page.locator("svg .abcjs-title").boundingBox();
  expect(title?.height).toBeGreaterThan(5);
});

test("remembers how playing along went", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only here a microphone can be faked");
  // A steady tone in place of the microphone: the A of the tune is right.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => {
      const context = new AudioContext();
      const tone = context.createOscillator();
      const out = context.createMediaStreamDestination();
      tone.frequency.value = 440;
      tone.connect(out);
      tone.start();
      return Promise.resolve(out.stream);
    };
  });
  await page.reload();
  await openFile(page, "probe.rtttl", RINGTONE);
  await expect(notes(page).first()).toBeVisible();
  const practise = page.getByRole("button", { name: /^Üben/ });
  await practise.click();
  await page.getByLabel("Mitspielen prüfen").check();
  await page.keyboard.press("Escape");
  const play = page.getByRole("button", { name: "Abspielen", exact: true });
  await play.click();
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await expect(play).toBeVisible(PLAYED);
  await practise.click();
  const results = page.locator("[data-practice-results] li");
  await expect(results).toHaveCount(1);
  await expect(results).toContainText("2/16");
  await page.getByRole("button", { name: "Verlauf löschen" }).click();
  await expect(results).toHaveCount(0);
});

test("shows the licenses of the software from others", async ({ page }) => {
  await choose(page, "Hilfe", "Über ABCScore");
  const [tab] = await Promise.all([
    page.waitForEvent("popup"),
    page.getByRole("link", { name: "Verwendete Software" }).click(),
  ]);
  await expect(tab.locator("body")).toContainText("abcjs - MIT");
});
