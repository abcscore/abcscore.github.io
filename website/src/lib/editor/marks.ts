/**
 * The signs around notes: how loud and how they are played, and what spans
 * several of them - hairpins, slurs and triplets.
 *
 * @module
 */
import type { Fraction, NoteToken } from "./abc-note";
import { formatLength, formatNote, parseNote } from "./abc-note";
import type { JumpSign } from "../jump-signs";
import { jumpSignOf } from "../jump-signs";
import type { TextRange } from "./score-commands";
import type { ScoreItem } from "./score-items";

/** How loud it goes on from a note, from very soft to very loud. */
export const DYNAMICS = ["pp", "p", "mp", "mf", "f", "ff"] as const;

/** How a single note is played. */
export type Articulation =
  "staccato" | "accent" | "tenuto" | "fermata" | "trill";

/** A sign that belongs to one note. */
export type Mark = (typeof DYNAMICS)[number] | Articulation;

/** A sign from one note to another. */
export type Span = "louder" | "softer" | "slur" | "tuplet";

/** A changed tune with what is selected in it. */
export type SpanEdit = { abc: string; cursor: number; anchor: number };

/** Every way ABC writes the sign, the one to write first. */
const ARTICULATIONS: Readonly<Record<Articulation, readonly string[]>> = {
  staccato: [".", "!staccato!"],
  accent: ["!>!", "!accent!", "!emphasis!", "L"],
  tenuto: ["!tenuto!"],
  fermata: ["!fermata!", "H"],
  trill: ["!trill!", "T"],
};

/** How the hairpins start and end. */
const HAIRPINS = {
  louder: {
    start: ["!<(!", "!crescendo(!"],
    end: ["!<)!", "!crescendo)!"],
  },
  softer: {
    start: ["!>(!", "!diminuendo(!"],
    end: ["!>)!", "!diminuendo)!"],
  },
} as const;

/** The pieces a prefix is made of. */
const PIECES =
  /![^!\n]*!|"[^"\n]*"|\{[^}\n]*\}|\[[^\]\n]*\]|\(\d(?::\d*){0,2}|\s+|./g;

