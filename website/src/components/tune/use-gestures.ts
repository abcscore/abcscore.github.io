/**
 * What clicks and keys on the sheet do.
 *
 * @module
 */
"use client";

import type { MouseEvent } from "react";
import { useState } from "react";
import type { ContextMenuState } from "@/components/context-menu";
import { CONTEXT_LINE } from "@/components/context-menu";
import type { Heading } from "@/components/editor/heading-input";
import type { ChordTyping } from "@/components/tune/use-chord-symbols";
import type { Editing } from "@/components/tune/use-editing";
import type { Lyrics } from "@/components/tune/use-lyrics";
import type { MusicStand } from "@/components/tune/use-music-stand";
import type { Player } from "@/components/tune/use-player";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import type { FieldLetter } from "@/lib/editor/abc-fields";
import { readField } from "@/lib/editor/abc-fields";
import { commandForKey } from "@/lib/editor/key-commands";
import { hasCopiedElement } from "@/lib/editor/note-clipboard";
import type { Command } from "@/lib/editor/score-commands";
import type { ScoreItem } from "@/lib/editor/score-items";
import { itemAt, neighbour } from "@/lib/editor/score-items";
import { useTranslation } from "@/lib/i18n/use-translation";

/** The text field with the ABC text of the tune. */
const ABC_TEXT = "textarea[data-abc-text]";

/** The keys that undo and redo, also while typing in the ABC text. */
const HISTORY_KEYS: readonly string[] = ["ctrl+z", "ctrl+y"];

/** The key that starts typing the words below the notes. */
const LYRICS_KEY = "l";

/** The key that starts typing the chord symbols above them. */
const CHORD_KEY = "k";

/** Where typing is meant for a field or the file list, not for the notes. */
const TYPING_FIELDS =
  'input, textarea, select, [data-explorer] *, [role="dialog"] *';

/** The texts of the sheet that can be typed right there, by their field. */
const HEADINGS: { letter: FieldLetter; selector: string }[] = [
  { letter: "T", selector: ".abcjs-title" },
  { letter: "C", selector: ".abcjs-composer" },
];

/** A menu of the program that is open right now. */
const OPEN_MENU = '[role="menu"]';

/** The parts of the view the clicks and keys reach. */
type Parts = {
  sheetText: SheetText;
  selecting: Selecting;
  player: Player;
  editing: Editing;
  lyrics: Lyrics;
  chords: ChordTyping;
  stand: MusicStand;
  /** Whether the tune has changes that are not saved yet. */
  dirty: boolean;
  onSave: () => void;
};

/** What to do on clicks and keys, and what they opened. */
type Gestures = {
  /** The menu of a right click on the sheet, while it is open. */
  menu: ContextMenuState | null;
  closeMenu: () => void;
  /** The title or composer that is being typed on the sheet, if any. */
  heading: Heading | null;
  closeHeading: () => void;
  pick: (item: ScoreItem, draggedSteps: number, extending: boolean) => void;
  pressKey: (event: KeyboardEvent) => void;
  editHeading: (event: MouseEvent<HTMLDivElement>) => void;
  openMenu: (event: MouseEvent<HTMLDivElement>) => void;
  placeCaret: (position: number) => void;
  placeRingtoneCaret: (position: number) => void;
};

