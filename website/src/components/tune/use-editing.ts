/**
 * Changes the shown tune: every change is a step that can be undone.
 *
 * @module
 */
"use client";

import { useRef } from "react";
import type { Player } from "@/components/tune/use-player";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import type { History, Step } from "@/lib/edit-history";
import type { FieldLetter } from "@/lib/editor/abc-fields";
import { withNewVoice, writeField } from "@/lib/editor/abc-fields";
import { movedBySemitones, pitchFor } from "@/lib/editor/accidentals";
import { withSuggestedChords } from "@/lib/editor/chord-symbols";
import type { Span } from "@/lib/editor/marks";
import { TRIPLET, withSpanToggled } from "@/lib/editor/marks";
import { copyElements, pasteElement } from "@/lib/editor/note-clipboard";
import type { Command } from "@/lib/editor/score-commands";
import { runCommand } from "@/lib/editor/score-commands";
import type { ScoreItem } from "@/lib/editor/score-items";
import { closingBar, itemAt, measureCount } from "@/lib/editor/score-items";
import { withSecondVoice } from "@/lib/editor/second-voice";
import { isForAll, runOnAll } from "@/lib/editor/selection";
import { pitchBefore, restAfter } from "@/lib/editor/writing-place";
import { PLACE_SIGNS } from "@/lib/jump-signs";
import { editRtttl } from "@/lib/rtttl/edit";

/** How many steps back the editor remembers. */
const HISTORY_LIMIT = 200;

/** How long a pause ends a run of typing that is undone as one step. */
const TYPING_RUN = 1000;

/** What the caller keeps of the tune, and how it is told about changes. */
type Kept = {
  ringtoneTitle: string | null;
  soundShift: number;
  history: History;
  onChange: (text: string) => void;
  onHistory: (history: History) => void;
};

/** The ways to change the tune. */
export type Editing = {
  /** The user typed in the text of the file. */
  commitTyped: (next: string) => void;
  /** The ABC text changes - for a ringtone its own text follows. */
  commit: (
    next: string,
    nextCursor: number | null,
    nextAnchor?: number | null,
  ) => void;
  /** The text of the file changes. */
  commitText: (
    next: string,
    nextCursor: number | null,
    nextAnchor?: number | null,
  ) => void;
  undo: () => void;
  redo: () => void;
  /** Carries out a command on an element - the selected ones if none given. */
  execute: (command: Command, on?: ScoreItem) => void;
  writePitch: (midi: number, chord: boolean) => void;
  transposeSelection: (semitones: number) => boolean;
  addVoice: () => void;
  addSecondVoice: () => void;
  /** Writes chords above the melody of the selected note. */
  suggestChords: () => void;
  changeField: (letter: FieldLetter, value: string) => void;
  copy: (cut: boolean, on?: ScoreItem) => void;
  paste: (on?: ScoreItem) => void;
};

/**
 * Lets the user change the tune.
 *
 * @param sheetText - the text of the tune
 * @param selecting - what is selected on the sheet
 * @param player - the playback, which stops for a change
 * @param kept - what the caller keeps of the tune
 */
