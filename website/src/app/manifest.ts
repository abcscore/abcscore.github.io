/**
 * What the browser needs to know to install the page as a program.
 *
 * @module
 */
import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/app-info";

/** The page is exported as plain files, so this has to be one, too. */
export const dynamic = "force-static";

/** The sizes there is an icon for, in pixels. */
const ICON_SIZES = ["192", "512"];

export default function manifest(): MetadataRoute.Manifest {
  // All addresses start at the manifest, wherever the site is served from.
  return {
    name: APP_NAME,
    short_name: APP_NAME,
    start_url: ".",
    scope: ".",
    display: "standalone",
    background_color: "#efe9df",
    theme_color: "#efe9df",
    icons: ICON_SIZES.map((size) => ({
      src: `app-icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
