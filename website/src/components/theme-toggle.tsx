/**
 * The switch between the light and the dark colour scheme.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import { useSyncExternalStore } from "react";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import type { Theme } from "@/lib/theme";
import {
  chooseTheme,
  otherTheme,
  readTheme,
  serverTheme,
  subscribeTheme,
} from "@/lib/theme";

/** What the button says in each colour scheme. */
const LABELS: Record<Theme, MessageKey> = {
  light: "settings.theme.switchToDark",
  dark: "settings.theme.switchToLight",
};

/**
 * A button that shows a sun in the light and a moon in the dark colour
 * scheme, and switches to the other one. Until the user switches, the page
 * follows the system.
 */
export function ThemeToggle(): ReactElement {
  const t = useTranslation();
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);
  return (
    <button
      type="button"
      onClick={() => chooseTheme(otherTheme(theme))}
      title={t(LABELS[theme])}
      aria-label={t(LABELS[theme])}
      className="text-ink-soft hover:bg-line/50 hover:text-ink shrink-0 rounded-md p-2 transition-colors"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {theme === "dark" ? (
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </>
        )}
      </svg>
    </button>
  );
}
