/**
 * Typing the words of a song right below the notes, syllable by syllable.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";
import type { ChangeEvent, KeyboardEvent, ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

/** The syllable that is being typed. */
export type Lyric = {
  /** Where its note stands in the ABC text. */
  place: number;
  /** Which line of words it belongs to, from 0. */
  verse: number;
  value: string;
};

/** Where the user goes on: notes along the voice, and lines of words. */
export type LyricStep = {
  /** 1 for the next note, -1 for the one before, 0 to stay. */
  notes: -1 | 0 | 1;
  /** 1 for the line of words below, -1 for the one above. */
  verses: -1 | 0 | 1;
  /** Whether a hyphen was typed - null if the user just moved on. */
  joined: boolean | null;
};

type LyricInputProps = {
  lyric: Lyric;
  /** The middle and the top of the field on the sheet, in pixels. */
  spot: { left: number; top: number };
  onChange: (value: string) => void;
  /** The syllable is done: how to go on, null to end typing. */
  onDone: (value: string, step: LyricStep | null) => void;
  /** The user wants to leave the syllable as it was. */
  onCancel: () => void;
};

const HYPHEN = "-";
const STAY: LyricStep = { notes: 0, verses: 0, joined: null };
const NEXT: LyricStep = { ...STAY, notes: 1 };

/** Where the arrow keys lead, if the caret has no way to go. */
const ARROWS: Readonly<Record<string, LyricStep | undefined>> = {
  ArrowUp: { ...STAY, verses: -1 },
  ArrowDown: { ...STAY, verses: 1 },
  ArrowLeft: { ...STAY, notes: -1 },
  ArrowRight: NEXT,
};

/**
 * A small field below a note.
 *
 * @remarks
 * A blank or Enter goes to the next note, a hyphen too and joins the
 * syllables, an underscore holds the syllable before. The arrows go along
 * the notes and up and down between the verses. Leaving the field keeps
 * what was typed, Escape drops it.
 */
export function LyricInput({
  lyric,
  spot,
  onChange,
  onDone,
  onCancel,
}: LyricInputProps): ReactElement {
  const t = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // What is there already is replaced by typing, and kept by going on.
    inputRef.current?.select();
  }, [lyric.place, lyric.verse]);

  // By the text and not by the keys: a phone reports no keys.
  function type(event: ChangeEvent<HTMLInputElement>): void {
    const { value } = event.target;
    // Typed over a syllable that is selected, the sign leaves it as it is.
    const before = value.slice(0, -1) || lyric.value;
    const composing = (event.nativeEvent as InputEvent).isComposing;
    if (value.endsWith(" ") && !composing) {
      onDone(before, NEXT);
    } else if (value.endsWith(HYPHEN) && !lyric.value.endsWith(HYPHEN)) {
      // Without a syllable it is the hyphen of the one before that goes on.
      onDone(before || HYPHEN, { ...NEXT, joined: before !== "" });
    } else {
      onChange(value);
    }
  }

  function pressKey(event: KeyboardEvent<HTMLInputElement>): void {
    const { selectionStart, selectionEnd } = event.currentTarget;
    const arrow = ARROWS[event.key];
    const room =
      (event.key === "ArrowLeft" && selectionStart !== 0) ||
      (event.key === "ArrowRight" && selectionEnd !== lyric.value.length);
    if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onDone(lyric.value, NEXT);
    } else if (event.key === "Escape") {
      onCancel();
    } else if (arrow && !room) {
      event.preventDefault();
      onDone(lyric.value, arrow);
    }
  }

  return (
    <input
      ref={inputRef}
      type="text"
      autoFocus
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      value={lyric.value}
      placeholder={`${lyric.verse + 1}.`}
      aria-label={t("shell.menu.add.lyrics")}
      data-lyric-input
      onChange={type}
      onBlur={() => onDone(lyric.value, null)}
      onKeyDown={pressKey}
      onClick={(event) => event.stopPropagation()}
      style={{ left: spot.left, top: spot.top }}
      className="border-accent bg-paper absolute z-10 w-24 -translate-x-1/2 rounded-md border px-1.5 py-0.5 text-center font-serif text-base outline-none"
    />
  );
}
