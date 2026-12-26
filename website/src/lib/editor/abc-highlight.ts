/**
 * Splits ABC text into parts of a kind - header fields, comments, bar
 * lines, notes and so on - so an editor can colour them.
 *
 * @module
 */

/** What a part of ABC text is. */
export type AbcTokenKind =
  | "plain"
  | "index"
  | "field"
  | "value"
  | "lyric"
  | "comment"
  | "directive"
  | "string"
  | "decoration"
  | "bar"
  | "note"
  | "rest"
  | "modifier"
  | "length"
  | "mark";

/** A part of a line with what it is. */
export type AbcToken = { kind: AbcTokenKind; text: string };

/** A part of a line with the class that colours it, "" for none. */
export type AbcPart = { look: string; text: string };

/** The parts that look like the text around them. */
const UNCOLOURED: readonly AbcTokenKind[] = [
  "plain",
  "note",
  "rest",
  "modifier",
  "length",
  "mark",
];

/** What separates two lines of the text. */
const LINE_BREAK = "\n";

/** A line of the header or a field between the music: a letter and a colon. */
const FIELD_LINE = /^([A-Za-z+]:)(.*)$/;

/** How the line begins that starts a tune: its number. */
const INDEX_FIELD = "X:";

/** The fields whose value is the text to sing. */
const LYRIC_FIELDS = ["w:", "W:"];

/** A comment at the end of a line. */
const TRAILING_COMMENT = /^(.*?)(%.*)$/;

/**
 * The parts of a line of music, each with its kind - tried in this order
 * at every position.
 */
const MUSIC_PARTS: readonly [AbcTokenKind, RegExp][] = [
  ["comment", /%.*/y],
  ["string", /"[^"]*"?/y],
  ["decoration", /![^!\s]*!|\+[^+\s]+\+/y],
  ["field", /\[[A-Za-z]:[^\]]*\]/y],
  ["bar", /(?::+\|+|\|+)[:\]\d]*|\[\||::|\[\d+/y],
  ["mark", /\(\d+(?::\d*)*|[()[\]-]/y],
  ["modifier", /\^{1,2}|_{1,2}|=|[',]+/y],
  ["note", /[A-Ga-g]/y],
  ["rest", /[zZxX]/y],
  ["length", /\d+(?:\/\d*)?|\/+\d*|[<>]+/y],
];

/**
 * Splits ABC text into coloured parts.
 *
 * @param abc - the whole text of a file
 * @returns for every line its parts - joined they give the line again
 */
export function highlightAbc(abc: string): AbcToken[][] {
  return abc.split(LINE_BREAK).map(highlightLine);
}

/**
 * Puts the parts of a line together that look the same: a large tune has
 * thousands of notes, and the browser has to lay out every part.
 *
 * @param tokens - the parts of a line
 * @returns fewer parts with the class of each - joined they give the line
 */
export function lookOfLine(tokens: readonly AbcToken[]): AbcPart[] {
  const parts: AbcPart[] = [];
  for (const { kind, text } of tokens) {
    const look = UNCOLOURED.includes(kind) ? "" : `abc-${kind}`;
    const last = parts.at(-1);
    if (last?.look === look) {
      last.text += text;
    } else {
      parts.push({ look, text });
    }
  }
  return parts;
}

function highlightLine(line: string): AbcToken[] {
  const field = FIELD_LINE.exec(line);
  let tokens: AbcToken[];
  if (line.startsWith("%%")) {
    tokens = [{ kind: "directive", text: line }];
  } else if (line.startsWith("%")) {
    tokens = [{ kind: "comment", text: line }];
  } else if (line.startsWith(INDEX_FIELD)) {
    tokens = [{ kind: "index", text: line }];
  } else if (field) {
    tokens = fieldTokens(field[1], field[2]);
  } else {
    tokens = musicTokens(line);
  }
  return tokens.filter((token) => token.text !== "");
}

/** A field line: its letter, its value and a comment behind it. */
function fieldTokens(name: string, rest: string): AbcToken[] {
  const [, value, comment] = TRAILING_COMMENT.exec(rest) ?? ["", rest, ""];
  return [
    { kind: "field", text: name },
    { kind: LYRIC_FIELDS.includes(name) ? "lyric" : "value", text: value },
    { kind: "comment", text: comment },
  ];
}

/** A line of music, part by part - what fits nothing stays plain. */
function musicTokens(line: string): AbcToken[] {
  const tokens: AbcToken[] = [];
  let position = 0;
  while (position < line.length) {
    const found = partAt(line, position);
    const last = tokens.at(-1);
    if (found.kind === "plain" && last?.kind === "plain") {
      last.text += found.text;
    } else {
      tokens.push(found);
    }
    position += found.text.length;
  }
  return tokens;
}

/** The part that starts at a position - one plain character if none fits. */
function partAt(line: string, position: number): AbcToken {
  let found: AbcToken = { kind: "plain", text: line[position] };
  for (const [kind, pattern] of MUSIC_PARTS) {
    pattern.lastIndex = position;
    const match = found.kind === "plain" ? pattern.exec(line) : null;
    if (match && match[0] !== "") {
      found = { kind, text: match[0] };
    }
  }
  return found;
}