/** A decoration or a text, and what frames it. */
const FRAMED = /^[!"]/;
const FRAME = /^!|!$|^"[\^_<>@]?|"$/g;

/** What may stand in front of a note without counting to its text. */
const OPENINGS = /(?:\((?:\d(?::\d*){0,2})?)+$/;

/** How a tuplet starts. */
const TUPLET = /^\(\d/;

/** The ends of slurs, right behind the note and its tie. */
const SLUR_END = /^(-?)\)/;

/** The length of what is no note. */
const NO_LENGTH: Fraction = { numerator: 0, denominator: 1 };

/** How many notes a triplet has. */
export const TRIPLET = 3;

/** The most notes a tuplet can have. */
const LARGEST_TUPLET = 9;

/** A long and a short note in the time of two short ones. */
const SWUNG = "(3:2:2";

/** Whether a sign tells how loud it is: those replace one another. */
export function isDynamic(mark: Mark): boolean {
  return (DYNAMICS as readonly string[]).includes(mark);
}

/**
 * Whether a sign stands at a note.
 *
 * @param token - the note, chord or rest
 * @param mark - the sign, however ABC writes it
 */
export function hasMark(token: NoteToken, mark: Mark): boolean {
  return piecesOf(token.prefix).some((piece) =>
    spellings(mark).includes(piece),
  );
}

/**
 * Puts a sign at a note - or takes it away.
 *
 * @param token - the note, chord or rest
 * @param mark - the sign
 * @returns the token with it, or without if it had the sign already
 */
export function withMarkToggled(token: NoteToken, mark: Mark): NoteToken {
  const replaced = isDynamic(mark)
    ? DYNAMICS.flatMap(spellings)
    : spellings(mark);
  const kept = piecesOf(token.prefix)
    .filter((piece) => !replaced.includes(piece))
    .join("");
  return {
    ...token,
    prefix: hasMark(token, mark) ? kept : `${kept}${spellings(mark)[0]}`,
  };
}

/**
 * Puts a sign like "Fine" at a note or a bar line - or takes it away.
 *
 * @param text - the text of the element
 * @param sign - the sign
 * @returns the text with the sign in front of the note or the bar line
 */
export function withJumpToggled(text: string, sign: JumpSign): string {
  const token = parseNote(text);
  const lead = /^\s*/.exec(text)?.[0] ?? "";
  const pieces = piecesOf(token?.prefix ?? text.slice(lead.length));
  const kept = pieces.filter((piece) => jumpOf(piece) !== sign).join("");
  const has = pieces.some((piece) => jumpOf(piece) === sign);
  const added = has ? "" : `!${sign}!`;
  return token
    ? formatNote({ ...token, prefix: `${kept}${added}` })
    : `${lead}${added}${kept}`;
}

/** The sign a piece of a prefix stands for: a decoration or a text. */
function jumpOf(piece: string): JumpSign | null {
  return FRAMED.test(piece) ? jumpSignOf(piece.replace(FRAME, "")) : null;
}

/**
 * Puts a sign from one note to another - or takes it away.
 *
 * @param abc - the ABC text of one tune
 * @param items - the selected elements in reading order
 * @param span - the sign
 * @returns the changed tune with the same elements selected - null if the
 *   sign does not fit them, e.g. a triplet across a bar line
 */
export function withSpanToggled(
  abc: string,
  items: readonly ScoreItem[],
  span: Span,
): SpanEdit | null {
  const notes = items.filter(({ kind }) => kind === "note");
  const count = notes.length;
  const fitting =
    span === "tuplet"
      ? count === items.length && isTuplet(abc, notes)
      : count > 1;
  let edit: SpanEdit | null = null;
  if (fitting) {
    const places = [notes[0], notes[count - 1]].map((note) =>
      widened(abc, note),
    );
    const [first, last] = places.map(({ start, end }) =>
      parseNote(abc.slice(start, end)),
    );
    if (first && last) {
      const [from, to] = changed(first, last, span, count).map(formatNote);
      const [head, tail] = places;
      const between = abc.slice(head.end, tail.start);
      const text = `${abc.slice(0, head.start)}${from}${between}`;
      edit = {
        abc: `${text}${to}${abc.slice(tail.end)}`,
        // Right in front of the ends, where the notes themselves are.
        anchor: head.start + from.length - 1,
        cursor: text.length + to.length - 1,
      };
    }
  }
  return edit;
}

/** Three notes and more can be a tuplet, or a long and a short one. */
function isTuplet(abc: string, notes: readonly TextRange[]): boolean {
  const lengths = notes.map(({ start, end }) =>
    formatLength(parseNote(abc.slice(start, end))?.length ?? NO_LENGTH),
  );
  return (
    notes.length <= LARGEST_TUPLET &&
    (notes.length >= TRIPLET || new Set(lengths).size === 2)
  );
}

/** The first and the last note with the sign from one to the other. */
function changed(
  first: NoteToken,
  last: NoteToken,
  span: Span,
  count: number,
): [NoteToken, NoteToken] {
  let result: [NoteToken, NoteToken];
  switch (span) {
    case "tuplet":
      result = [withTuplet(first, count), last];
      break;
    case "slur":
      result = withSlur(first, last);
      break;
    default:
      result = withHairpin(first, last, span);
  }
  return result;
}

function withTuplet(token: NoteToken, count: number): NoteToken {
  const pieces = piecesOf(token.prefix);
  const kept = pieces.filter((piece) => !TUPLET.test(piece)).join("");
  const lead = /^\s*/.exec(kept)?.[0] ?? "";
  const sign = count < TRIPLET ? SWUNG : `(${count}`;
  return {
    ...token,
    prefix: pieces.some((piece) => TUPLET.test(piece))
      ? kept
      : `${lead}${sign}${kept.slice(lead.length)}`,
  };
}

function withSlur(first: NoteToken, last: NoteToken): [NoteToken, NoteToken] {
  const pieces = piecesOf(first.prefix);
  const start = pieces.lastIndexOf("(");
  const has = start >= 0 && SLUR_END.test(last.suffix);
  return [
    {
      ...first,
      prefix: has
        ? pieces.filter((_piece, index) => index !== start).join("")
        : `${first.prefix}(`,
    },
    {
      ...last,
      suffix: has
        ? last.suffix.replace(SLUR_END, "$1")
        : last.suffix.replace(/^-?/, "$&)"),
    },
  ];
}

function withHairpin(
  first: NoteToken,
  last: NoteToken,
  span: "louder" | "softer",
): [NoteToken, NoteToken] {
  const sides = Object.values(HAIRPINS);
  const { start, end } = HAIRPINS[span];
  const has =
    piecesOf(first.prefix).some((piece) => within(start, piece)) &&
    piecesOf(last.prefix).some((piece) => within(end, piece));
  const [from, to] = [
    withoutPieces(
      first,
      sides.flatMap((side) => [...side.start]),
    ),
    withoutPieces(
      last,
      sides.flatMap((side) => [...side.end]),
    ),
  ];
  return has
    ? [from, to]
    : [
        { ...from, prefix: from.prefix + start[0] },
        { ...to, prefix: to.prefix + end[0] },
      ];
}

function withoutPieces(token: NoteToken, gone: readonly string[]): NoteToken {
  return {
    ...token,
    prefix: piecesOf(token.prefix)
      .filter((piece) => !gone.includes(piece))
      .join(""),
  };
}

/** The place of a note with the brackets that stand right in front. */
function widened(abc: string, { start, end }: TextRange): TextRange {
  const openings = OPENINGS.exec(abc.slice(0, start))?.[0] ?? "";
  return { start: start - openings.length, end };
}

function within(spelled: readonly string[], piece: string): boolean {
  return spelled.includes(piece);
}

function spellings(mark: Mark): readonly string[] {
  return mark in ARTICULATIONS
    ? ARTICULATIONS[mark as Articulation]
    : [`!${mark}!`];
}

/**
 * The pieces of what stands in front of a note.
 *
 * @param prefix - decorations, texts, grace notes and the like
 * @returns the pieces, blanks among them
 */
export function piecesOf(prefix: string): string[] {
  return prefix.match(PIECES) ?? [];
}
