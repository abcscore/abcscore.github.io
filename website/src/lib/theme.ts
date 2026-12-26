/**
 * The colour scheme of the site: as the system says until the user
 * switches - the choice is remembered in the browser.
 *
 * @module
 */

/** The two colour schemes. */
export type Theme = "light" | "dark";

/** What the user can choose: one of the schemes, or what the system says. */
export type ThemeChoice = Theme | "system";

const STORAGE_KEY = "abcscore-theme";
const SYSTEM_DARK = "(prefers-color-scheme: dark)";

/**
 * A script for the very start of the page: it applies a remembered choice
 * before anything is painted, so the page does not flash in the wrong
 * colours.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${STORAGE_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** The choice of the user - null while the system decides. */
let chosen: Theme | null = null;
let loaded = false;
const listeners = new Set<() => void>();

/**
 * Registers for changes of the colour scheme - by the user or the system.
 *
 * @param listener - called after every change
 * @returns a function that ends the registration
 */
export function subscribeTheme(listener: () => void): () => void {
  const system = window.matchMedia(SYSTEM_DARK);
  listeners.add(listener);
  system.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", listener);
  };
}

/**
 * The colour scheme the page shows right now.
 *
 * @returns the choice of the user, or what the system says
 */
export function readTheme(): Theme {
  if (!loaded) {
    loaded = true;
    chosen = load();
  }
  return chosen ?? (window.matchMedia(SYSTEM_DARK).matches ? "dark" : "light");
}

/**
 * What the user chose - for `useSyncExternalStore`.
 *
 * @returns the chosen scheme, or "system" while the system decides
 */
export function readThemeChoice(): ThemeChoice {
  readTheme();
  return chosen ?? "system";
}

/**
 * The choice where there is no browser.
 *
 * @returns "system"
 */
export function serverThemeChoice(): ThemeChoice {
  return "system";
}

/** Forgets the choice of the user: the page follows the system again. */
export function followSystemTheme(): void {
  loaded = true;
  chosen = null;
  delete document.documentElement.dataset.theme;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked - nothing was remembered anyway.
  }
  listeners.forEach((listener) => listener());
}

/**
 * The colour scheme where there is no browser.
 *
 * @returns "light"
 */
export function serverTheme(): Theme {
  return "light";
}

/**
 * The colour scheme the switch changes to.
 *
 * @param theme - the current one
 * @returns the other one
 */
export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/**
 * Applies a colour scheme to the page and remembers it.
 *
 * @param theme - the choice of the user
 */
export function chooseTheme(theme: Theme): void {
  loaded = true;
  chosen = theme;
  document.documentElement.dataset.theme = theme;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage blocked - the choice still holds until the page closes.
  }
  listeners.forEach((listener) => listener());
}

function load(): Theme | null {
  let theme: Theme | null = null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      theme = stored;
    }
  } catch {
    // Storage blocked - follow the system.
  }
  return theme;
}
