/**
 * The window that makes a songbook: the user ticks tunes, puts them in
 * order and chooses what is printed of them.
 *
 * @module
 */
"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import {
  readStorage,
  readStoredList,
  writeStorage,
} from "@/lib/browser-storage";
import { useTranslation } from "@/lib/i18n/use-translation";
import { TUNING_LABELS } from "@/lib/notation-labels";
import { readPreferences } from "@/lib/preferences";
import type { SongbookChoice } from "@/lib/songbook";
import { movedSong, voiceNames } from "@/lib/songbook";
import type { Tuning } from "@/lib/transposition";
import { AS_WRITTEN, TUNINGS } from "@/lib/transposition";
import type { Tune } from "@/lib/tune-library";
import { searchTunes } from "@/lib/tune-library";

type SongbookDialogProps = {
  /** All tunes to choose from. */
  songs: readonly Tune[];
  /** The user decided: what to print, null for nothing. */
  onChoice: (choice: SongbookChoice | null) => void;
  /** The user wants to play the tunes one after another. */
  onStage: (songs: readonly Tune[]) => void;
};

/** What the last songbook is remembered under. */
const TITLE_KEY = "abcscore.songbook-title";
export const SONGS_KEY = "abcscore.songbook-songs";

/** The value of the entry that prints the scores. */
const SCORE = "";

const SELECT = "border-line bg-paper min-w-0 rounded-md border px-2 py-1";
const FIELD = "border-line bg-paper w-full rounded-md border px-2 py-1";
const SMALL_BUTTON =
  "border-line hover:bg-desk rounded border px-2 py-0.5 text-xs disabled:opacity-40";
const LIST =
  "border-line min-h-24 flex-1 overflow-y-auto rounded-md border p-2";

/**
 * A window over the program with all tunes, and those of the songbook.
 *
 * @remarks
 * The title and the tunes of the last songbook are there again. Escape and
 * a click beside the window cancel.
 */
