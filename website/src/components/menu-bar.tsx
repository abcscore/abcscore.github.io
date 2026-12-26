/**
 * The slim bar at the top: the menus of the program, the way to the
 * simulator and the colour scheme.
 *
 * @module
 */
"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";
import { DownloadIcon, SantaIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { APP_DOWNLOAD_URL, IS_DESKTOP } from "@/lib/app-info";
import { readNewVersion, subscribeNewVersion } from "@/lib/new-version";
import { openLink } from "@/lib/open-link";
import { SOURCE_LANGUAGE } from "@/lib/i18n/languages";
import { useLanguageCode, useTranslation } from "@/lib/i18n/use-translation";
import { subscribeToNothing } from "@/lib/browser-storage";
import { isChristmasSeason } from "@/lib/wbs/season";

/**
 * What the way to the simulator says - German only, like the simulator
 * itself, and shown to German readers only.
 */
const SIMULATOR_LINK = "zum Weihnachtsbläser-Simulator";

/** A line between two groups of entries. */
export const MENU_LINE = "line";

/** How an entry of a menu looks. */
const MENU_ENTRY =
  "hover:bg-desk flex items-center gap-3 py-1.5 pr-4 pl-3 text-left whitespace-nowrap disabled:opacity-40 disabled:hover:bg-transparent";

/** How long folded out entries stay after the pointer left, in ms. */
const FOLD_DELAY = 400;

/** Marks an entry that folds more entries out. */
const UNFOLD_MARK = "›";

/** One entry of a menu. */
export type MenuItem = {
  /** What the entry is known by to whoever carries it out. */
  id: string;
  label: string;
  /** The keys that do the same, as a hint. */
  shortcut?: string;
  /** Whether the entry cannot be chosen right now. */
  disabled?: boolean;
  /** The symbol in front of the label, as on the buttons that do the same. */
  icon?: ReactNode;
  /** Entries that fold out beside this one - the entry itself then only
   * opens them. */
  items?: MenuItem[];
  /** Whether the folded out entries stand in two columns. */
  twoColumns?: boolean;
};

/** A menu: its title in the bar and what drops down below it. */
export type Menu = {
  label: string;
  items: (MenuItem | typeof MENU_LINE)[];
};

type MenuBarProps = {
  menus: Menu[];
  /** Something that went wrong, empty for nothing. */
  message: string;
  /** The user chose an entry: its id. */
  onSelect: (id: string) => void;
};

/**
 * The menus of the program in one row.
 *
 * @remarks
 * A click opens a menu; while one is open, moving over another title
 * opens that one. A click elsewhere or Escape closes it.
 */
export function MenuBar({
  menus,
  message,
  onSelect,
}: MenuBarProps): ReactElement {
  const t = useTranslation();
  const language = useLanguageCode();
  // Read on the computer of the user - the prerendered page shows no link.
  const inSeason = useSyncExternalStore(
    subscribeToNothing,
    readSeason,
    () => false,
  );
  const newVersion = useSyncExternalStore(
    subscribeNewVersion,
    readNewVersion,
    () => "",
  );
  /** The index of the open menu, null while all are closed. */
  const [open, setOpen] = useState<number | null>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    function closeOutside(event: PointerEvent): void {
      if (
        event.target instanceof Node &&
        !barRef.current?.contains(event.target)
      ) {
        setOpen(null);
      }
    }
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(null);
      }
    }
    if (open !== null) {
      window.addEventListener("pointerdown", closeOutside);
      // Ahead of the editor, which keeps its keys to itself.
      window.addEventListener("keydown", closeOnEscape, { capture: true });
    }
    return () => {
      window.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
    };
  }, [open]);

  function choose(item: MenuItem): void {
    setOpen(null);
    onSelect(item.id);
  }

  return (
    <header
      ref={barRef}
      className="border-line bg-paper relative z-30 flex shrink-0 flex-wrap items-center border-b px-1 text-sm"
    >
      <nav
        role="menubar"
        aria-label={t("shell.menuBar.label")}
        className="flex flex-wrap"
      >
        {menus.map((menu, index) => (
          // On a phone a menu hangs below the whole bar, or it would stick out.
          <div key={menu.label} className="sm:relative">
            <button
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={open === index}
              onClick={() => setOpen(open === index ? null : index)}
              onPointerEnter={() => setOpen(open === null ? null : index)}
              className={`rounded-md px-1.5 py-1.5 sm:px-2.5 transition-colors ${
                open === index ? "bg-desk" : "hover:bg-desk"
              }`}
            >
              {menu.label}
            </button>
            {open === index ? (
              <MenuList items={menu.items} onChoose={choose} />
            ) : null}
          </div>
        ))}
      </nav>
      <p
        role={message ? "alert" : undefined}
        className="text-accent-strong min-w-0 flex-1 truncate px-2 text-xs"
      >
        {message}
      </p>
      {newVersion ? (
        <button
          type="button"
          title={t("shell.menu.help.download")}
          onClick={() => void openLink(APP_DOWNLOAD_URL)}
          className="bg-accent/10 text-accent-strong hover:bg-accent/20 flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors [&_svg]:size-4"
        >
          <DownloadIcon />
          {t("shell.newVersion", { version: newVersion })}
        </button>
      ) : null}
      {language === SOURCE_LANGUAGE && inSeason && !IS_DESKTOP ? (
        // The simulator only speaks German, belongs to the Christmas season
        // and is not part of the program.
        <Link
          href="/wbs/"
          className="hover:bg-desk flex items-center gap-1.5 rounded-md px-2 py-1.5 transition-colors"
        >
          <SantaIcon />
          {SIMULATOR_LINK}
        </Link>
      ) : null}
      <ThemeToggle />
    </header>
  );
}

