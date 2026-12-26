/**
 * Splits a ringtone into parts of a kind - name, defaults, lengths, notes
 * and so on - so an editor can colour them.
 *
 * @module
 */
import { ringtonesIn, SECTION_JOINT } from "./format";

/** What separates two lines of the text. */
const LINE_BREAK = "\n";

/** What a part of a ringtone is. */
export type RtttlTokenKind =
  | "plain"
  | "name"
  | "key"
  | "value"
  | "joint"
  | "length"
  | "note"
  | "rest"
  | "octave";

/** A part of the text with what it is. */
export type RtttlToken = { kind: RtttlTokenKind; text: string };

/** The parts of the defaults, tried in this order at every position. */
const DEFAULT_PARTS: readonly [RtttlTokenKind, RegExp][] = [
  ["key", /[a-z]+\s*=?/iy],
  ["value", /\d+/y],
  ["joint", /,/y],
];

/** The parts of the notes, tried in this order at every position. */
const NOTE_PARTS: readonly [RtttlTokenKind, RegExp][] = [
  // A number in front of a letter is a length, one behind it an octave.
  ["length", /\d+(?=\s*[a-z])/iy],
  ["octave", /\d+/y],
  ["rest", /p/iy],
  ["note", /[a-h]#?/iy],
  ["length", /\./y],
  ["joint", /,/y],
];

/**
 * Splits the ringtones of a file into coloured parts.
 *
 * @param text - the whole text of the file
 * @returns the parts - joined they give the text again
 */
export function highlightRtttl(text: string): RtttlToken[] {
  return ringtonesIn(text).flatMap(({ start, end }) =>
    tokensOfRingtone(text.slice(start, end)),
  );
}

/**
 * Like {@link highlightRtttl}, line by line.
 *
 * @param text - the whole text of the file
 * @returns the parts of every line, without the line breaks
 */
export function highlightRtttlLines(text: string): RtttlToken[][] {
  const lines: RtttlToken[][] = [[]];
  for (const { kind, text: whole } of highlightRtttl(text)) {
    whole.split(LINE_BREAK).forEach((part, index) => {
      if (index > 0) {
        lines.push([]);
      }
      if (part !== "") {
        lines[lines.length - 1].push({ kind, text: part });
      }
    });
  }
  return lines;
}

/** Splits one ringtone. */
function tokensOfRingtone(text: string): RtttlToken[] {
  const [name, settings, ...notes] = text.split(SECTION_JOINT);
  const joint: RtttlToken = { kind: "joint", text: SECTION_JOINT };
  return [
    { kind: "name" as const, text: name },
    ...(settings === undefined
      ? []
      : [joint, ...tokensOf(settings, DEFAULT_PARTS)]),
    ...notes.flatMap((part) => [joint, ...tokensOf(part, NOTE_PARTS)]),
  ].filter((token) => token.text !== "");
}

/** Splits a section; what fits no part stays plain. */
function tokensOf(
  section: string,
  parts: readonly [RtttlTokenKind, RegExp][],
): RtttlToken[] {
  const tokens: RtttlToken[] = [];
  let position = 0;
  while (position < section.length) {
    let token: RtttlToken = { kind: "plain", text: section[position] };
    for (const [kind, pattern] of parts) {
      pattern.lastIndex = position;
      const match = token.kind === "plain" ? pattern.exec(section) : null;
      if (match) {
        token = { kind, text: match[0] };
      }
    }
    tokens.push(token);
    position += token.text.length;
  }
  return tokens;
}
