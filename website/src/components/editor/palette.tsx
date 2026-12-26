/**
 * The palette beside the sheet: everything to put into a tune, sorted
 * into groups that fold open.
 *
 * @module
 */
import type { ReactElement, ReactNode } from "react";
import type { GlyphKind } from "@/components/editor/note-glyphs";
import { NoteGlyph } from "@/components/editor/note-glyphs";
import type { FieldLetter } from "@/lib/editor/abc-fields";
import { readField } from "@/lib/editor/abc-fields";
import { chordsOfKey } from "@/lib/editor/harmony";
import type { Articulation, Span } from "@/lib/editor/marks";
import { DYNAMICS } from "@/lib/editor/marks";
import type { Command } from "@/lib/editor/score-commands";
import { JUMP_SIGNS, jumpText } from "@/lib/jump-signs";
import type { MessageKey, Translate } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";

type PaletteProps = {
  /** The ABC text of the tune. */
  abc: string;
  /** Whether an element is selected - the tools for notes need one. */
  selected: boolean;
  onCommand: (command: Command) => void;
  /** The user set a header field. */
  onField: (letter: FieldLetter, value: string) => void;
  onAddVoice: () => void;
  onSuggestChords: () => void;
};

/** What a button shows: a sign every language shares, a text or a drawing. */
type Face = { sign: string } | { key: MessageKey } | { glyph: GlyphKind };

/** A tool for the selected element. */
type Tool = {
  face: Face;
  /** Key of what the tool says about itself. */
  titleKey: MessageKey;
  /** What fills the gap of that text, if it has one: a sign or a text. */
  name?: string;
  nameKey?: MessageKey;
  command: Command;
};

/** What a button shows that has a text and no drawing. */
type TextFace = Exclude<Face, { glyph: GlyphKind }>;

/** One value to choose for a header field. */
type Choice = {
  face: TextFace;
  /** What the field holds for the choice. */
  value: string;
};

/** Values to choose for a header field, and room for any other. */
type Choices = {
  nameKey: MessageKey;
  letter: FieldLetter;
  values: Choice[];
  placeholderKey: MessageKey;
};

/** The staff steps of an octave. */
const OCTAVE = 7;

/** The note names of ABC with the keys of what each language calls them. */
const LETTER_NAMES: [string, MessageKey][] = [
  ["C", "editor.palette.note.c"],
  ["D", "editor.palette.note.d"],
  ["E", "editor.palette.note.e"],
  ["F", "editor.palette.note.f"],
  ["G", "editor.palette.note.g"],
  ["A", "editor.palette.note.a"],
  ["B", "editor.palette.note.b"],
];

const LETTER_TOOLS: Tool[] = LETTER_NAMES.map(([letter, nameKey]) => ({
  face: { key: nameKey },
  titleKey: "editor.palette.writeNote",
  nameKey,
  command: { kind: "letter", letter, chord: false, near: null },
}));

const PITCH_TOOLS: Tool[] = [
  {
    face: { sign: "↑" },
    titleKey: "editor.palette.pitchUp",
    command: { kind: "pitch", steps: 1 },
  },
  {
    face: { sign: "↓" },
    titleKey: "editor.palette.pitchDown",
    command: { kind: "pitch", steps: -1 },
  },
  {
    face: { sign: "8va ↑" },
    titleKey: "editor.palette.octaveUp",
    command: { kind: "pitch", steps: OCTAVE },
  },
  {
    face: { sign: "8va ↓" },
    titleKey: "editor.palette.octaveDown",
    command: { kind: "pitch", steps: -OCTAVE },
  },
];

const ACCIDENTAL_TOOLS: Tool[] = [
  {
    face: { sign: "♯" },
    titleKey: "editor.accidental.sharp",
    command: { kind: "accidental", accidental: "^" },
  },
  {
    face: { sign: "♭" },
    titleKey: "editor.accidental.flat",
    command: { kind: "accidental", accidental: "_" },
  },
  {
    face: { sign: "♮" },
    titleKey: "editor.accidental.natural",
    command: { kind: "accidental", accidental: "=" },
  },
];

const BAR_TOOLS: Tool[] = [
  {
    face: { key: "editor.palette.bar" },
    titleKey: "editor.palette.barHint",
    command: { kind: "bar" },
  },
  {
    face: { key: "editor.palette.measure" },
    titleKey: "editor.palette.measureHint",
    command: { kind: "measure" },
  },
];

/** The volumes, then the hairpins from one to the other. */
const DYNAMIC_TOOLS: Tool[] = [
  ...DYNAMICS.map((mark): Tool => ({
    face: { sign: mark },
    titleKey: "editor.palette.dynamicHint",
    name: mark,
    command: { kind: "mark", mark },
  })),
  spanTool("louder"),
  spanTool("softer"),
];

