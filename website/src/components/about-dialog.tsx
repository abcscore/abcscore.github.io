/**
 * What the program is: its name, version, commit, copyright and license,
 * as a window in the middle of the screen.
 *
 * @module
 */
"use client";

import { useEffect } from "react";
import type { ReactElement, ReactNode } from "react";

import {
  APP_COPYRIGHT,
  APP_GIT_SHA,
  APP_LICENSE,
  APP_LICENSE_URL,
  APP_NAME,
  APP_TAGLINE,
  APP_VERSION,
  IS_DESKTOP,
  SOUNDS_CREDIT,
  SOUNDS_CREDIT_URL,
  THIRD_PARTY_LICENSES_URL,
} from "@/lib/app-info";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import { openLink } from "@/lib/open-link";

type AboutDialogProps = {
  /** The user is done looking. */
  onClose: () => void;
};

/**
 * The facts below the name, each with the key of what it is called - an
 * empty one is not known.
 */
const FACTS: [MessageKey, string][] = [
  ["shell.about.version", APP_VERSION],
  ["shell.about.gitSha", APP_GIT_SHA],
];

/**
 * A window that tells what the program is.
 *
 * @remarks
 * Enter, Escape and a click beside the window close it.
 */
export function AboutDialog({ onClose }: AboutDialogProps): ReactElement {
  const t = useTranslation();
  useEffect(() => {
    function closeOnKey(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onClose();
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", closeOnKey, { capture: true });
    return () =>
      window.removeEventListener("keydown", closeOnKey, { capture: true });
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.about.title", { name: APP_NAME })}
        className="border-line bg-paper text-ink w-full max-w-sm overflow-hidden rounded-2xl border shadow-2xl"
      >
        <div className="from-accent/15 flex flex-col items-center gap-3 bg-gradient-to-b to-transparent px-8 pt-9 pb-5 text-center">
          <AppMark />
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">
              {APP_NAME}
            </h2>
            <p className="text-ink-soft mt-1 text-sm">{t(APP_TAGLINE)}</p>
          </div>
        </div>
        <dl className="border-line mx-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y py-4 text-sm">
          {FACTS.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-ink-soft">{t(name)}</dt>
              <dd className="text-right font-mono select-text">
                {value || t("shell.about.unknown")}
              </dd>
            </div>
          ))}
          <div className="contents">
            <dt className="text-ink-soft">{t("shell.about.license")}</dt>
            <dd className="text-right">
              <OutsideLink
                href={APP_LICENSE_URL}
                className="text-accent font-mono"
              >
                {APP_LICENSE}
              </OutsideLink>
            </dd>
          </div>
        </dl>
        <div className="flex flex-col items-center gap-4 px-8 pt-4 pb-7">
          <div className="text-ink-soft text-center text-xs">
            <p>{APP_COPYRIGHT}</p>
            <p className="mt-1">
              <OutsideLink href={SOUNDS_CREDIT_URL}>
                {SOUNDS_CREDIT}
              </OutsideLink>
            </p>
            <p className="mt-1">
              <OutsideLink href={THIRD_PARTY_LICENSES_URL}>
                {t("shell.about.thirdParty")}
              </OutsideLink>
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="bg-accent hover:bg-accent-strong w-full rounded-lg px-4 py-2 text-sm font-medium text-white"
          >
            {t("common.close")}
          </button>
        </div>
      </div>
    </div>
  );
}

type OutsideLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

/** A link that leaves the program: into a new tab or the browser. */
function OutsideLink({
  href,
  className = "",
  children,
}: OutsideLinkProps): ReactElement {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => {
        if (IS_DESKTOP) {
          event.preventDefault();
          void openLink(href);
        }
      }}
      className={`underline-offset-2 hover:underline ${className}`}
    >
      {children}
    </a>
  );
}

/** The sign of the program, as on its browser tab. */
function AppMark(): ReactElement {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className="h-16 w-16 rounded-2xl shadow-md"
    >
      <rect width="32" height="32" rx="7" fill="#b4431f" />
      <path
        fill="#fffdf8"
        d="M13 7.5v11.1a3.6 3.6 0 1 0 2 3.2V11.6l7-1.8v6.8a3.6 3.6 0 1 0 2 3.2V6.2a1 1 0 0 0-1.25-.97l-9 2.3A1 1 0 0 0 13 8.5Z"
      />
    </svg>
  );
}
