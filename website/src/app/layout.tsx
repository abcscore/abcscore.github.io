/**
 * Root layout - metadata and the page shell.
 *
 * @module
 */
import type { Viewport } from "next";
import type { ReactElement, ReactNode } from "react";
import { APP_NAME } from "@/lib/app-info";
import { pageMetadata } from "@/lib/page-metadata";
import { PREFERENCES_SCRIPT } from "@/lib/preferences";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export const metadata = pageMetadata({
  title: `${APP_NAME} - Noteneditor für ABC-Notation`,
  description:
    "Kostenloser Noteneditor im Browser: Noten in ABC-Notation schreiben, " +
    "abspielen, transponieren und drucken. Liest MusicXML, MuseScore und " +
    "MIDI. Ohne Anmeldung, nichts wird hochgeladen.",
  path: "/",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#efe9df" },
    { media: "(prefers-color-scheme: dark)", color: "#181818" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>): ReactElement {
  return (
    <html lang="de" className="antialiased" suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        {/* Applies a remembered colour scheme before the first paint. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
