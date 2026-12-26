/**
 * The choice of a tune: one field to search in and to pick from.
 *
 * @module
 */
"use client";

import type { KeyboardEvent, ReactElement } from "react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { Tune } from "@/lib/tune-library";
import { searchTunes } from "@/lib/tune-library";

type TunePickerProps = {
  /** The tunes on offer, in the order to list them. */
  tunes: readonly Tune[];
  /** The id of the tune that is chosen. */
  selectedId: string;
  /** The title of the chosen tune, shown while the list is closed. */
  title: string;
  disabled: boolean;
  /** The user picks a tune. */
  onSelect: (id: string) => void;
};

/**
 * A field that shows the chosen tune. With the focus in it, it lists the
 * tunes below; typing narrows the list, a click or Enter picks one.
 */
export function TunePicker({
  tunes,
  selectedId,
  title,
  disabled,
  onSelect,
}: TunePickerProps): ReactElement {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  /** The place in the list the arrow keys have moved to. */
  const [marked, setMarked] = useState(0);
  const matches = useMemo(() => searchTunes(tunes, query), [tunes, query]);
  const active = Math.min(marked, matches.length - 1);
  const listRef = useRef<HTMLUListElement | null>(null);

  useEffect(() => {
    // Keeps the marked tune in view - only when the mark moves, and only by
    // scrolling the list itself, so the user can scroll freely otherwise.
    const list = listRef.current;
    const item = list?.children[active + (matches.length === 0 ? 1 : 0)];
    if (open && list && item instanceof HTMLElement) {
      const below = item.offsetTop + item.offsetHeight - list.clientHeight;
      if (item.offsetTop < list.scrollTop) {
        list.scrollTop = item.offsetTop;
      } else if (below > list.scrollTop) {
        list.scrollTop = below;
      }
    }
  }, [open, active, matches.length]);

  function close(): void {
    setOpen(false);
    setQuery("");
  }

  function pick(id: string, field: HTMLInputElement | null): void {
    onSelect(id);
    close();
    field?.blur();
  }

  function onKey(event: KeyboardEvent<HTMLInputElement>): void {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setMarked(Math.min(active + 1, matches.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setMarked(Math.max(active - 1, 0));
        break;
      case "Enter":
        if (matches[active]) {
          pick(matches[active].id, event.currentTarget);
        }
        break;
      case "Escape":
        close();
        event.currentTarget.blur();
        break;
      default:
    }
  }

  return (
    <div className="relative min-w-0 flex-1">
      <input
        type="text"
        role="combobox"
        aria-label="Stück"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches[active] ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        disabled={disabled}
        value={open ? query : title}
        placeholder={open ? `${title} - Stück oder Komponist suchen` : ""}
        onFocus={() => {
          setOpen(true);
          setMarked(
            Math.max(
              0,
              tunes.findIndex((tune) => tune.id === selectedId),
            ),
          );
        }}
        onBlur={close}
        onChange={(event) => {
          setQuery(event.target.value);
          setMarked(0);
        }}
        onKeyDown={onKey}
        className="border-line bg-paper focus:border-accent w-full rounded-md border px-3 py-1.5 outline-none disabled:opacity-60"
      />
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="border-line bg-paper absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-md border py-1 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="text-ink-soft px-3 py-1.5">Nichts gefunden</li>
          ) : null}
          {matches.map((tune, index) => (
            <li
              key={tune.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={tune.id === selectedId}
              // Keeps the focus in the field until the click has picked.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) =>
                pick(
                  tune.id,
                  event.currentTarget.closest("div")?.querySelector("input") ??
                    null,
                )
              }
              onMouseEnter={() => setMarked(index)}
              className={
                index === active
                  ? "bg-accent cursor-pointer px-3 py-1.5 text-white"
                  : "cursor-pointer px-3 py-1.5 aria-selected:font-semibold"
              }
            >
              {tune.title}
              {tune.composer ? (
                <span className="ml-2 text-xs opacity-70">{tune.composer}</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
