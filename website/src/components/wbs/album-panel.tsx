/**
 * The album of mishaps: what was seen already, and hints at the rest.
 *
 * @module
 */
import type { ReactElement } from "react";
import { ALBUM, ALBUM_REWARD } from "@/lib/wbs/album";

type AlbumPanelProps = {
  /** The ids of the entries discovered so far. */
  seen: readonly string[];
};

/** The album, folded away until somebody wants to look. */
export function AlbumPanel({ seen }: AlbumPanelProps): ReactElement {
  const found = ALBUM.filter((entry) => seen.includes(entry.id)).length;
  return (
    <details className="border-line bg-paper rounded-xl border p-4 shadow-sm">
      <summary className="cursor-pointer font-serif text-lg">
        Pannen-Album ({found} von {ALBUM.length})
      </summary>
      <p className="text-ink-soft mt-2 text-sm">
        Jede Panne, die zum ersten Mal passiert, kommt ins Album und bringt{" "}
        {ALBUM_REWARD} Münzen.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {ALBUM.map((entry) => {
          const known = seen.includes(entry.id);
          return (
            <li
              key={entry.id}
              className={
                known
                  ? "border-accent rounded-lg border px-3 py-2"
                  : "border-line rounded-lg border border-dashed px-3 py-2 opacity-70"
              }
            >
              <span className="wbs-festive text-lg font-bold">
                {known ? entry.title : "???"}
              </span>
              {known ? null : (
                <span className="text-ink-soft block text-xs">
                  {entry.hint}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
