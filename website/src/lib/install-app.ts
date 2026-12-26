/**
 * Making the web page a program of its own: it starts without the internet,
 * and the browser can put it on the home screen or the desktop.
 *
 * @module
 */
import { IS_DESKTOP } from "./app-info";

/** What Chrome and Edge hand out when the page can be installed. */
type InstallEvent = Event & { prompt: () => Promise<unknown> };

const INSTALL_EVENT = "beforeinstallprompt";
const INSTALLED_EVENT = "appinstalled";

/** The sub path the site is served from, empty for none. */
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** The offer of the browser, null as long as there is none. */
let offer: InstallEvent | null = null;

/** Keeps the files of the page on the device - only where it is published. */
export function keepForOffline(): void {
  const published = process.env.NODE_ENV === "production" && !IS_DESKTOP;
  if (published && "serviceWorker" in navigator) {
    // Without it the page works as well, just not offline.
    navigator.serviceWorker
      .register(`${BASE_PATH}/sw.js`)
      .catch(() => undefined);
  }
}

/**
 * Registers for the moment the page can be installed, or no longer - for
 * `useSyncExternalStore`.
 *
 * @param listener - called when that changes
 * @returns a function that ends the registration
 */
export function subscribeInstall(listener: () => void): () => void {
  function take(event: Event): void {
    // Else the browser would show a bar of its own.
    event.preventDefault();
    offer = event as InstallEvent;
    listener();
  }
  function forget(): void {
    offer = null;
    listener();
  }
  window.addEventListener(INSTALL_EVENT, take);
  window.addEventListener(INSTALLED_EVENT, forget);
  return () => {
    window.removeEventListener(INSTALL_EVENT, take);
    window.removeEventListener(INSTALLED_EVENT, forget);
  };
}

/** Whether the browser offers to install the page. */
export function canInstall(): boolean {
  return offer !== null;
}

/** Lets the browser ask the user whether to install the page. */
export async function installApp(): Promise<void> {
  await offer?.prompt();
}
