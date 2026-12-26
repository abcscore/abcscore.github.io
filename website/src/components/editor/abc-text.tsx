/**
 * The text of an ABC file, coloured and marked.
 *
 * @module
 */
"use client";

import { useMemo } from "react";
import type { ReactElement } from "react";
import { CodeText } from "@/components/editor/code-text";
import type {
  CodeTextEvents,
  CodeTextView,
} from "@/components/editor/code-text";
import { highlightAbc, lookOfLine } from "@/lib/editor/abc-highlight";
import type { TextRange } from "@/lib/editor/score-commands";
import type { SoundingRange } from "@/lib/editor/text-marks";
import { useTranslation } from "@/lib/i18n/use-translation";

type AbcTextProps = CodeTextView &
  CodeTextEvents & {
    /** The whole text of the file. */
    abc: string;
    /** The parts of the text that sound right now, to be marked. */
    sounding: readonly SoundingRange[];
  };

/** Nothing to mark. */
const NOTHING: readonly TextRange[] = [];

/** A text field for the ABC text. */
export function AbcText({ abc, ...rest }: AbcTextProps): ReactElement {
  const t = useTranslation();
  const { coloured } = rest;
  const lines = useMemo(
    () => (coloured ? highlightAbc(abc).map(lookOfLine) : []),
    [abc, coloured],
  );
  return (
    <CodeText
      {...rest}
      text={abc}
      label={t("editor.text.label")}
      lines={lines}
      dense
      selected={NOTHING}
    />
  );
}