const MARK_TOOLS: Tool[] = [
  markTool("staccato"),
  markTool("accent"),
  markTool("tenuto"),
  markTool("fermata"),
  markTool("trill"),
  spanTool("slur"),
  spanTool("tuplet"),
];

const JUMP_TOOLS: Tool[] = JUMP_SIGNS.map((sign) => ({
  face: { sign: jumpText(sign) },
  titleKey: "editor.palette.jumpHint",
  name: jumpText(sign),
  command: { kind: "jump", sign },
}));

const TOOL_GROUPS: { nameKey: MessageKey; tools: Tool[] }[] = [
  { nameKey: "editor.palette.group.pitch", tools: PITCH_TOOLS },
  { nameKey: "editor.accidental.group", tools: ACCIDENTAL_TOOLS },
  { nameKey: "editor.palette.group.dynamics", tools: DYNAMIC_TOOLS },
  { nameKey: "editor.palette.group.marks", tools: MARK_TOOLS },
  { nameKey: "editor.palette.group.jumps", tools: JUMP_TOOLS },
  { nameKey: "editor.palette.group.bars", tools: BAR_TOOLS },
];

const FIELD_GROUPS: Choices[] = [
  {
    nameKey: "editor.palette.group.keys",
    letter: "K",
    values: [
      { face: { key: "editor.palette.key.c" }, value: "C" },
      { face: { key: "editor.palette.key.g" }, value: "G" },
      { face: { key: "editor.palette.key.d" }, value: "D" },
      { face: { key: "editor.palette.key.a" }, value: "A" },
      { face: { key: "editor.palette.key.e" }, value: "E" },
      { face: { key: "editor.palette.key.f" }, value: "F" },
      { face: { key: "editor.palette.key.bFlat" }, value: "Bb" },
      { face: { key: "editor.palette.key.eFlat" }, value: "Eb" },
      { face: { key: "editor.palette.key.aFlat" }, value: "Ab" },
      { face: { key: "editor.palette.key.aMinor" }, value: "Am" },
      { face: { key: "editor.palette.key.eMinor" }, value: "Em" },
      { face: { key: "editor.palette.key.dMinor" }, value: "Dm" },
    ],
    placeholderKey: "editor.palette.keyExample",
  },
  {
    nameKey: "editor.palette.group.meters",
    letter: "M",
    values: [
      { face: { sign: "2/4" }, value: "2/4" },
      { face: { sign: "3/4" }, value: "3/4" },
      { face: { sign: "4/4" }, value: "4/4" },
      { face: { sign: "6/8" }, value: "6/8" },
      { face: { sign: "2/2" }, value: "2/2" },
      { face: { sign: "3/8" }, value: "3/8" },
    ],
    placeholderKey: "editor.palette.meterExample",
  },
  {
    nameKey: "editor.palette.group.tempo",
    letter: "Q",
    values: [
      { face: { sign: "60" }, value: "1/4=60" },
      { face: { sign: "80" }, value: "1/4=80" },
      { face: { sign: "100" }, value: "1/4=100" },
      { face: { sign: "120" }, value: "1/4=120" },
      { face: { sign: "140" }, value: "1/4=140" },
    ],
    placeholderKey: "editor.palette.tempoExample",
  },
];

const FIELD_STYLE =
  "border-line focus:border-accent bg-paper w-full rounded-md border px-2 py-1.5 text-sm outline-none";

/**
 * The groups of the palette, each folding open on a click.
 *
 * @remarks
 * Tools for notes act on the selected element. Key, meter and tempo are
 * set for the whole tune.
 */
