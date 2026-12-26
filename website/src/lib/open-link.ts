/**
 * Opening a web page outside the program.
 *
 * @module
 */

/** The command of the Windows program that opens a page in the browser. */
const OPEN_COMMAND = "open_link";

/**
 * Opens a web page: in a new tab, or - from the Windows program - in the
 * browser of the computer.
 *
 * @param url - the address of the page, starting with `https://`; in the
 *   browser also one of this site
 */
export async function openLink(url: string): Promise<void> {
  const { invoke, isTauri } = await import("@tauri-apps/api/core");
  if (isTauri()) {
    await invoke(OPEN_COMMAND, { url });
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
