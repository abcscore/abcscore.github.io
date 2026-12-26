/**
 * What an address without a page shows: a short notice and the way back to
 * the editor.
 *
 * @module
 */
"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

/** The number every browser and server uses for a missing page. */
const NOT_FOUND_CODE = "404";

/** The notice, centred on the page. */
export function NotFoundNotice(): ReactElement {
  const t = useTranslation();
  return (
    <main className="bg-desk text-ink flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-accent text-6xl font-semibold">{NOT_FOUND_CODE}</p>
      <h1 className="text-xl font-semibold">{t("shell.notFound.title")}</h1>
      <Link
        href="/"
        className="bg-accent hover:bg-accent-strong mt-2 rounded-full px-5 py-2 font-semibold text-white transition-colors"
      >
        {t("shell.notFound.back")}
      </Link>
    </main>
  );
}
