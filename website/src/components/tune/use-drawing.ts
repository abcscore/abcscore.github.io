/**
 * Draws the sheet and keeps its marks: what sounds and what is selected.
 *
 * @module
 */
"use client";

import type * as abcjs from "abcjs";
import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";
import type { Player } from "@/components/tune/use-player";
import { startPlayback } from "@/components/tune/use-player";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import { toSource } from "@/lib/abc-voices";
import type { ScoreItem } from "@/lib/editor/score-items";
import { itemAt, scoreItems } from "@/lib/editor/score-items";
import type { Selection } from "@/lib/editor/selection";
import {
  clearMarks,
  createHighlighter,
  markSelection,
  rangesOf,
} from "@/lib/editor/sheet-marks";
import type { SoundingRange } from "@/lib/editor/text-marks";
import { readPreferences } from "@/lib/preferences";
import { ScorePlayback } from "@/lib/score-playback";
import type { ShownSheet } from "@/lib/sheet-store";
import { showSheet } from "@/lib/sheet-store";

/** What abcjs tells about a click - its types do not know the event. */
type ClickArguments = [
  ...Parameters<abcjs.ClickListener>,
  event?: globalThis.MouseEvent,
];

/** What the keyboard and the sheet call. */
export type SheetActions = {
  onKey: (event: KeyboardEvent) => void;
  /** An element was clicked, and maybe dragged up or down by some steps. */
  onPick: (item: ScoreItem, draggedSteps: number, extending: boolean) => void;
  /** Some notes start to sound - none at the end. */
  onSound: (elements: readonly Element[]) => void;
  /** The tune was played to its end. */
  onEnd: () => void;
};

/** The colour abcjs gives an element while it is clicked or dragged. */
const SELECTION_COLOR = "#1d6fd6";

/** The colour abcjs draws in - the one of the text around the sheet. */
const DRAWN_COLOR = "currentColor";

/** No part of the text sounds. */
const NOTHING: readonly SoundingRange[] = [];

/**
 * How long the sheet stops following the notes after the user scrolled,
 * in milliseconds - so looking around while it plays is possible.
 */
const FOLLOW_PAUSE = 4000;

/** Space around the sheet music inside its card, in pixels. */
const SHEET_PADDING = 16;

/** How wide abcjs draws a line of the sheet if nobody asks for more. */
const LINE_WIDTH = 740;

/** How abcjs parts the measures of large notes into lines. */
const LINE_WRAP = {
  minSpacing: 1.6,
  maxSpacing: 2.8,
  // As many as fit.
  preferredMeasuresPerLine: 0,
};

/**
 * Draws the sheet.
 *
 * @param paperRef - where to draw
 * @param stageRef - what scrolls the sheet on the music stand
 * @param sheetText - what to draw
 * @param selecting - what is selected on the sheet
 * @param player - the playback, which starts anew with every drawing
 * @param soundShift - semitones the tune sounds above what the text says
 * @param drawnZoom - how large the notes are, 1 for the usual size
 * @param actions - what to call, always the functions of the latest render
 * @returns the parts of the ABC text that sound right now
 */
