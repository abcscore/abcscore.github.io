/**
 * The row below the tabs: where the shown file lies, folder by folder.
 *
 * @module
 */
"use client";

import type { ReactElement } from "react";
import { useTranslation } from "@/lib/i18n/use-translation";

type FilePathProps = {
  /** The folders down to the file and the file itself, outermost first. */
  parts: string[];
  /** A remark about the state of the file, empty for none. */
  notice: string;
};

/** The whole path of the shown file, with a remark about it at the end. */
export function FilePath({ parts, notice }: FilePathProps): ReactElement {
  const t = useTranslation();
  return (
    <div className="border-line bg-paper text-ink-soft flex shrink-0 items-center gap-3 border-b px-3 py-1 text-xs">
      <ol
        aria-label={t("shell.filePath.label")}
        className="flex min-w-0 items-center"
      >
        {parts.map((part, index) => (
          <li
            key={`${index}:${part}`}
            className={`flex items-center whitespace-nowrap ${
              index === parts.length - 1 ? "text-ink min-w-0" : ""
            }`}
          >
            {index > 0 ? (
              <span aria-hidden="true" className="px-1.5 opacity-60">
                ›
              </span>
            ) : null}
            <span className="truncate">{part}</span>
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="text-accent-strong min-w-0 truncate">
        {notice}
      </p>
    </div>
  );
}
