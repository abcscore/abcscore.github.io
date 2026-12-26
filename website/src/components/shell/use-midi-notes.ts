/**
 * Notes from a MIDI keyboard for the shown file.
 *
 * @module
 */
"use client";

import type { RefObject } from "react";
import { useState } from "react";
import type { Questions } from "@/components/shell/use-questions";
import type { TuneViewHandle } from "@/components/tune-view";
import { useTranslation } from "@/lib/i18n/use-translation";
import { listenToMidi } from "@/lib/midi-keyboard";

/**
 * Lets the user write with a MIDI keyboard.
 *
 * @param viewRef - the editor of the shown file
 * @param questions - the way to tell the user that there is no keyboard
 * @returns whether the program listens, and what starts and ends that
 */
export function useMidiNotes(
  viewRef: RefObject<TuneViewHandle | null>,
  { tell }: Questions,
): { listening: boolean; toggleMidi: () => Promise<void> } {
  const t = useTranslation();
  /** Ends the listening to a MIDI keyboard, null while nobody listens. */
  const [endMidi, setEndMidi] = useState<(() => void) | null>(null);

  /** Starts to take notes from a MIDI keyboard, or ends that. */
  async function toggleMidi(): Promise<void> {
    if (endMidi) {
      endMidi();
      setEndMidi(null);
    } else {
      try {
        const end = await listenToMidi((pitch, chord) =>
          viewRef.current?.writePitch(pitch, chord),
        );
        setEndMidi(() => end);
      } catch {
        await tell(t("shell.menu.tools.midi"), t("shell.midi.failed"));
      }
    }
  }

  return { listening: endMidi !== null, toggleMidi };
}