function MenuList({
  items,
  onChoose,
}: {
  items: Menu["items"];
  onChoose: (item: MenuItem) => void;
}): ReactElement {
  /** The id of the entry whose entries are folded out, null for none. */
  const [unfolded, setUnfolded] = useState<string | null>(null);
  /** The timer that folds the entries in again. */
  const folding = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(folding.current), []);

  /**
   * The pointer came to an entry: its entries fold out at once. Others
   * fold in after a moment only, so that the pointer can cross the menu
   * on its way to them.
   */
  function enter(item: MenuItem): void {
    window.clearTimeout(folding.current);
    if (item.items && !item.disabled) {
      setUnfolded(item.id);
    } else {
      folding.current = window.setTimeout(() => setUnfolded(null), FOLD_DELAY);
    }
  }

  return (
    <div
      role="menu"
      className="border-line bg-paper absolute top-full left-0 flex min-w-64 flex-col rounded-md border py-1 shadow-lg max-sm:inset-x-1 max-sm:max-h-[80dvh] max-sm:overflow-y-auto"
    >
      {items.map((item, index) =>
        item === MENU_LINE ? (
          <hr key={`line-${index}`} className="border-line my-1" />
        ) : (
          <div
            key={item.id}
            className="relative flex flex-col"
            onPointerEnter={() => enter(item)}
          >
            <button
              type="button"
              role="menuitem"
              aria-haspopup={item.items ? "menu" : undefined}
              aria-expanded={item.items ? unfolded === item.id : undefined}
              disabled={item.disabled}
              onClick={() =>
                item.items ? setUnfolded(item.id) : onChoose(item)
              }
              className={MENU_ENTRY}
            >
              {/* Kept also without an icon, so that all labels line up. */}
              <span
                aria-hidden="true"
                className="flex size-4 shrink-0 items-center justify-center text-xl leading-none [&_svg]:size-4"
              >
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              <span className="text-ink-soft ml-5 text-xs">
                {item.items ? UNFOLD_MARK : item.shortcut}
              </span>
            </button>
            {item.items && unfolded === item.id ? (
              <div
                role="menu"
                aria-label={item.label}
                className={`border-line bg-paper absolute top-0 left-full z-10 -mt-1 grid max-h-[80dvh] w-max overflow-y-auto rounded-md border py-1 shadow-lg max-sm:static max-sm:mx-2 max-sm:mt-0 max-sm:w-auto max-sm:shrink-0 ${
                  item.twoColumns ? "grid-cols-2" : "min-w-40"
                }`}
              >
                {item.items.map((inner, _index, all) => (
                  <button
                    key={inner.id}
                    type="button"
                    role="menuitem"
                    onClick={() => onChoose(inner)}
                    className={MENU_ENTRY}
                  >
                    {all.some(({ icon }) => icon) ? (
                      <span className="flex size-4 shrink-0 items-center justify-center [&_svg]:size-4">
                        {inner.icon}
                      </span>
                    ) : null}
                    {inner.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ),
      )}
    </div>
  );
}

/** Whether today lies in the Christmas season. */
function readSeason(): boolean {
  return isChristmasSeason(new Date());
}
