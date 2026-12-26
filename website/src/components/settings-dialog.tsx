/**
 * The settings of the program as a window: groups on the left, what can
 * be set in the chosen group on the right.
 *
 * @module
 */
"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { ReactElement, ReactNode } from "react";

import { SHORTCUTS } from "@/components/shortcuts-dialog";
import { LANGUAGES, SYSTEM_LANGUAGE } from "@/lib/i18n/languages";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import type { Accent, Preferences, Startup } from "@/lib/preferences";
import {
  ACCENTS,
  AUTO_SAVE_MINUTES,
  DEFAULT_PREFERENCES,
  limitedMinutes,
  readPreferences,
  serverPreferences,
  subscribePreferences,
  updatePreferences,
} from "@/lib/preferences";
import type { Theme, ThemeChoice } from "@/lib/theme";
import {
  chooseTheme,
  followSystemTheme,
  readTheme,
  readThemeChoice,
  serverTheme,
  serverThemeChoice,
  subscribeTheme,
} from "@/lib/theme";

type SettingsDialogProps = {
  /** The user is done setting. */
  onClose: () => void;
};

/** The groups of settings. */
type Group = "general" | "look" | "saving" | "playback" | "keys";

/** The groups in the order of the list, each with the drawing of its sign. */
const GROUPS: { id: Group; label: MessageKey; icon: string }[] = [
  {
    id: "general",
    label: "settings.group.general",
    icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z",
  },
  {
    id: "look",
    label: "settings.group.look",
    icon: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  },
  {
    id: "saving",
    label: "settings.group.saving",
    icon: "M5 3h11l3 3v15H5ZM8 3v6h7V3M8 21v-7h8v7",
  },
  {
    id: "playback",
    label: "settings.group.playback",
    icon: "M11 5 6 9H3v6h3l5 4ZM15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12",
  },
  {
    id: "keys",
    label: "settings.group.keys",
    icon: "M3 6h18v12H3ZM7 10h.01M11 10h.01M15 10h.01M7 14h10",
  },
];

/** What the program can start with. */
const STARTUPS: { id: Startup; label: MessageKey }[] = [
  { id: "session", label: "settings.startup.session" },
  { id: "empty", label: "settings.startup.empty" },
];

/** The two colour schemes with their names. */
const THEMES: { id: Theme; label: MessageKey }[] = [
  { id: "light", label: "settings.look.light" },
  { id: "dark", label: "settings.look.dark" },
];

/** The colours to stress things with: their name and how the spot looks. */
const ACCENT_LOOK: Record<Accent, { label: MessageKey; spot: string }> = {
  red: { label: "settings.accent.red", spot: "#d9534f" },
  rust: { label: "settings.accent.rust", spot: "#c9562f" },
  gold: { label: "settings.accent.gold", spot: "#c79a1e" },
  teal: { label: "settings.accent.teal", spot: "#1f9d92" },
  blue: { label: "settings.accent.blue", spot: "#3b7fe0" },
  violet: { label: "settings.accent.violet", spot: "#7d5fe0" },
  pink: { label: "settings.accent.pink", spot: "#d0468f" },
};

const BUTTON =
  "bg-line/60 hover:bg-line text-ink rounded-md px-4 py-1.5 text-sm";

/**
 * A window with the settings of the program.
 *
 * @remarks
 * Every change shows at once. "OK" keeps the changes; "Abbrechen", Escape
 * and a click beside the window put everything back as it was when the
 * window opened.
 */
