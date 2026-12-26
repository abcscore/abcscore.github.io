/**
 * Next.js configuration - static export for GitHub Pages.
 *
 * @module
 */
import { execSync } from "node:child_process";

import type { NextConfig } from "next";

/** How many characters of the commit id are shown. */
const SHA_LENGTH = 7;

/**
 * Sub path the site is served from.
 *
 * @remarks
 * GitHub Pages serves a project site under `/<repo>`, so every asset needs
 * that prefix. The CI passes the value in (from the configure-pages action),
 * which keeps this working if the repository is ever renamed or moved to a
 * custom domain. Locally the value is empty and the site runs at `/`.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * The commit the site is built from, shortened - empty outside a git
 * checkout.
 *
 * @remarks
 * The CI knows the commit as `GITHUB_SHA`; locally git is asked. The dev
 * server reads it once at its start.
 */
function gitSha(): string {
  let sha = process.env.GITHUB_SHA ?? "";
  if (!sha) {
    try {
      sha = execSync("git rev-parse HEAD", {
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim();
    } catch {
      sha = "";
    }
  }
  return sha.slice(0, SHA_LENGTH);
}

/**
 * "1" when the Windows program is built, else empty.
 *
 * @remarks
 * Tauri sets `TAURI_ENV_PLATFORM` for the build of the page it wraps.
 */
const desktop = process.env.TAURI_ENV_PLATFORM ? "1" : "";

const nextConfig: NextConfig = {
  // The commit is shown in the "about" window of the program.
  env: { NEXT_PUBLIC_GIT_SHA: gitSha(), NEXT_PUBLIC_DESKTOP: desktop },
  // Emit plain HTML/CSS/JS into out/ - GitHub Pages cannot run a server.
  output: "export",
  basePath,
  // Without a server there is no image optimizer.
  images: { unoptimized: true },
  // Emit out/index.html style paths, which static hosts resolve directly.
  trailingSlash: true,
  // Lets phones and tablets in the home network open the dev server by its
  // address (e.g. http://192.168.178.73:3000) - Next.js blocks that by
  // default. Development only; the published site is static.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
};

export default nextConfig;
