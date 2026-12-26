/**
 * The brass simulator, at /wbs.
 *
 * @module
 */
import { Mountains_of_Christmas } from "next/font/google";
import type { ReactElement } from "react";
import { Simulator } from "@/components/wbs/simulator";
import { pageMetadata } from "@/lib/page-metadata";
import { loadTunes } from "@/lib/tune-files";

export const metadata = pageMetadata({
  title: "Der Weihnachtsbläser-Simulator",
  description:
    "Weihnachtslieder, gespielt von einer Bläsergruppe bei Kälte, Wind und Glühwein.",
  path: "/wbs/",
});

/** The Christmassy lettering of the stage - fetched once, at build time. */
const festive = Mountains_of_Christmas({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-festive",
});

export default function SimulatorPage(): ReactElement {
  return (
    <div className={festive.variable}>
      <Simulator tunes={loadTunes()} />
    </div>
  );
}
