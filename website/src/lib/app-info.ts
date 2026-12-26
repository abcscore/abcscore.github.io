/**
 * What the program says about itself: its name, version, commit, copyright
 * and license.
 *
 * @module
 */
import type { MessageKey } from "@/lib/i18n/messages";
import packageInfo from "../../package.json";

/** The name of the program as shown to the user. */
export const APP_NAME = "ABCScore";

/** The key of the text that says what the program is, in a few words. */
export const APP_TAGLINE: MessageKey = "shell.about.tagline";

/** The version of the program, kept in package.json. */
export const APP_VERSION: string = packageInfo.version;

/** The commit the program was built from - empty when that is unknown. */
export const APP_GIT_SHA: string = process.env.NEXT_PUBLIC_GIT_SHA ?? "";

/**
 * Whether this is the Windows program and not the web page.
 *
 * @remarks
 * The program comes without the example tunes and without the simulator.
 */
export const IS_DESKTOP: boolean = process.env.NEXT_PUBLIC_DESKTOP === "1";

/** Where the program runs in the browser. */
export const APP_SITE_URL = "https://abcscore.github.io/";

/** Where the source of the program lives. */
export const APP_REPOSITORY_URL =
  "https://github.com/abcscore/abcscore.github.io";

/** Where the newest setup of the Windows program can be downloaded. */
export const APP_DOWNLOAD_URL = `${APP_REPOSITORY_URL}/releases/latest`;

/** Where GitHub tells programs about the newest release. */
export const APP_RELEASE_API_URL =
  "https://api.github.com/repos/abcscore/abcscore.github.io/releases/latest";

/** Where bugs are reported. */
export const APP_ISSUES_URL = `${APP_REPOSITORY_URL}/issues`;

/** Who publishes the program. */
export const APP_PUBLISHER = "Timo Unger";

/** Who holds the rights to the program. */
export const APP_COPYRIGHT = `Copyright © 2026 ${APP_PUBLISHER}`;

/** What happens to the data of the visitors. */
export const APP_PRIVACY_URL = IS_DESKTOP
  ? `${APP_SITE_URL}datenschutz/`
  : `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/datenschutz/`;

/** What GitHub does with the data of those who visit its pages. */
export const GITHUB_PRIVACY_URL =
  "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement";

/** What the program is licensed under. */
export const APP_LICENSE = "GPL-3.0";

/** Where the license can be read. */
export const APP_LICENSE_URL = "https://www.gnu.org/licenses/gpl-3.0.html";

/**
 * Where the licenses of the software from others can be read. The Windows
 * program shows its links in the browser, which needs the whole address.
 */
export const THIRD_PARTY_LICENSES_URL = `${IS_DESKTOP ? APP_SITE_URL : ""}third-party-licenses.txt`;

/** Whose recordings of the instruments are played, and their license. */
export const SOUNDS_CREDIT = "♪ FluidR3 GM (CC BY 3.0)";

/** Where the collection of these recordings can be found. */
export const SOUNDS_CREDIT_URL =
  "https://github.com/gleitz/midi-js-soundfonts#readme";
