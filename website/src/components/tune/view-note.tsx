/**
 * The remark that the text is not what the file holds.
 *
 * @module
 */

import type { ReactElement } from "react";

/** How the remark looks that the text is not what the file holds. */
const VIEW_NOTE =
  "border-accent bg-accent/10 text-accent-strong mb-1 flex shrink-0 flex-wrap items-center gap-2 rounded-md border px-3 py-1 text-xs font-semibold";

/** The remark that the text is not what the file holds, with the way back. */
export function ViewNote({
  text,
  resetLabel,
  onReset,
}: {
  text: string;
  resetLabel: string;
  onReset: () => void;
}): ReactElement {
  return (
    <div role="note" data-view-note className={VIEW_NOTE}>
      <span className="min-w-0 flex-1">{text}</span>
      <button
        type="button"
        onClick={onReset}
        className="border-accent bg-paper hover:bg-desk shrink-0 rounded border px-2 py-0.5 whitespace-nowrap"
      >
        {resetLabel}
      </button>
    </div>
  );
}
