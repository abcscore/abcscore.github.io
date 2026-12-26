/**
 * The list of pages for search engines.
 *
 * @module
 */
import type { MetadataRoute } from "next";
import { APP_SITE_URL } from "@/lib/app-info";

/** The page is exported as plain files, so this has to be one, too. */
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: APP_SITE_URL }, { url: `${APP_SITE_URL}wbs/` }];
}