export function useEditing(
  { text, abc, ringtone, setTyped }: SheetText,
  { cursor, selection, itemsRef, select, selected }: Selecting,
  { active, setStatus, keepPlace }: Player,
  { ringtoneTitle, soundShift, history, onChange, onHistory }: Kept,
): Editing {
  /** When the user last typed in the text, on the clock of the page. */
  const typedAtRef = useRef(-Infinity);

  /**
   * The user typed: a run of typing without a pause is one step of the
   * history, as in any editor.
   */
  function commitTyped(next: string): void {
    const now = performance.now();
    const running = now - typedAtRef.current < TYPING_RUN;
    setTyped(next);
    if (running && history.past.length > 0) {
      onHistory({ past: history.past, future: [] });
      show({ abc: next, cursor: null });
    } else {
      commitText(next, null);
    }
    typedAtRef.current = now;
  }

  /** The ABC text changes - for a ringtone its own text follows. */
  function commit(
    next: string,
    nextCursor: number | null,
    nextAnchor: number | null = null,
  ): void {
    if (ringtone && ringtoneTitle !== null) {
      const [edit, other] = [nextCursor, nextAnchor].map((place) =>
        editRtttl(text, ringtone, next, place, ringtoneTitle),
      );
      if (edit) {
        commitText(
          edit.text,
          edit.cursor,
          nextAnchor === null ? null : (other?.cursor ?? null),
        );
      }
    } else {
      commitText(next, nextCursor, nextAnchor);
    }
  }

  /** The text of the file changes: the old state goes to the history. */
  function commitText(
    next: string,
    nextCursor: number | null,
    nextAnchor: number | null = null,
  ): void {
    typedAtRef.current = -Infinity;
    if (next !== text) {
      onHistory({
        past: [...history.past, { abc: text, cursor }].slice(-HISTORY_LIMIT),
        future: [],
      });
      show({ abc: next, cursor: nextCursor }, nextAnchor);
    }
  }

  /** Puts a state of the tune on the sheet - the sound stops for it. */
  function show(step: Step, nextAnchor: number | null = null): void {
    keepPlace(false);
    if (active) {
      setStatus("paused");
    }
    select(step.cursor, nextAnchor);
    onChange(step.abc);
  }

  function undo(): void {
    typedAtRef.current = -Infinity;
    const step = history.past.at(-1);
    if (step) {
      onHistory({
        past: history.past.slice(0, -1),
        future: [{ abc: text, cursor }, ...history.future],
      });
      show(step);
    }
  }

  function redo(): void {
    typedAtRef.current = -Infinity;
    const [step, ...future] = history.future;
    if (step) {
      onHistory({ past: [...history.past, { abc: text, cursor }], future });
      show(step);
    }
  }

  /** Carries out a command on an element - the selected ones if none given. */
  function execute(command: Command, on?: ScoreItem): void {
    const items = itemsRef.current;
    const several = on ? [] : selected();
    const item = on ?? itemAt(items, cursor);
    if (command.kind === "span") {
      const edit =
        withSpanToggled(abc, several, command.span) ??
        withSpanToggled(abc, following(several, command.span), command.span);
      if (edit) {
        commit(edit.abc, edit.cursor, edit.anchor);
      }
    } else if (several.length > 1 && isForAll(command)) {
      const edit = runOnAll(abc, several, command);
      if (edit) {
        commit(edit.abc, edit.cursor, edit.anchor);
      }
    } else if (item) {
      let target = item;
      let prepared = command;
      const atBar =
        command.kind === "jump" && !PLACE_SIGNS.includes(command.sign);
      if (command.kind === "measure" || atBar) {
        target = closingBar(items, item);
      } else if (command.kind === "letter") {
        prepared = { ...command, near: pitchBefore(abc, items, item) };
        target = writingPlace(item, command.chord);
      } else if (command.kind === "note") {
        target = writingPlace(item, command.chord);
      }
      const edit = runCommand(abc, target, prepared);
      if (edit) {
        commit(edit.abc, edit.cursor);
      }
    }
  }

  /** As many elements from the first selected on as a sign needs. */
  function following([first]: ScoreItem[], span: Span): ScoreItem[] {
    const voice = itemsRef.current.filter(
      (item) => item.voice === first?.voice,
    );
    const rest = voice.slice(voice.indexOf(first));
    const wanted = span === "tuplet" ? TRIPLET : 2;
    const last = rest.filter(({ kind }) => kind === "note")[wanted - 1];
    return last ? rest.slice(0, rest.indexOf(last) + 1) : [];
  }

  /** Writing goes on over the rests that follow, as long as there are. */
  function writingPlace(item: ScoreItem, chord: boolean): ScoreItem {
    return chord ? item : (restAfter(abc, itemsRef.current, item) ?? item);
  }

  /** A key was pressed on a piano: its note is written after the selected. */
  function writePitch(midi: number, chord: boolean): void {
    const items = itemsRef.current;
    const item = itemAt(items, cursor);
    if (item) {
      const place = writingPlace(item, chord);
      const pitch = pitchFor(abc, items, place, midi - soundShift);
      execute({ kind: "note", pitch, chord });
    }
  }

  function transposeSelection(semitones: number): boolean {
    const own = selected();
    if (own.length > 1 && selection) {
      const moved = movedBySemitones(abc, itemsRef.current, own, semitones);
      commit(
        moved.abc,
        moved.placeOf(selection.cursor),
        selection.anchor === null ? null : moved.placeOf(selection.anchor),
      );
    }
    return own.length > 1;
  }

  function addVoice(): void {
    commit(withNewVoice(abc, measureCount(itemsRef.current)), null);
  }

  function addSecondVoice(): void {
    const next = withSecondVoice(abc, itemsRef.current, cursor);
    if (next !== null) {
      commit(next, null);
    }
  }

  function suggestChords(): void {
    commit(withSuggestedChords(abc, itemsRef.current, cursor), null);
  }

  function changeField(letter: FieldLetter, value: string): void {
    const next = writeField(abc, letter, value);
    // The header grows or shrinks in front of the selected element.
    const shift = next.length - abc.length;
    commit(next, cursor === null ? null : cursor + shift);
  }

  /** Remembers the selected elements - and takes them out, if cut. */
  function copy(cut: boolean, on?: ScoreItem): void {
    const items = on ? [on] : selected();
    if (items.length > 0) {
      copyElements(abc, items);
      if (cut) {
        execute({ kind: "delete" }, on);
      }
    }
  }

  /** Writes what was copied behind the selected elements. */
  function paste(on?: ScoreItem): void {
    const item = on ?? selected().at(-1);
    const edit = item ? pasteElement(abc, item) : null;
    if (edit) {
      commit(edit.abc, edit.cursor);
    }
  }

  return {
    commitTyped,
    commit,
    commitText,
    undo,
    redo,
    execute,
    writePitch,
    transposeSelection,
    addVoice,
    addSecondVoice,
    suggestChords,
    changeField,
    copy,
    paste,
  };
}
