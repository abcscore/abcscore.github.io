/**
 * Typing a chord symbol right above its note.
 *
 * @module
 */
"use client";

import { useEffect, useRef } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

/** The chord symbol that is being typed. */
export type ChordEntry = {
  /** Where its note stands in the ABC text. */
  place: number;
  value: string;
};

type ChordInputProps = {
  chord: ChordEntry;
  /** The middle and the lower end of the field on the sheet, in pixels. */
  spot: { left: number; bottom: number };
  onChange: (value: string) => void;
  /** The symbol is done: 1 goes on to the next note, -1 to the one before,
   * null ends typing. */
  onDone: (value: string, step: 1 | -1 | null) => void;
  /** The user wants to leave the symbol as it was. */
  onCancel: () => void;
};

/**
 * A small field above a note.
 *
 * @remarks
 * A blank or Enter goes to the next note, the arrows go along the notes.
 * Leaving the field keeps what was typed, Escape drops it.
 */
export function ChordInput({
  chord,
  spot,
  onChange,
  onDone,
  onCancel,
}: ChordInputProps): ReactElement {
  const t = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // What is there already is replaced by typing, and kept by going on.
    inputRef.current?.select();
  }, [chord.place]);

  // By the text and not by the keys: a phone reports no keys.
  function type(value: string): void {
    if (value.endsWith(" ")) {
      // Typed over a symbol that is selected, the blank leaves it as it is.
      onDone(value.trim() || chord.value, 1);
    } else {
      onChange(value);
    }
  }

  function pressKey(event: KeyboardEvent<HTMLInputElement>): void {
    const { selectionStart, selectionEnd } = event.currentTarget;
    let step: 1 | -1 | null = null;
    if (
      event.key === "Enter" ||
      (event.key === "ArrowRight" && selectionEnd === chord.value.length)
    ) {
      step = 1;
    } else if (event.key === "ArrowLeft" && selectionStart === 0) {
      step = -1;
    }
    if (event.key === "Escape") {
      onCancel();
    } else if (step !== null) {
      event.preventDefault();
      onDone(chord.value, step);
    }
  }

  return (
    <input
      ref={inputRef}
      type="text"
      autoFocus
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      value={chord.value}
      placeholder="C, G7, Am"
      aria-label={t("shell.menu.add.chord")}
      data-chord-input
      onChange={(event) => type(event.target.value)}
      onBlur={() => onDone(chord.value, null)}
      onKeyDown={pressKey}
      onClick={(event) => event.stopPropagation()}
      style={{ left: spot.left, top: spot.bottom }}
      className="border-accent bg-paper absolute z-10 w-24 -translate-x-1/2 -translate-y-full rounded-md border px-1.5 py-0.5 text-center text-base outline-none"
    />
  );
}