export function useDrawing(
  paperRef: RefObject<HTMLDivElement | null>,
  stageRef: RefObject<HTMLDivElement | null>,
  { drawn, isRingtone }: SheetText,
  { cursor, selection, itemsRef, leadRef, unpickRef }: Selecting,
  player: Player,
  soundShift: number,
  drawnZoom: number,
  actions: SheetActions,
): readonly SoundingRange[] {
  const { playbackRef, resumeRef, latestRef } = player;
  const { setSheet, setStatus, setProgress, setError, setPassTempo } = player;
  /** The parts of the ABC text that sound right now. */
  const [sounding, setSounding] = useState<readonly SoundingRange[]>(NOTHING);
  /** When the user last scrolled by hand, on the clock of the page. */
  const scrolledAt = useRef(-Infinity);
  const selectionRef = useRef<Selection | null>(null);
  /** The drawn elements that carry the selection mark. */
  const markedRef = useRef<Element[]>([]);
  const actionsRef = useRef<SheetActions | null>(null);

  useEffect(() => {
    function scrolled(): void {
      scrolledAt.current = performance.now();
    }
    window.addEventListener("wheel", scrolled, { passive: true });
    window.addEventListener("touchmove", scrolled, { passive: true });
    return () => {
      window.removeEventListener("wheel", scrolled);
      window.removeEventListener("touchmove", scrolled);
    };
  }, []);

  // Runs before the drawing effect below, which starts from these values.
  useEffect(() => {
    actionsRef.current = actions;
    selectionRef.current = selection;
    const picked = itemAt(itemsRef.current, cursor);
    leadRef.current = picked ? picked.voice : leadRef.current;
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      actionsRef.current?.onKey(event);
    }
    // Ahead of abcjs, which moves a focused note with the arrow keys itself.
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () =>
      window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  useEffect(() => {
    const paper = paperRef.current;
    const resume = resumeRef.current;
    resumeRef.current = null;
    let playback: ScorePlayback | null = null;
    let items: ScoreItem[] = [];
    let shown: ShownSheet | null = null;
    let moved = false;
    if (paper) {
      const clicked = (
        ...[element, , , , drag, event]: ClickArguments
      ): void => {
        const start = toSource(drawn, element.startChar ?? -1);
        const item = items.find((candidate) => candidate.start === start);
        // A dragged note stays where it was dropped.
        moved ||= Boolean(drag?.step);
        if (item) {
          actionsRef.current?.onPick(
            item,
            drag?.step ?? 0,
            event?.shiftKey ?? false,
          );
        }
      };
      const options: abcjs.AbcVisualParams = {
        responsive: "resize",
        add_classes: true,
        paddingtop: SHEET_PADDING,
        paddingbottom: SHEET_PADDING,
        paddingleft: SHEET_PADDING,
        paddingright: SHEET_PADDING,
        selectTypes: ["note", "bar"],
        selectionColor: SELECTION_COLOR,
        ...(drawnZoom === 1
          ? {}
          : { staffwidth: Math.round(LINE_WIDTH / drawnZoom) }),
        // Large notes need more lines than the tune has.
        ...(drawnZoom > 1 ? { wrap: LINE_WRAP } : {}),
      };
      shown = showSheet(paper, drawn.abc, options, clicked);
      const { tune } = shown;
      unpickRef.current = () =>
        paper
          .querySelectorAll(`[fill="${SELECTION_COLOR}"]`)
          .forEach((element) => element.setAttribute("fill", DRAWN_COLOR));
      if (tune && tune.lines.length > 0) {
        items = scoreItems(tune, (position) => toSource(drawn, position));
        playback = new ScorePlayback(
          tune,
          {
            onNotes: createHighlighter(
              () =>
                readPreferences().followPlayback &&
                performance.now() - scrolledAt.current > FOLLOW_PAUSE,
              (elements) => {
                actionsRef.current?.onSound(elements);
                const ranges = rangesOf(items, elements, leadRef.current);
                setSounding(ranges);
                return ranges.find(({ leads }) => leads);
              },
              items,
              stageRef,
            ),
            onProgress: setProgress,
            onFinished: () => {
              setStatus("stopped");
              setPassTempo(null);
              actionsRef.current?.onEnd();
            },
            onTempo: setPassTempo,
          },
          soundShift,
          isRingtone ? "tone" : "instruments",
        );
        const drawnTempo = Math.round(playback.naturalTempo);
        setSheet({
          kind: "ready",
          naturalTempo: drawnTempo,
          totalBeats: playback.totalBeats,
          measures: playback.measures,
        });
        playback.setPractice(latestRef.current.practice);
        if (resume) {
          playback.seek(resume.progress);
        }
        if (resume?.playing) {
          const { mutedVoices, volumes, ...latest } = latestRef.current;
          startPlayback(
            playback,
            { tempo: latest.tempo ?? drawnTempo, mutedVoices, volumes },
            setStatus,
            setError,
          );
        }
      } else {
        setSheet({ kind: "empty" });
        setStatus("stopped");
      }
    }
    playbackRef.current = playback;
    itemsRef.current = items;
    markedRef.current = markSelection(items, selectionRef.current, []);
    return () => {
      playback?.dispose();
      playbackRef.current = null;
      if (shown) {
        unpickRef.current();
        clearMarks(shown.host);
        shown.release(!moved);
      }
    };
    // The first four change; refs and setters stay the same all the time.
  }, [
    drawn,
    soundShift,
    isRingtone,
    drawnZoom,
    itemsRef,
    latestRef,
    leadRef,
    paperRef,
    playbackRef,
    resumeRef,
    stageRef,
    unpickRef,
    setError,
    setPassTempo,
    setProgress,
    setSheet,
    setStatus,
  ]);

  useEffect(() => {
    markedRef.current = markSelection(
      itemsRef.current,
      selection,
      markedRef.current,
    );
  }, [selection, itemsRef]);

  return sounding;
}
