/**
 * Several tunes on the music stand, one after the other.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import { TuneView } from "@/components/tune-view";
import { NO_HISTORY } from "@/lib/edit-history";
import { movedText } from "@/lib/moved-text";
import type { Tuning } from "@/lib/transposition";
import { soundShift } from "@/lib/transposition";
import type { Tune } from "@/lib/tune-library";
import { useStage } from "@/lib/use-stage";

/** The tunes that are played from the music stand, and which is shown. */
export type Setlist = { songs: readonly Tune[]; at: number };

type SetlistViewProps = {
  setlist: Setlist;
  viewTuning: Tuning;
  /** Shows another tune. */
  onChange: (setlist: Setlist) => void;
  onClose: () => void;
  onSelection: (selected: boolean) => void;
};

/** The shown tune as large as the screen, only to be read and played. */
export function SetlistView({
  setlist,
  viewTuning,
  onChange,
  onClose,
  onSelection,
}: SetlistViewProps): ReactElement | null {
  const { songs, at } = setlist;
  const song = songs[at];
  useStage(true, onClose);

  function turn(direction: 1 | -1): void {
    const next = Math.max(0, Math.min(songs.length - 1, at + direction));
    onChange({ songs, at: next });
  }

  return song ? (
    <TuneView
      key={`${song.id}@${viewTuning}`}
      text={movedText(song.abc, viewTuning, true)}
      ringtoneTitle={null}
      soundShift={soundShift(viewTuning)}
      viewNote=""
      viewResetLabel=""
      onViewReset={doNothing}
      storageKey={`song:${song.id}`}
      dirty={false}
      history={NO_HISTORY}
      onChange={doNothing}
      onHistory={doNothing}
      onSave={doNothing}
      transportSlot={null}
      onSelection={onSelection}
      toolbarHidden
      onToolbarHidden={doNothing}
      setlist={{
        place: `${at + 1}/${songs.length}`,
        onSong: turn,
        onClose,
      }}
    />
  ) : null;
}

/** For what cannot happen on the music stand. */
function doNothing(): void {}