/** Lets the user work on the sheet with mouse, finger and keyboard. */
export function useGestures({
  sheetText: { abc, ringtone, isRingtone },
  selecting: { cursor, anchor, itemsRef, unpickRef, select, selected },
  player: { play, seekTo },
  editing: { execute, undo, redo, copy, paste },
  lyrics: { sing },
  chords: { openChord },
  stand: { onStage, pressStageKey },
  dirty,
  onSave,
}: Parts): Gestures {
  const t = useTranslation();
  /** The menu of a right click on the sheet, while it is open. */
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  /** The title or composer that is being typed on the sheet, if any. */
  const [heading, setHeading] = useState<Heading | null>(null);

  function pick(
    item: ScoreItem,
    draggedSteps: number,
    extending: boolean,
  ): void {
    // abcjs counts down the page, the staff counts up.
    const command: Command = { kind: "pitch", steps: -draggedSteps };
    if (draggedSteps !== 0 && isAmongSeveral(item)) {
      execute(command);
    } else if (extending && cursor !== null) {
      select(item.start, anchor ?? cursor);
      unpickRef.current();
    } else {
      select(item.start);
      seekTo(item);
      if (draggedSteps !== 0) {
        execute(command, item);
      }
    }
  }

  /** Whether an element is one of several that are selected. */
  function isAmongSeveral(item: ScoreItem): boolean {
    const own = selected();
    return own.length > 1 && own.includes(item);
  }

  /**
   * Selects the element before or after the selected one.
   *
   * @param offset - how many elements on, negative for back
   * @param extending - whether what is selected so far stays selected
   */
  function move(offset: number, extending: boolean): void {
    const items = itemsRef.current;
    const item = itemAt(items, cursor);
    const next = item ? neighbour(items, item, offset) : null;
    if (next) {
      select(next.start, extending ? (anchor ?? cursor) : null);
      seekTo(next);
    }
  }

  /** A click on the title or the composer of the sheet: it can be typed. */
  function editHeading(event: MouseEvent<HTMLDivElement>): void {
    const frame = event.currentTarget.getBoundingClientRect();
    const found = HEADINGS.map(({ letter, selector }) => ({
      letter,
      text:
        event.target instanceof Element ? event.target.closest(selector) : null,
    })).find((candidate) => candidate.text !== null);
    const place = found?.text?.getBoundingClientRect();
    if (found && place) {
      setHeading({
        letter: found.letter,
        value: readField(abc, found.letter),
        top: place.top - frame.top,
        height: place.height,
      });
    }
  }

  /** The user clicked into the text of a ringtone: that note is selected. */
  function placeRingtoneCaret(position: number): void {
    const note = ringtone?.notes.find(
      ({ start, end }) => start <= position && position <= end,
    );
    if (note?.places[0]) {
      placeCaret(note.places[0].start);
    } else {
      select(null);
    }
  }

  /** The user clicked into the ABC text: that place is selected. */
  function placeCaret(position: number): void {
    select(position);
    seekTo(itemAt(itemsRef.current, position));
  }

  /** A right click on a note, a rest or a bar line: what to do with it. */
  function openMenu(event: MouseEvent<HTMLDivElement>): void {
    // The box around an element counts: its lines are too thin to hit.
    const item = itemsRef.current.find((candidate) =>
      candidate.elements.some((element) => {
        const box = element.getBoundingClientRect();
        return (
          event.clientX >= box.left &&
          event.clientX <= box.right &&
          event.clientY >= box.top &&
          event.clientY <= box.bottom
        );
      }),
    );
    event.preventDefault();
    if (item) {
      // A click on one of several selected elements is meant for all.
      const target = isAmongSeveral(item) ? undefined : item;
      if (target) {
        select(item.start);
      }
      setMenu({
        x: event.clientX,
        y: event.clientY,
        items: [
          {
            label: t("editor.menu.cut"),
            shortcut: t("editor.menu.cutShortcut"),
            onSelect: () => copy(true, target),
          },
          {
            label: t("editor.menu.copy"),
            shortcut: t("editor.menu.copyShortcut"),
            onSelect: () => copy(false, target),
          },
          {
            label: t("editor.menu.paste"),
            shortcut: t("editor.menu.pasteShortcut"),
            disabled: !hasCopiedElement(),
            onSelect: () => paste(target),
          },
          {
            label: t("editor.menu.remove"),
            shortcut: t("editor.menu.removeShortcut"),
            onSelect: () => execute({ kind: "delete" }, target),
          },
          CONTEXT_LINE,
          {
            label: t("shell.menu.add.lyrics"),
            shortcut: LYRICS_KEY.toUpperCase(),
            disabled: isRingtone,
            onSelect: () => sing(item),
          },
          {
            label: t("shell.menu.add.chord"),
            shortcut: CHORD_KEY.toUpperCase(),
            disabled: isRingtone,
            onSelect: () => openChord(item),
          },
          {
            label: t("editor.menu.playFromHere"),
            onSelect: () => {
              seekTo(item);
              play();
            },
          },
        ],
      });
    }
  }

  function pressKey(event: KeyboardEvent): void {
    const typing =
      event.target instanceof HTMLElement &&
      (event.target.isContentEditable || event.target.matches(TYPING_FIELDS));
    const inAbcText =
      event.target instanceof HTMLElement && event.target.matches(ABC_TEXT);
    const control = event.ctrlKey || event.metaKey;
    const shortcut = `${control ? "ctrl+" : ""}${event.key.toLowerCase()}`;
    let handled = false;
    if (onStage) {
      handled = pressStageKey(event, typing);
    } else if (shortcut === "ctrl+s") {
      handled = true;
      if (dirty) {
        onSave();
      }
    } else if (inAbcText && !event.altKey && HISTORY_KEYS.includes(shortcut)) {
      // The steps of the browser know nothing of fixes and tools, so the
      // text field shares the history of the program.
      handled = true;
      (shortcut === "ctrl+z" && !event.shiftKey ? undo : redo)();
    } else if (!typing && !event.altKey) {
      handled = true;
      switch (shortcut) {
        case "ctrl+z":
          (event.shiftKey ? redo : undo)();
          break;
        case "ctrl+y":
          redo();
          break;
        case "ctrl+c":
          copy(false);
          break;
        case "ctrl+x":
          copy(true);
          break;
        case "ctrl+v":
          paste();
          break;
        case LYRICS_KEY:
          sing();
          break;
        case CHORD_KEY:
          openChord();
          break;
        case "arrowleft":
          move(-1, event.shiftKey);
          break;
        case "arrowright":
          move(1, event.shiftKey);
          break;
        case "escape":
          // With a menu open the key only closes that menu.
          if (document.querySelector(OPEN_MENU) === null) {
            select(null);
          }
          break;
        default: {
          const command = commandForKey(event.key, control, event.shiftKey);
          handled = command !== null && cursor !== null;
          if (command && handled) {
            execute(command);
          }
        }
      }
    }
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return {
    menu,
    closeMenu: () => setMenu(null),
    heading,
    closeHeading: () => setHeading(null),
    pick,
    pressKey,
    editHeading,
    openMenu,
    placeCaret,
    placeRingtoneCaret,
  };
}
