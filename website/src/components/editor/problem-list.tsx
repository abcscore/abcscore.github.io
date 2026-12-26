/**
 * What is wrong with the text of a tune, as a list below the text: errors and
 * warnings with their place and, where there is one, a fix to click.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import type {
  AbcFix,
  AbcFixKind,
  AbcProblem,
  AbcProblemKind,
  AbcProblemSeverity,
} from "@/lib/editor/abc-problems";
import { MIDI_FAMILIES } from "@/lib/general-midi";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";

type ProblemListProps = {
  /** The problems in the order of the text. */
  problems: readonly AbcProblem[];
  /** Whether the problems belong to the text as it is right now. */
  fresh: boolean;
  /** The user chose a problem to be shown in the text. */
  onPick: (problem: AbcProblem) => void;
  /** The user chose the fix of a problem. */
  onFix: (fix: AbcFix) => void;
  /** The user chose all fixes at once. */
  onFixAll: () => void;
};

/** How the buttons of the fixes look. */
const FIX_BUTTON =
  "border-line hover:border-accent hover:text-accent shrink-0 rounded border px-1.5 py-px whitespace-nowrap disabled:opacity-50";

/** The severities in the order they are counted in. */
const SEVERITIES: readonly AbcProblemSeverity[] = ["error", "warning"];

/** The text that counts the problems of a severity. */
const COUNTS: Readonly<Record<AbcProblemSeverity, MessageKey>> = {
  error: "editor.problems.errors",
  warning: "editor.problems.warnings",
};

/** The text of the problems the program finds itself, by their kind. */
const MESSAGES: Readonly<Partial<Record<AbcProblemKind, MessageKey>>> = {
  measureLong: "editor.problems.measureLong",
  measureShort: "editor.problems.measureShort",
  tooHigh: "editor.problems.tooHigh",
  tooLow: "editor.problems.tooLow",
  rtttlUnreadable: "editor.problems.rtttlUnreadable",
  rtttlUncommon: "editor.problems.rtttlUncommon",
  rtttlTempo: "editor.problems.rtttlTempo",
  rtttlStructure: "shell.import.failed.rtttl",
};

/** The names of the instruments, by their number in General MIDI. */
const INSTRUMENT_NAMES: ReadonlyMap<string, MessageKey> = new Map(
  MIDI_FAMILIES.flatMap(({ instruments }) =>
    instruments.map(({ program, labelKey }) => [String(program), labelKey]),
  ),
);

/** What the button of a fix says - a replacement shows itself. */
const FIXES: Readonly<Record<Exclude<AbcFixKind, "replace">, MessageKey>> = {
  remove: "editor.problems.fix.remove",
  fillRest: "editor.problems.fix.fillRest",
  splitBar: "editor.problems.fix.splitBar",
};

/** The drawing of every severity: a cross in a circle, a mark in a triangle. */
const ICON_PATHS: Readonly<Record<AbcProblemSeverity, string>> = {
  error:
    "M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM5.6 4.7 8 7.1l2.4-2.4.9.9L8.9 8l2.4 2.4-.9.9L8 8.9l-2.4 2.4-.9-.9L7.1 8 4.7 5.6l.9-.9Z",
  warning:
    "M8 1.6 15 14H1L8 1.6Zm-.7 4.9v3.6h1.4V6.5H7.3Zm0 4.7v1.4h1.4v-1.4H7.3Z",
};

/**
 * The numbers of errors and warnings; below them every problem with its
 * place, what is wrong and the button of its fix.
 *
 * @remarks
 * What the notation library reports is shown in its own words, which are
 * English. A click on a problem shows its place in the text. While the
 * text is changing the fixes rest: their places may no longer be right.
 */
export function ProblemList({
  problems,
  fresh,
  onPick,
  onFix,
  onFixAll,
}: ProblemListProps): ReactElement {
  const t = useTranslation();
  const fixable = problems.filter((problem) => problem.fix).length;
  return (
    <details
      open
      className="border-line bg-paper shrink-0 rounded-md border text-xs"
    >
      <summary className="hover:bg-desk cursor-pointer rounded-md px-2 py-1 font-semibold select-none">
        {SEVERITIES.map((severity) => {
          const count = problems.filter(
            (problem) => problem.severity === severity,
          ).length;
          return count > 0 ? (
            <span
              key={severity}
              className={`abc-problem-${severity} abc-problem-text mr-3 inline-flex items-center gap-1 align-middle`}
            >
              <SeverityIcon severity={severity} />
              {t(COUNTS[severity], { count })}
            </span>
          ) : null;
        })}
        {fixable > 1 ? (
          <button
            type="button"
            disabled={!fresh}
            onClick={(event) => {
              // The click is not meant to fold the list.
              event.preventDefault();
              onFixAll();
            }}
            className={`${FIX_BUTTON} float-right font-normal`}
          >
            {t("editor.problems.fixAll")}
          </button>
        ) : null}
      </summary>
      <ul className="border-line max-h-32 overflow-y-auto border-t py-1">
        {problems.map((problem) => {
          const key = MESSAGES[problem.kind];
          const { fix } = problem;
          const instrument = INSTRUMENT_NAMES.get(problem.expected);
          return (
            <li
              key={`${problem.kind}:${problem.start}`}
              className="hover:bg-desk flex items-center gap-2 px-2"
            >
              <button
                type="button"
                onClick={() => onPick(problem)}
                className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
              >
                <span
                  className={`abc-problem-${problem.severity} abc-problem-text flex shrink-0`}
                >
                  <SeverityIcon severity={problem.severity} />
                </span>
                <span className="text-ink-soft shrink-0 font-mono">
                  {problem.line}:{problem.column}
                </span>
                <span className="truncate">
                  {key
                    ? t(key, {
                        found: problem.found,
                        expected: instrument ? t(instrument) : problem.expected,
                      })
                    : problem.detail}
                </span>
              </button>
              {fix ? (
                <button
                  type="button"
                  disabled={!fresh}
                  onClick={() => onFix(fix)}
                  className={FIX_BUTTON}
                >
                  {fix.kind === "replace"
                    ? `→ ${fix.text}`
                    : t(FIXES[fix.kind])}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** The sign of a severity, in its colour. */
function SeverityIcon({
  severity,
}: {
  severity: AbcProblemSeverity;
}): ReactElement {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-3.5 fill-current"
    >
      <path fillRule="evenodd" d={ICON_PATHS[severity]} />
    </svg>
  );
}
