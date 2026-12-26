/**
 * Listening to somebody who plays along: the notes of the sheet get a
 * colour that says whether they were right.
 *
 * @module
 */
"use client";

import * as abcjs from "abcjs";
import { useEffect, useRef, useState } from "react";
import type { ScoreItem } from "./editor/score-items";
import { listenToPitch } from "./microphone";
import { noteOf } from "./pitch-detection";
import { PlayAlong } from "./play-along";

/** The class names of the colours, see app/globals.css. */
const RIGHT_CLASS = "note-right";
const WRONG_CLASS = "note-wrong";
export const VERDICT_CLASSES = [RIGHT_CLASS, WRONG_CLASS];

/** How many notes were judged, and how many of them were right. */
export type PlayedNotes = { right: number; all: number };

/** What the sheet needs to have its notes judged. */
export type PlayAlongView = {
  /** Whether the microphone is listened to. */
  listening: boolean;
  played: PlayedNotes;
  /** Starts to listen, or ends that. */
  toggle: () => void;
  /** The playback comes to a note - null for a rest or the end. */
  arrive: (item: ScoreItem | null, pitches: readonly number[]) => void;
  /** Takes the colours away, for a new try. */
  clear: () => void;
  /** The try is over: how it went is told, also what is still judged. */
  finish: () => void;
};

const NOTHING_PLAYED: PlayedNotes = { right: 0, all: 0 };

/** With fewer notes it was no try that is worth remembering. */
const FEWEST_NOTES = 5;

/**
 * Judges what is played along with a sheet.
 *
 * @param onFailure - told if the microphone cannot be used
 * @param onResult - told how a try went that started at a time, given in
 *   milliseconds since 1970 - again if more of its notes were judged
 */
export function usePlayAlong(
  onFailure: () => void,
  onResult: (startedAt: number, played: PlayedNotes) => void,
): PlayAlongView {
  const [end, setEnd] = useState<(() => void) | null>(null);
  const [played, setPlayed] = useState(NOTHING_PLAYED);
  /** The verdicts by the place of the note, with what is drawn for it. */
  const verdicts = useRef(
    new Map<number, { elements: Element[]; right: boolean }>(),
  );
  const items = useRef(new Map<number, ScoreItem>());
  const judge = useRef<PlayAlong | null>(null);
  /** The try: when it started, and whether it is over. */
  const attempt = useRef({ startedAt: 0, over: false });
  /** What ends the try, as of the latest render. */
  const finishRef = useRef(finish);
  const resultRef = useRef(onResult);

  useEffect(() => {
    finishRef.current = finish;
    resultRef.current = onResult;
  });

  // Whoever closes the tune in the middle of a try has ended it, too.
  useEffect(() => () => finishRef.current(), []);

  useEffect(() => () => end?.(), [end]);

  function report(id: number, right: boolean): void {
    const elements = items.current.get(id)?.elements ?? [];
    for (const element of elements) {
      element.classList.toggle(RIGHT_CLASS, right);
      element.classList.toggle(WRONG_CLASS, !right);
    }
    verdicts.current.set(id, { elements, right });
    setPlayed(counted());
    // The last note is judged a moment after the playback has ended.
    if (attempt.current.over) {
      tellResult();
    }
  }

  function counted(): PlayedNotes {
    const all = [...verdicts.current.values()];
    return {
      right: all.filter((verdict) => verdict.right).length,
      all: all.length,
    };
  }

  function tellResult(): void {
    const notes = counted();
    if (notes.all >= FEWEST_NOTES) {
      resultRef.current(attempt.current.startedAt, notes);
    }
  }

  function finish(): void {
    if (!attempt.current.over) {
      attempt.current.over = true;
      tellResult();
    }
  }

  function clear(): void {
    finish();
    for (const { elements } of verdicts.current.values()) {
      elements.forEach((element) =>
        element.classList.remove(RIGHT_CLASS, WRONG_CLASS),
      );
    }
    verdicts.current.clear();
    items.current.clear();
    judge.current?.reset();
    attempt.current = { startedAt: Date.now(), over: false };
    setPlayed(NOTHING_PLAYED);
  }

  async function start(): Promise<void> {
    const listener = new PlayAlong(report);
    try {
      const stop = await listenToPitch((frequency) =>
        listener.hear(
          frequency === null ? null : noteOf(frequency).pitch,
          performance.now(),
        ),
      );
      judge.current = listener;
      setEnd(() => stop);
    } catch {
      onFailure();
    }
  }

  return {
    listening: end !== null,
    played,
    toggle: () => {
      clear();
      if (end) {
        judge.current = null;
        setEnd(null);
      } else {
        void start();
      }
    },
    arrive: (item, pitches) => {
      if (item) {
        items.current.set(item.start, item);
      }
      judge.current?.expect(
        item && { id: item.start, pitches },
        performance.now(),
      );
    },
    clear,
    finish,
  };
}

/**
 * What the notes of a text sound like.
 *
 * @param abc - the ABC text that is drawn
 * @param shift - semitones the tune sounds above what the text says
 * @returns the pitches as MIDI numbers, by where their note starts - none
 *   for a note a tie leads to
 */
export function soundingPitches(
  abc: string,
  shift: number,
): Map<number, number[]> {
  const pitches = new Map<number, number[]>();
  const tracks =
    abcjs.parseOnly(abc)[0]?.setUpAudio({ midiTranspose: shift }).tracks ?? [];
  for (const event of tracks.flat() as {
    cmd?: string;
    pitch?: number;
    startChar?: number;
  }[]) {
    if (event.cmd === "note" && event.startChar !== undefined) {
      const known = pitches.get(event.startChar) ?? [];
      pitches.set(event.startChar, [...known, event.pitch ?? 0]);
    }
  }
  return pitches;
}
