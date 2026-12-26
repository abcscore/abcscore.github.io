/**
 * Files that are dragged from the computer into the program.
 *
 * @module
 */
"use client";

import type { DragEvent } from "react";
import { useState } from "react";
import type { MessageKey } from "@/lib/i18n/messages";
import type { DroppedFile } from "@/lib/single-file";
import { takeDroppedFiles } from "@/lib/single-file";

/** What is told when none of the dropped files is a tune. */
const NO_TUNE_DROPPED: MessageKey = "shell.error.noTuneDropped";

/** Whether files are over the page, and what to do as they move. */
type FileDrop = {
  fileOver: boolean;
  dragOver: (event: DragEvent) => void;
  dragLeave: (event: DragEvent) => void;
  drop: (event: DragEvent) => void;
};

/**
 * Takes files that are dropped on the page.
 *
 * @param openSingle - opens a dropped file
 * @param setMessage - told the key of what went wrong
 */
export function useFileDrop(
  openSingle: (file: DroppedFile) => Promise<void>,
  setMessage: (message: MessageKey) => void,
): FileDrop {
  /** Whether files from the computer are being dragged over the page. */
  const [fileOver, setFileOver] = useState(false);

  /** Files from the computer are dragged over the page. */
  function dragOver(event: DragEvent): void {
    if (event.dataTransfer.types.includes("Files")) {
      // Without this the browser would open the file itself.
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      setFileOver(true);
    }
  }

  /** The dragged files left the page without being dropped. */
  function dragLeave(event: DragEvent): void {
    if (event.relatedTarget === null) {
      setFileOver(false);
    }
  }

  /** Files were dropped: each tune opens on its own, as in other editors. */
  function drop(event: DragEvent): void {
    if (event.dataTransfer.types.includes("Files")) {
      event.preventDefault();
      setFileOver(false);
      // Taken right away - the browser empties the drop after the event.
      void takeDroppedFiles(event.dataTransfer.items).then(
        async ({ files, skipped }) => {
          for (const file of files) {
            await openSingle(file);
          }
          if (skipped > 0) {
            setMessage(NO_TUNE_DROPPED);
          }
        },
      );
    }
  }

  return { fileOver, dragOver, dragLeave, drop };
}