export function SongbookDialog({
  songs,
  onChoice,
  onStage,
}: SongbookDialogProps): ReactElement {
  const t = useTranslation();
  const [title, setTitle] = useState(
    () => readStorage(TITLE_KEY) || t("shell.songbook.name"),
  );
  const [ids, setIds] = useState<readonly string[]>(() =>
    readStoredList(SONGS_KEY),
  );
  const [query, setQuery] = useState("");
  const [voice, setVoice] = useState(SCORE);
  const [tuning, setTuning] = useState<Tuning>(AS_WRITTEN.tuning);
  const [valves, setValves] = useState(() => readPreferences().valves);
  const found = useMemo(() => searchTunes(songs, query), [songs, query]);
  // Tunes of a folder that is closed now are left out.
  const chosen = useMemo(
    () => ids.flatMap((id) => songs.find((song) => song.id === id) ?? []),
    [ids, songs],
  );
  const chosenIds = chosen.map((song) => song.id);
  const voices = useMemo(
    () =>
      voiceNames(chosen, (number) => t("editor.voices.unnamed", { number })),
    [chosen, t],
  );
  const shownVoice = voices.includes(voice) ? voice : SCORE;

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onChoice(null);
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", closeOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
  }, [onChoice]);

  function toggle(id: string): void {
    setIds(
      chosenIds.includes(id)
        ? chosenIds.filter((other) => other !== id)
        : [...chosenIds, id],
    );
  }

  function addFound(): void {
    setIds([...new Set([...chosenIds, ...found.map((song) => song.id)])]);
  }

  function remember(): void {
    writeStorage(TITLE_KEY, title.trim());
    writeStorage(SONGS_KEY, JSON.stringify(chosenIds));
  }

  function agree(event: FormEvent): void {
    event.preventDefault();
    remember();
    onChoice({
      title,
      songs: chosen,
      voice: shownVoice || null,
      tuning,
      valves,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:pt-[8dvh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onChoice(null);
        }
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={t("shell.songbook.name")}
        onSubmit={agree}
        className="border-line bg-paper text-ink flex h-[84dvh] w-full max-w-3xl flex-col gap-3 rounded-xl border p-5 text-sm shadow-lg"
      >
        <h2 className="text-base font-semibold">{t("shell.songbook.name")}</h2>
        <label className="flex items-center gap-3">
          {t("shell.ask.newTune.label")}
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className={FIELD}
          />
        </label>
        <div className="flex min-h-0 flex-1 flex-col gap-3 sm:flex-row">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  // Searching does not write the file yet.
                  if (event.key === "Enter") {
                    event.preventDefault();
                  }
                }}
                placeholder={t("library.search.tunePlaceholder")}
                aria-label={t("library.search.tuneLabel")}
                className={FIELD}
              />
              <button type="button" onClick={addFound} className={SMALL_BUTTON}>
                {t("shell.export.all")}
              </button>
              <button
                type="button"
                onClick={() => setIds([])}
                className={SMALL_BUTTON}
              >
                {t("shell.export.none")}
              </button>
            </div>
            <div className={LIST}>
              {found.map((song) => (
                <label
                  key={song.id}
                  title={song.fileName}
                  className="flex items-center gap-2 py-0.5"
                >
                  <input
                    type="checkbox"
                    checked={chosenIds.includes(song.id)}
                    onChange={() => toggle(song.id)}
                    className="accent-accent"
                  />
                  <span className="truncate">{song.title}</span>
                </label>
              ))}
              {found.length === 0 ? t("library.list.noTuneFound") : null}
            </div>
          </div>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
            <span className="py-1 font-semibold">
              {t("library.list.count", { count: chosen.length })}
            </span>
            <ol className={LIST}>
              {chosen.map((song, index) => (
                <li key={song.id} className="flex items-center gap-1 py-0.5">
                  <span className="min-w-0 flex-1 truncate">
                    {index + 1}. {song.title}
                  </span>
                  <button
                    type="button"
                    title={t("shell.songbook.up")}
                    aria-label={`${song.title}: ${t("shell.songbook.up")}`}
                    disabled={index === 0}
                    onClick={() => setIds(movedSong(chosenIds, song.id, -1))}
                    className={SMALL_BUTTON}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    title={t("shell.songbook.down")}
                    aria-label={`${song.title}: ${t("shell.songbook.down")}`}
                    disabled={index === chosen.length - 1}
                    onClick={() => setIds(movedSong(chosenIds, song.id, 1))}
                    className={SMALL_BUTTON}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    title={t("shell.menu.edit.delete")}
                    aria-label={`${song.title}: ${t("shell.menu.edit.delete")}`}
                    onClick={() => toggle(song.id)}
                    className={SMALL_BUTTON}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <select
            aria-label={t("shell.menu.add.voice")}
            value={shownVoice}
            onChange={(event) => setVoice(event.target.value)}
            className={SELECT}
          >
            <option value={SCORE}>{t("shell.export.score")}</option>
            {voices.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2">
            {t("shell.export.tuning")}
            <select
              value={tuning}
              onChange={(event) =>
                setTuning(
                  TUNINGS.find((other) => other === event.target.value) ??
                    AS_WRITTEN.tuning,
                )
              }
              className={SELECT}
            >
              {TUNINGS.map((other) => (
                <option key={other} value={other}>
                  {t(TUNING_LABELS[other])}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            {t("shell.menu.view.valves")}
            <select
              value={valves}
              onChange={(event) =>
                setValves(
                  TUNINGS.find((other) => other === event.target.value) ??
                    "off",
                )
              }
              className={SELECT}
            >
              <option value="off">{t("shell.menu.view.valves.off")}</option>
              {TUNINGS.map((other) => (
                <option key={other} value={other}>
                  {t(TUNING_LABELS[other])}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onChoice(null)}
            className="border-line hover:bg-desk rounded-md border px-3 py-1.5"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            disabled={chosen.length === 0}
            onClick={() => {
              remember();
              onStage(chosen);
            }}
            className="border-line hover:bg-desk rounded-md border px-3 py-1.5 disabled:opacity-50"
          >
            {t("shell.menu.view.stage")}
          </button>
          <button
            type="submit"
            disabled={chosen.length === 0 || title.trim() === ""}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white disabled:opacity-50"
          >
            {t("shell.export.confirm")}
          </button>
        </div>
      </form>
    </div>
  );
}