export function SettingsDialog({ onClose }: SettingsDialogProps): ReactElement {
  const t = useTranslation();
  const [group, setGroup] = useState<Group>("general");
  /** Everything as it was when the window opened, for "Abbrechen". */
  const [before] = useState(() => ({
    preferences: readPreferences(),
    theme: readThemeChoice(),
  }));
  const preferences = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  const choice = useSyncExternalStore(
    subscribeTheme,
    readThemeChoice,
    serverThemeChoice,
  );
  const theme = useSyncExternalStore(subscribeTheme, readTheme, serverTheme);

  function cancel(): void {
    updatePreferences(before.preferences);
    chooseThemeChoice(before.theme);
    onClose();
  }

  useEffect(() => {
    function cancelOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        updatePreferences(before.preferences);
        chooseThemeChoice(before.theme);
        onClose();
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", cancelOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", cancelOnEscape, { capture: true });
  }, [before, onClose]);

  function resetLook(): void {
    followSystemTheme();
    updatePreferences({
      accent: DEFAULT_PREFERENCES.accent,
      lineNumbers: DEFAULT_PREFERENCES.lineNumbers,
      wrapLines: DEFAULT_PREFERENCES.wrapLines,
      syntaxColors: DEFAULT_PREFERENCES.syntaxColors,
    });
  }

  function resetAll(): void {
    followSystemTheme();
    updatePreferences(DEFAULT_PREFERENCES);
  }

  const panels: Record<Group, ReactElement> = {
    general: (
      <>
        <Section title={t("settings.language.title")}>
          <select
            aria-label={t("settings.language.title")}
            value={preferences.language}
            onChange={(event) =>
              updatePreferences({ language: event.target.value })
            }
            className="border-line bg-paper w-72 max-w-full rounded-md border px-2 py-1.5 text-sm"
          >
            <option value={SYSTEM_LANGUAGE}>
              {t("settings.language.system")}
            </option>
            {LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>
                {language.name}
              </option>
            ))}
          </select>
        </Section>
        <Section title={t("settings.startup.title")}>
          {STARTUPS.map((entry) => (
            <Choice
              key={entry.id}
              kind="radio"
              label={t(entry.label)}
              checked={preferences.startup === entry.id}
              onChange={() => updatePreferences({ startup: entry.id })}
            />
          ))}
          <p className="text-ink-soft text-xs">{t("settings.startup.hint")}</p>
        </Section>
      </>
    ),
    look: (
      <>
        <Section title={t("settings.look.title")}>
          <div className="flex flex-wrap gap-8">
            {THEMES.map((entry) => (
              <label
                key={entry.id}
                className="flex cursor-pointer flex-col gap-3"
              >
                <ThemePicture theme={entry.id} />
                <span className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="theme"
                    checked={theme === entry.id}
                    onChange={() => chooseTheme(entry.id)}
                    className="accent-accent size-4"
                  />
                  {t(entry.label)}
                </span>
              </label>
            ))}
          </div>
          <Choice
            kind="checkbox"
            label={t("settings.look.followSystem")}
            checked={choice === "system"}
            onChange={(follow) => chooseThemeChoice(follow ? "system" : theme)}
          />
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <span className="w-40 text-sm">{t("settings.look.accent")}</span>
            <div className="flex gap-3">
              {ACCENTS.map((accent) => (
                <button
                  key={accent}
                  type="button"
                  title={t(ACCENT_LOOK[accent].label)}
                  aria-label={t(ACCENT_LOOK[accent].label)}
                  aria-pressed={preferences.accent === accent}
                  onClick={() => updatePreferences({ accent })}
                  style={{ backgroundColor: ACCENT_LOOK[accent].spot }}
                  className={`size-7 rounded-full ring-offset-2 ring-offset-[var(--color-desk)] ${
                    preferences.accent === accent ? "ring-ink ring-2" : ""
                  }`}
                />
              ))}
            </div>
          </div>
        </Section>
        <Section title={t("settings.textEditor.title")}>
          <Choice
            kind="checkbox"
            label={t("settings.textEditor.lineNumbers")}
            checked={preferences.lineNumbers}
            onChange={(lineNumbers) => updatePreferences({ lineNumbers })}
          />
          <Choice
            kind="checkbox"
            label={t("settings.textEditor.wrapLines")}
            checked={preferences.wrapLines}
            onChange={(wrapLines) => updatePreferences({ wrapLines })}
          />
          <Choice
            kind="checkbox"
            label={t("settings.textEditor.syntaxColors")}
            checked={preferences.syntaxColors}
            onChange={(syntaxColors) => updatePreferences({ syntaxColors })}
          />
        </Section>
        <div className="py-6">
          <button type="button" onClick={resetLook} className={BUTTON}>
            {t("settings.look.reset")}
          </button>
        </div>
      </>
    ),
    saving: (
      <Section title={t("settings.saving.title")}>
        <div className="flex flex-wrap items-center gap-4">
          <Choice
            kind="checkbox"
            label={t("settings.saving.autoSaveEvery")}
            checked={preferences.autoSave}
            onChange={(autoSave) => updatePreferences({ autoSave })}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="number"
              aria-label={t("settings.saving.minutesLabel")}
              min={AUTO_SAVE_MINUTES.least}
              max={AUTO_SAVE_MINUTES.most}
              disabled={!preferences.autoSave}
              value={preferences.autoSaveMinutes}
              onChange={(event) =>
                updatePreferences({
                  autoSaveMinutes: limitedMinutes(event.target.valueAsNumber),
                })
              }
              className="border-line bg-paper w-20 rounded-md border px-2 py-1.5 disabled:opacity-50"
            />
            {t("settings.saving.minutesUnit")}
          </label>
        </div>
        <p className="text-ink-soft text-xs">{t("settings.saving.hint")}</p>
      </Section>
    ),
    playback: (
      <Section title={t("settings.playback.title")}>
        <Choice
          kind="checkbox"
          label={t("settings.playback.follow")}
          checked={preferences.followPlayback}
          onChange={(followPlayback) => updatePreferences({ followPlayback })}
        />
        <p className="text-ink-soft text-xs">{t("settings.playback.hint")}</p>
      </Section>
    ),
    keys: <KeyTable />,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          cancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("settings.title")}
        className="border-line bg-paper text-ink flex h-[min(40rem,92dvh)] w-full max-w-4xl flex-col overflow-hidden rounded-xl border shadow-2xl"
      >
        <h2 className="text-ink-soft border-line shrink-0 border-b px-4 py-2 text-sm">
          {t("settings.title")}
        </h2>
        <div className="flex min-h-0 flex-1">
          <nav className="border-line flex w-56 shrink-0 flex-col overflow-y-auto border-r py-3">
            {GROUPS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-current={group === entry.id}
                onClick={() => setGroup(entry.id)}
                className={`flex items-center gap-4 border-l-[3px] px-5 py-2.5 text-left text-sm ${
                  group === entry.id
                    ? "border-accent bg-accent/10 font-semibold"
                    : "hover:bg-line/40 border-transparent"
                }`}
              >
                <GroupIcon path={entry.icon} />
                {t(entry.label)}
              </button>
            ))}
          </nav>
          <div className="bg-desk flex min-w-0 flex-1 flex-col overflow-y-auto px-8 py-2">
            {panels[group]}
          </div>
        </div>
        <div className="border-line flex shrink-0 flex-wrap justify-between gap-2 border-t px-4 py-3">
          <button type="button" onClick={resetAll} className={BUTTON}>
            {t("settings.resetAll")}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              autoFocus
              onClick={onClose}
              className="bg-accent hover:bg-accent-strong min-w-28 rounded-md px-4 py-1.5 text-sm font-medium text-white"
            >
              {t("common.ok")}
            </button>
            <button
              type="button"
              onClick={cancel}
              className={`${BUTTON} min-w-28`}
            >
              {t("common.cancel")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Follows the system or sets one of the two schemes. */
function chooseThemeChoice(choice: ThemeChoice): void {
  if (choice === "system") {
    followSystemTheme();
  } else {
    chooseTheme(choice);
  }
}

/** The sign of a group in the list. */
function GroupIcon({ path }: { path: string }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

/** Some settings that belong together - a line parts them from the next. */
function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}): ReactElement {
  return (
    <section className="border-line flex flex-col gap-4 border-b py-6 last:border-b-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** A box to tick or one of several choices, with what it stands for. */
function Choice({
  kind,
  label,
  checked,
  onChange,
}: {
  kind: "checkbox" | "radio";
  label: string;
  checked: boolean;
  onChange: (checked: Preferences["lineNumbers"]) => void;
}): ReactElement {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type={kind}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-accent size-4"
      />
      {label}
    </label>
  );
}

/** A small picture of the program in one of the colour schemes. */
function ThemePicture({ theme }: { theme: Theme }): ReactElement {
  const dark = theme === "dark";
  return (
    <span
      aria-hidden="true"
      className={`border-line flex h-24 w-36 items-center justify-center rounded-md border ${
        dark ? "bg-[#1f1f1f]" : "bg-[#fffdf8]"
      }`}
    >
      <span
        className={`flex w-24 flex-col gap-1.5 rounded p-2 ${
          dark ? "bg-[#181818]" : "bg-[#efe9df]"
        }`}
      >
        {["w-full", "w-full", "w-1/2"].map((width, index) => (
          <span
            key={index}
            className={`h-1 rounded ${width} ${
              dark ? "bg-[#cccccc]" : "bg-[#2a2520]"
            }`}
          />
        ))}
        <span className="mt-1 flex gap-1.5">
          <span className="bg-accent h-2.5 w-8 rounded-sm" />
          <span
            className={`h-2.5 w-8 rounded-sm ${
              dark ? "bg-[#555555]" : "bg-[#d9d0c3]"
            }`}
          />
        </span>
      </span>
    </span>
  );
}

/** The keys of the program as a table that can be searched. */
function KeyTable(): ReactElement {
  const t = useTranslation();
  const [wanted, setWanted] = useState("");
  const needle = wanted.trim().toLowerCase();
  const found = SHORTCUTS.filter(([keys, effect]) =>
    `${t(keys)} ${t(effect)}`.toLowerCase().includes(needle),
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 py-6">
      <input
        type="search"
        value={wanted}
        onChange={(event) => setWanted(event.target.value)}
        placeholder={t("settings.keys.search")}
        aria-label={t("settings.keys.search")}
        className="border-line bg-paper focus:border-accent w-64 self-end rounded-md border px-3 py-1.5 text-sm outline-none"
      />
      <div className="border-line bg-paper min-h-0 flex-1 overflow-y-auto border">
        <table className="w-full text-sm">
          <thead className="bg-paper text-ink-soft sticky top-0 text-xs uppercase">
            <tr>
              <th className="px-6 py-3 text-left font-normal">
                {t("settings.keys.columnAction")}
              </th>
              <th className="border-line border-l px-6 py-3 text-left font-normal">
                {t("settings.keys.columnKeys")}
              </th>
            </tr>
          </thead>
          <tbody>
            {found.map(([keys, effect]) => (
              <tr key={keys} className="odd:bg-line/30">
                <td className="px-6 py-2.5">{t(effect)}</td>
                <td className="border-line border-l px-6 py-2.5 whitespace-nowrap">
                  {t(keys)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {found.length === 0 ? (
          <p className="text-ink-soft px-6 py-4 text-sm">
            {t("settings.keys.nothingFound")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
