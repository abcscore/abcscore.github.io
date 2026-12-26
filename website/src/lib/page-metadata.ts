/**
 * What a page tells search engines, and messengers that show a preview of
 * its link.
 *
 * @module
 */
import type { Metadata } from "next";
import { APP_NAME, APP_SITE_URL } from "@/lib/app-info";

/** What sets a page apart from the others. */
type PageFacts = {
  /** The title, as on the browser tab. */
  title: string;
  /** One or two sentences about the page. */
  description: string;
  /** Its address, starting at the site. */
  path: string;
};

/**
 * Puts the facts about a page into everything that asks for them.
 *
 * @remarks
 * The preview picture is the file `opengraph-image.png` beside the page.
 *
 * @param facts - what sets the page apart
 * @returns the metadata for Next.js
 */
export function pageMetadata({
  title,
  description,
  path,
}: PageFacts): Metadata {
  return {
    metadataBase: new URL(APP_SITE_URL),
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: APP_NAME,
      locale: "de_DE",
      url: path,
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
