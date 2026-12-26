/**
 * The bar above the sheet: note values, accidentals and the other signs
 * that change the selected element, one click each.
 *
 * @module
 */
import type { ReactElement, ReactNode } from "react";
import { NoteGlyph } from "@/components/editor/note-glyphs";
import { RedoIcon, UndoIcon } from "@/components/icons";
import type { Command } from "@/lib/editor/score-commands";
import type { MessageKey } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";

type NoteToolbarProps = {
  /** Whether an element is selected - most tools need one. */
  selected: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onCommand: (command: Command) => void;
  onUndo: () => void;
  onRedo: () => void;
  /** Whether the palette lies open over the sheet. */
  paletteOpen: boolean;
  onTogglePalette: (() => void) | null;
  /** The user wants the bar out of the way. */
  onHide: () => void;
};

/** A tool: what it shows, what it says and what it does. */
type Tool = {
  icon: ReactNode;
  /** Key of what the tool says about itself. */
  titleKey: MessageKey;
  command: Command;
};

const LENGTH_TOOLS: Tool[] = [
  {
    icon: <NoteGlyph kind="sixteenth" />,
    titleKey: "editor.toolbar.sixteenth",
    command: { kind: "length", value: { numerator: 1, denominator: 16 } },
  },
  {
    icon: <NoteGlyph kind="eighth" />,
    titleKey: "editor.toolbar.eighth",
    command: { kind: "length", value: { numerator: 1, denominator: 8 } },
  },
  {
    icon: <NoteGlyph kind="quarter" />,
    titleKey: "editor.toolbar.quarter",
    command: { kind: "length", value: { numerator: 1, denominator: 4 } },
  },
  {
    icon: <NoteGlyph kind="half" />,
    titleKey: "editor.toolbar.half",
    command: { kind: "length", value: { numerator: 1, denominator: 2 } },
  },
  {
    icon: <NoteGlyph kind="whole" />,
    titleKey: "editor.toolbar.whole",
    command: { kind: "length", value: { numerator: 1, denominator: 1 } },
  },
];

const VALUE_TOOLS: Tool[] = [
  {
    icon: <NoteGlyph kind="dotted" />,
    titleKey: "editor.toolbar.dot",
    command: { kind: "dot" },
  },
  {
    icon: <NoteGlyph kind="rest" />,
    titleKey: "editor.toolbar.rest",
    command: { kind: "rest" },
  },
];

const ACCIDENTAL_TOOLS: Tool[] = [
  {
    icon: "♭",
    titleKey: "editor.accidental.flat",
    command: { kind: "accidental", accidental: "_" },
  },
  {
    icon: "♮",
    titleKey: "editor.accidental.natural",
    command: { kind: "accidental", accidental: "=" },
  },
  {
    icon: "♯",
    titleKey: "editor.accidental.sharp",
    command: { kind: "accidental", accidental: "^" },
  },
];

const JOIN_TOOLS: Tool[] = [
  {
    icon: <NoteGlyph kind="tie" />,
    titleKey: "editor.toolbar.tie",
    command: { kind: "tie" },
  },
  {
    icon: <NoteGlyph kind="beam" />,
    titleKey: "editor.toolbar.beam",
    command: { kind: "beam" },
  },
];

const DELETE_TOOLS: Tool[] = [
  { icon: "✕", titleKey: "editor.toolbar.delete", command: { kind: "delete" } },
];

const TOOL_GROUPS: { nameKey: MessageKey; tools: Tool[] }[] = [
  { nameKey: "editor.toolbar.group.length", tools: LENGTH_TOOLS },
  { nameKey: "editor.toolbar.group.value", tools: VALUE_TOOLS },
  { nameKey: "editor.accidental.group", tools: ACCIDENTAL_TOOLS },
  { nameKey: "editor.toolbar.group.join", tools: JOIN_TOOLS },
  { nameKey: "editor.toolbar.group.delete", tools: DELETE_TOOLS },
];

/** The signs of the editor in one row, grouped by what they change. */
export function NoteToolbar({
  selected,
  canUndo,
  canRedo,
  onCommand,
  onUndo,
  onRedo,
  paletteOpen,
  onTogglePalette,
  onHide,
}: NoteToolbarProps): ReactElement {
  const t = useTranslation();
  return (
    <div
      role="toolbar"
      aria-label={t("editor.toolbar.label")}
      className="border-line bg-paper divide-line flex flex-wrap items-center divide-x rounded-xl border px-1 shadow-sm"
    >
      <div className="flex px-0.5">
        <ToolButton title={t("editor.toolbar.hide")} onClick={onHide}>
          «
        </ToolButton>
        {onTogglePalette ? (
          <button
            type="button"
            aria-pressed={paletteOpen}
            title={t("editor.toolbar.paletteHint")}
            onClick={onTogglePalette}
            className={`hover:bg-desk hover:text-accent my-1 flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors ${
              paletteOpen ? "bg-desk text-accent" : ""
            }`}
          >
            {t("editor.toolbar.palette")}
            <span aria-hidden="true" className="text-xs">
              {paletteOpen ? "▴" : "▾"}
            </span>
          </button>
        ) : null}
      </div>
      {TOOL_GROUPS.map((group) => (
        <div
          key={group.nameKey}
          role="group"
          aria-label={t(group.nameKey)}
          className="flex px-0.5"
        >
          {group.tools.map((tool) => (
            <ToolButton
              key={tool.titleKey}
              title={t(tool.titleKey)}
              disabled={!selected}
              onClick={() => onCommand(tool.command)}
            >
              {tool.icon}
            </ToolButton>
          ))}
        </div>
      ))}
      <div
        role="group"
        aria-label={t("editor.toolbar.group.history")}
        className="flex px-0.5"
      >
        <ToolButton
          title={t("editor.toolbar.undo")}
          disabled={!canUndo}
          onClick={onUndo}
        >
          <UndoIcon />
        </ToolButton>
        <ToolButton
          title={t("editor.toolbar.redo")}
          disabled={!canRedo}
          onClick={onRedo}
        >
          <RedoIcon />
        </ToolButton>
      </div>
    </div>
  );
}

function ToolButton({
  title,
  disabled,
  onClick,
  children,
}: {
  title: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className="hover:bg-desk hover:text-accent my-1 flex h-10 w-8 items-center justify-center rounded-md text-xl transition-colors disabled:pointer-events-none disabled:opacity-40"
    >
      {children}
    </button>
  );
}
