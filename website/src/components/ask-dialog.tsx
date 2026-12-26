/**
 * The questions of the program in a window of its own: asking for a name,
 * for a yes or no, or just telling something.
 *
 * @module
 */
"use client";

import { useEffect, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

/** Something the program wants to know from the user. */
export type Question = {
  title: string;
  /** What is to be said below the title, if anything. */
  text?: string;
  /** A field to type the answer into - without one it is yes or no. */
  input?: { label: string; value: string };
  /** What the button says that agrees. */
  confirmLabel: string;
  /** Whether saying no is possible - not when something is only told. */
  canCancel: boolean;
};

type AskDialogProps = {
  question: Question;
  /**
   * The user answered: the typed text (empty without a field) for yes,
   * null for no.
   */
  onAnswer: (answer: string | null) => void;
};

/**
 * A window over the program with one question.
 *
 * @remarks
 * Enter agrees, Escape and a click beside the window say no. Give it a
 * new `key` for a new question.
 */
export function AskDialog({
  question,
  onAnswer,
}: AskDialogProps): ReactElement {
  const t = useTranslation();
  const [typed, setTyped] = useState(question.input?.value ?? "");
  const { canCancel } = question;

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onAnswer(canCancel ? null : "");
      }
    }
    // Ahead of the editor, which keeps its keys to itself.
    window.addEventListener("keydown", closeOnEscape, { capture: true });
    return () =>
      window.removeEventListener("keydown", closeOnEscape, { capture: true });
  }, [canCancel, onAnswer]);

  function agree(event: FormEvent): void {
    event.preventDefault();
    onAnswer(typed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[15dvh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          onAnswer(canCancel ? null : "");
        }
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={question.title}
        onSubmit={agree}
        className="border-line bg-paper text-ink flex w-full max-w-md flex-col gap-3 rounded-xl border p-5 shadow-lg"
      >
        <h2 className="text-base font-semibold">{question.title}</h2>
        {question.text ? (
          <p className="text-ink-soft text-sm whitespace-pre-line">
            {question.text}
          </p>
        ) : null}
        {question.input ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-ink-soft">{question.input.label}</span>
            <input
              type="text"
              autoFocus
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              onFocus={(event) => event.currentTarget.select()}
              className="border-line focus:border-accent bg-paper rounded-md border px-2 py-1.5 outline-none"
            />
          </label>
        ) : null}
        <div className="mt-1 flex justify-end gap-2 text-sm">
          {canCancel ? (
            <button
              type="button"
              onClick={() => onAnswer(null)}
              className="border-line hover:bg-desk rounded-md border px-3 py-1.5"
            >
              {t("common.cancel")}
            </button>
          ) : null}
          <button
            type="submit"
            autoFocus={!question.input}
            className="bg-accent hover:bg-accent-strong rounded-md px-3 py-1.5 font-medium text-white"
          >
            {question.confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
