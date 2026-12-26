/**
 * What the program asks the user, one window at a time.
 *
 * @module
 */
"use client";

import { useRef, useState } from "react";
import type { Question } from "@/components/ask-dialog";
import { useTranslation } from "@/lib/i18n/use-translation";

/** A question that waits for its answer. */
export type Asked = Question & {
  /** Tells one question from the next. */
  id: number;
  resolve: (answer: string | null) => void;
};

/** The question on the screen and the ways to ask and answer. */
export type Questions = {
  /** What the program is asking the user right now, if anything. */
  asked: Asked | null;
  ask: (question: Question) => Promise<string | null>;
  tell: (title: string, text: string) => Promise<void>;
  answer: (reply: string | null) => void;
};

/** Lets the program ask something and wait for the answer. */
export function useQuestions(): Questions {
  const t = useTranslation();
  /** What the program is asking the user right now, if anything. */
  const [asked, setAsked] = useState<Asked | null>(null);
  const count = useRef(0);

  /**
   * Asks the user something in a window of the program.
   *
   * @returns the typed text (empty without a field) for yes, null for no
   */
  function ask(question: Question): Promise<string | null> {
    return new Promise((resolve) => {
      count.current++;
      setAsked({ ...question, id: count.current, resolve });
    });
  }

  /** Tells the user something that only needs to be read. */
  async function tell(title: string, text: string): Promise<void> {
    await ask({ title, text, confirmLabel: t("common.ok"), canCancel: false });
  }

  function answer(reply: string | null): void {
    asked?.resolve(reply);
    setAsked(null);
  }

  return { asked, ask, tell, answer };
}
