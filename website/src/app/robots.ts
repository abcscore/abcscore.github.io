/**
 * Tells search engines that they may read everything, and where the list of
 * pages is.
 *
 * @module
 */
import type { MetadataRoute } from "next";
import { APP_SITE_URL } from "@/lib/app-info";

/** The page is exported as plain files, so this has to be one, too. */
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${APP_SITE_URL}sitemap.xml`,
  };
}