export function Palette({
  abc,
  selected,
  onCommand,
  onField,
  onAddVoice,
  onSuggestChords,
}: PaletteProps): ReactElement {
  const t = useTranslation();
  const chordTools = chordsOfKey(abc).map(chordTool);
  return (
    <aside
      aria-label={t("editor.palette.label")}
      className="border-line bg-paper flex flex-col rounded-xl border py-1 text-sm shadow-sm"
    >
      <Group name={t("editor.palette.group.notes")} open>
        <Buttons
          tools={LETTER_TOOLS}
          disabled={!selected}
          onCommand={onCommand}
        />
      </Group>
      {FIELD_GROUPS.map((group) => (
        <Group key={group.nameKey} name={t(group.nameKey)}>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-1">
              {group.values.map(({ face, value }) => (
                <PaletteButton
                  key={value}
                  title={t("editor.palette.choice", {
                    group: t(group.nameKey),
                    value: faceText(face, t),
                  })}
                  active={readField(abc, group.letter).trim() === value}
                  onClick={() => onField(group.letter, value)}
                >
                  {faceText(face, t)}
                </PaletteButton>
              ))}
            </div>
            <TextField
              label={t("editor.palette.ownValue")}
              value={readField(abc, group.letter)}
              placeholder={t(group.placeholderKey)}
              onChange={(value) => onField(group.letter, value)}
            />
          </div>
        </Group>
      ))}
      <Group name={t("editor.palette.group.chords")}>
        <div className="flex flex-col gap-2">
          <Buttons
            tools={chordTools}
            disabled={!selected}
            onCommand={onCommand}
          />
          <PaletteButton
            title={t("shell.menu.add.suggestChords")}
            onClick={onSuggestChords}
          >
            {t("shell.menu.add.suggestChords")}
          </PaletteButton>
        </div>
      </Group>
      {TOOL_GROUPS.map((group) => (
        <Group key={group.nameKey} name={t(group.nameKey)}>
          <Buttons
            tools={group.tools}
            disabled={!selected}
            onCommand={onCommand}
          />
        </Group>
      ))}
      <Group name={t("editor.palette.group.voices")}>
        <PaletteButton
          title={t("editor.palette.addVoiceHint")}
          onClick={onAddVoice}
        >
          {t("editor.palette.addVoice")}
        </PaletteButton>
      </Group>
      <p className="text-ink-soft border-line mt-1 border-t px-3 pt-2 pb-1 text-xs">
        {selected
          ? t("editor.palette.hintSelected")
          : t("editor.palette.hintNothingSelected")}
      </p>
    </aside>
  );
}

function Group({
  name,
  open = false,
  children,
}: {
  name: string;
  open?: boolean;
  children: ReactNode;
}): ReactElement {
  return (
    <details open={open} className="group/palette">
      <summary className="hover:bg-desk flex cursor-pointer list-none items-center gap-2 px-3 py-1.5 select-none">
        <svg
          viewBox="0 0 8 8"
          aria-hidden="true"
          className="size-2 fill-current transition-transform group-open/palette:rotate-90"
        >
          <path d="M1 0l6 4-6 4Z" />
        </svg>
        {name}
      </summary>
      <div className="px-3 pt-1 pb-3">{children}</div>
    </details>
  );
}

function Buttons({
  tools,
  disabled,
  onCommand,
}: {
  tools: Tool[];
  disabled: boolean;
  onCommand: (command: Command) => void;
}): ReactElement {
  const t = useTranslation();
  return (
    <div className="flex flex-wrap gap-1">
      {tools.map((tool) => (
        <PaletteButton
          key={JSON.stringify(tool.face)}
          title={t(
            tool.titleKey,
            tool.nameKey || tool.name
              ? { name: tool.nameKey ? t(tool.nameKey) : (tool.name ?? "") }
              : undefined,
          )}
          disabled={disabled}
          onClick={() => onCommand(tool.command)}
        >
          {"glyph" in tool.face ? (
            <NoteGlyph kind={tool.face.glyph} />
          ) : (
            faceText(tool.face, t)
          )}
        </PaletteButton>
      ))}
    </div>
  );
}

function PaletteButton({
  title,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`hover:border-accent hover:text-accent min-w-9 rounded-md border px-2 py-1.5 font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${
        active ? "border-accent text-accent" : "border-line"
      }`}
    >
      {children}
    </button>
  );
}

function TextField({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}): ReactElement {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-ink-soft">{label}</span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className={FIELD_STYLE}
      />
    </label>
  );
}

/**
 * What a button shows, in the language spoken.
 *
 * @param face - the sign or the key of the text
 * @param t - gives the texts of the language
 * @returns the sign as it is, or the text of the key
 */
function faceText(face: TextFace, t: Translate): string {
  return "sign" in face ? face.sign : t(face.key);
}

/** The button of a chord symbol. */
function chordTool(symbol: string): Tool {
  return {
    face: { sign: symbol },
    titleKey: "editor.palette.jumpHint",
    name: symbol,
    command: { kind: "chordSymbol", symbol },
  };
}

/** The button of a sign that belongs to one note. */
function markTool(mark: Articulation): Tool {
  return {
    face: { glyph: mark },
    titleKey: `editor.palette.mark.${mark}`,
    command: { kind: "mark", mark },
  };
}

/** The button of a sign from the first to the last selected note. */
function spanTool(span: Span): Tool {
  return {
    face: { glyph: span },
    titleKey: `editor.palette.span.${span}`,
    command: { kind: "span", span },
  };
}
