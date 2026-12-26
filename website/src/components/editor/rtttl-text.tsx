/**
 * The text of ringtones in RTTTL, coloured and marked: a long line for
 * every voice.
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
import type { TextRange } from "@/lib/editor/score-commands";
import type { SoundingRange } from "@/lib/editor/text-marks";
import { highlightRtttlLines } from "@/lib/rtttl/highlight";

type RtttlTextProps = CodeTextView &
  CodeTextEvents & {
    /** The whole text of the file. */
    text: string;
    /** The notes that sound right now, to be marked. */
    sounding: readonly SoundingRange[];
    /** The notes selected on the sheet, to be marked. */
    selected: readonly TextRange[];
  };

/** A text field for ringtones. */
export function RtttlText({ text, ...rest }: RtttlTextProps): ReactElement {
  const { coloured } = rest;
  const lines = useMemo(
    () =>
      coloured
        ? highlightRtttlLines(text).map((tokens) =>
            tokens.map((token) => ({
              look: `rtttl-${token.kind}`,
              text: token.text,
            })),
          )
        : [],
    [text, coloured],
  );
  return (
    <CodeText {...rest} text={text} label="RTTTL" lines={lines} dense={false} />
  );
}
