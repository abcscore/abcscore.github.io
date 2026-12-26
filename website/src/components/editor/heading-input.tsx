/**
 * Typing the title or the composer right where the sheet shows it.
 *
 * @module
 */
"use client";

import { useState } from "react";
import type { KeyboardEvent, ReactElement } from "react";
import type { FieldLetter } from "@/lib/editor/abc-fields";
import { useTranslation } from "@/lib/i18n/use-translation";

/** A text of the sheet that is being typed. */
export type Heading = {
  /** The header field the text belongs to. */
  letter: FieldLetter;
  /** What the field holds so far. */
  value: string;
  /** Where the text stands on the sheet, from its top, in pixels. */
  top: number;
  /** How high the text is drawn, in pixels. */
  height: number;
};

type HeadingInputProps = {
  heading: Heading;
  /** The user is done: the new text, or null to leave the old one. */
  onDone: (value: string | null) => void;
};

/** Where the sheet draws each text: the title in the middle. */
const ALIGNMENT: Partial<Record<FieldLetter, string>> = {
  T: "text-center",
  C: "text-right italic",
};

/**
 * A field lying over a text of the sheet, as wide as the sheet.
 *
 * @remarks
 * Enter or leaving the field takes the text over, Escape drops it.
 */
export function HeadingInput({
  heading,
  onDone,
}: HeadingInputProps): ReactElement {
  const t = useTranslation();
  const [value, setValue] = useState(heading.value);

  function pressKey(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      onDone(null);
    }
  }

  return (
    <input
      type="text"
      autoFocus
      value={value}
      aria-label={
        heading.letter === "T"
          ? t("editor.heading.title")
          : t("editor.heading.composer")
      }
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => onDone(value)}
      onKeyDown={pressKey}
      onClick={(event) => event.stopPropagation()}
      style={{
        top: heading.top,
        height: heading.height,
        fontSize: heading.height,
      }}
      className={`border-accent bg-paper absolute inset-x-4 box-content rounded-md border px-2 py-1 font-serif leading-none outline-none -translate-y-1 ${
        ALIGNMENT[heading.letter] ?? ""
      }`}
    />
  );
}
