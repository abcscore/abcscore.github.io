/**
 * One note, chord or rest of an ABC text: taking it apart, changing it and
 * writing it back.
 *
 * @module
 */

/** A length as a fraction, e.g. of the unit note length. */
export type Fraction = {
  numerator: number;
  denominator: number;
};

/** One pitch of a note or chord. */
export type NotePitch = {
  /** The accidental as ABC writes it: `^`, `_`, `=`, `^^`, `__` or none. */
  accidental: string;
  /** Steps on the staff above middle C: `C` is 0, `c` is 7, `B,` is -1. */
  step: number;
};

/** What sounds in a token. */
export type NoteKind = "note" | "chord" | "rest";

/** A note, chord or rest with everything written around it. */
export type NoteToken = {
  /** Decorations, chord symbols, grace notes and slur starts before it. */
  prefix: string;
  kind: NoteKind;
  /** The pitches from low to high - none for a rest. */
  pitches: NotePitch[];
  /** The letter of a rest, `z` or the invisible `x`. */
  rest: string;
  /** The length in unit note lengths. */
  length: Fraction;
  /** Ties, slur ends and spaces after it. */
  suffix: string;
};

/** The staff steps of an octave. */
const OCTAVE = 7;
/** The letters of the octave from middle C upwards. */
const LETTERS = "CDEFGAB";
/** The letter of a rest that is drawn. */
const REST = "z";
/** Ties a note to the next one. */
const TIE = "-";
/** How much longer a dot makes a note, as a fraction. */
const DOTTED: Fraction = { numerator: 3, denominator: 2 };

/** Whatever may stand before a note without being part of it. */
const PREFIX_PART =
  /\s+|![^!\n]*!|"[^"\n]*"|\{[^}\n]*\}|\(\d(?::\d*){0,2}|\(|\[[A-Za-z]:[^\]\n]*\]|[.~HLMOPSTuv`]/y;
/** A chord, a note or a rest - and the length written behind it. */
const CORE =
  /(\[[^\]\n]*\]|(?:\^\^|\^|__|_|=)?[A-Ga-g][,']*|[zx])(\d*(?:\/+\d*)?)/y;
/** One note inside a chord, with a length of its own if it has one. */
const CHORD_NOTE = /(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)(\d*(?:\/+\d*)?)/g;
/** The pieces of a prefix that may hold letters: only grace notes matter. */
const FRAMED = /"[^"\n]*"|![^!\n]*!|\{[^}\n]*\}/g;
/** How grace notes start. */
const GRACES = "{";
/** The pitch of a grace note. */
const PITCH = /(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/g;
/** A written length: a number, slashes, a number. */
const LENGTH = /^(\d*)(\/*)(\d*)$/;

/**
 * Takes a piece of ABC text apart that holds one note, chord or rest.
 *
 * @param text - the text of one element, with whatever surrounds it
 * @returns its parts - null if the text holds no note, e.g. a bar line
 */
export function parseNote(text: string): NoteToken | null {
  let position = 0;
  let more = true;
  while (more) {
    PREFIX_PART.lastIndex = position;
    const part = PREFIX_PART.exec(text);
    more = part !== null && part[0].length > 0;
    position += part?.[0].length ?? 0;
  }
  CORE.lastIndex = position;
  const core = CORE.exec(text);
  let token: NoteToken | null = null;
  if (core) {
    const [written, sound, length] = core;
    const inner = [...sound.matchAll(CHORD_NOTE)];
    const rest = sound === REST || sound === "x";
    const pitches = rest
      ? []
      : inner.map((note) => ({
          accidental: note[1] ?? "",
          step: stepOf(note[2], note[3]),
        }));
    token = {
      prefix: text.slice(0, position),
      kind: kindOf(rest, sound.startsWith("[")),
      pitches: pitches.sort((low, high) => low.step - high.step),
      rest: rest ? sound : "",
      // A chord may carry the length on its notes instead of behind it.
      length: parseLength(length || (inner[0]?.[4] ?? "")),
      suffix: text.slice(position + written.length),
    };
  }
  return token;
}

/**
 * Writes a token back as ABC text.
 *
 * @param token - the parts of a note, chord or rest
 * @returns the text, with everything that surrounded it
 */
export function formatNote(token: NoteToken): string {
  const names = token.pitches.map(
    (pitch) => `${pitch.accidental}${nameOf(pitch.step)}`,
  );
  let sound: string;
  switch (token.kind) {
    case "rest":
      sound = token.rest || REST;
      break;
    case "chord":
      sound = `[${names.join("")}]`;
      break;
    default:
      sound = names[0] ?? REST;
  }
  return `${token.prefix}${sound}${formatLength(token.length)}${token.suffix}`;
}

/**
 * Moves a note or chord up or down the staff.
 *
 * @param token - what to move
 * @param steps - staff steps, positive is up
 * @returns the moved token, without accidentals - the key decides again
 */
export function shifted(token: NoteToken, steps: number): NoteToken {
  return {
    ...token,
    pitches: token.pitches.map((pitch) => ({
      accidental: "",
      step: pitch.step + steps,
    })),
  };
}

/**
 * The grace notes in front of a note or chord.
 *
 * @param token - the note or chord
 * @returns their pitches in the order they are written
 */
export function gracesOf(token: NoteToken): NotePitch[] {
  const graces: NotePitch[] = [];
  withGraces(token, (pitch) => {
    graces.push(pitch);
    return pitch;
  });
  return graces;
}

/**
 * Changes the grace notes in front of a note or chord.
 *
 * @param token - the note or chord
 * @param change - gives the new pitch for every grace note, in their order
 * @returns the token with the new grace notes
 */
export function withGraces(
  token: NoteToken,
  change: (pitch: NotePitch, index: number) => NotePitch,
): NoteToken {
  let index = 0;
  const prefix = token.prefix.replace(FRAMED, (piece) =>
    piece.startsWith(GRACES)
      ? piece.replace(
          PITCH,
          (
            _text,
            accidental: string | undefined,
            letter: string,
            marks: string,
          ) => {
            const pitch = change(
              { accidental: accidental ?? "", step: stepOf(letter, marks) },
              index++,
            );
            return `${pitch.accidental}${nameOf(pitch.step)}`;
          },
        )
      : piece,
  );
  return { ...token, prefix };
}

/**
 * Gives every pitch of a token an accidental - or takes it away again.
 *
 * @param token - a note or chord
 * @param accidental - the accidental as ABC writes it
 * @returns the token with it, or without if all pitches had it already
 */
export function withAccidental(
  token: NoteToken,
  accidental: string,
): NoteToken {
  const has = token.pitches.every((pitch) => pitch.accidental === accidental);
  return {
    ...token,
    pitches: token.pitches.map((pitch) => ({
      ...pitch,
      accidental: has ? "" : accidental,
    })),
  };
}

/**
 * Turns a token into a single note.
 *
 * @param token - a note, chord or rest
 * @param step - the pitch, in staff steps above middle C
 * @returns a note of the same length
 */
export function asNote(
  token: NoteToken,
  step: number,
  accidental = "",
): NoteToken {
  return {
    ...token,
    kind: "note",
    pitches: [{ accidental, step }],
    rest: "",
  };
}

/**
 * Adds a pitch to a note, which makes it a chord.
 *
 * @param token - a note, chord or rest
 * @param step - the pitch to add
 * @returns the chord - the token itself if it holds that pitch already
 */
export function withPitch(
  token: NoteToken,
  step: number,
  accidental = "",
): NoteToken {
  const known = token.pitches.some((pitch) => pitch.step === step);
  const pitches = [...token.pitches, { accidental, step }].sort(
    (low, high) => low.step - high.step,
  );
  return known
    ? token
    : {
        ...token,
        kind: pitches.length > 1 ? "chord" : "note",
        pitches,
        rest: "",
      };
}

/**
 * Turns a token into a rest of the same length.
 *
 * @param token - a note, chord or rest
 * @returns the rest - a tie that led out of the note is gone
 */
export function asRest(token: NoteToken): NoteToken {
  return {
    ...token,
    kind: "rest",
    pitches: [],
    rest: REST,
    suffix: token.suffix.replace(TIE, ""),
  };
}

/**
 * Ties a note to the next one - or cuts the tie.
 *
 * @param token - a note or chord
 * @returns the token with the tie changed
 */
export function withTieToggled(token: NoteToken): NoteToken {
  const tied = token.suffix.startsWith(TIE);
  return {
    ...token,
    suffix: tied ? token.suffix.slice(TIE.length) : `${TIE}${token.suffix}`,
  };
}

/**
 * Puts a dot behind a note - or takes it away.
 *
 * @param length - the length of the note
 * @returns one and a half times the length, or two thirds for a dotted one
 */
export function dotToggled(length: Fraction): Fraction {
  const dotted = length.numerator % DOTTED.numerator === 0;
  return dotted
    ? fraction(
        length.numerator * DOTTED.denominator,
        length.denominator * DOTTED.numerator,
      )
    : fraction(
        length.numerator * DOTTED.numerator,
        length.denominator * DOTTED.denominator,
      );
}

/**
 * The pitch with a letter that lies closest to another pitch.
 *
 * @param letter - a note name from `A` to `G`, upper or lower case
 * @param near - the pitch to stay close to, in staff steps
 * @returns the pitch in staff steps above middle C
 */
export function nearestStep(letter: string, near: number): number {
  const index = LETTERS.indexOf(letter.toUpperCase());
  return index + Math.round((near - index) / OCTAVE) * OCTAVE;
}

/**
 * A fraction in lowest terms.
 *
 * @param numerator - above the line
 * @param denominator - below the line, not 0
 * @returns the reduced fraction
 */
export function fraction(numerator: number, denominator: number): Fraction {
  const divisor = greatestCommonDivisor(numerator, denominator) || 1;
  return {
    numerator: numerator / divisor,
    denominator: denominator / divisor,
  };
}

/**
 * One fraction divided by another.
 *
 * @param value - what to divide
 * @param by - what to divide by
 * @returns the quotient in lowest terms
 */
export function divided(value: Fraction, by: Fraction): Fraction {
  return fraction(
    value.numerator * by.denominator,
    value.denominator * by.numerator,
  );
}

/**
 * Reads a length the way ABC writes it behind a note.
 *
 * @param text - e.g. `3`, `/`, `3/2`, `//` or nothing
 * @returns the length in unit note lengths
 */
export function parseLength(text: string): Fraction {
  const [, above = "", slashes = "", below = ""] = LENGTH.exec(text) ?? [];
  const denominator = below ? Number(below) : 2 ** slashes.length;
  return fraction(above ? Number(above) : 1, denominator || 1);
}

/**
 * Writes a length the way ABC does behind a note.
 *
 * @param length - the length in unit note lengths
 * @returns e.g. `3`, `/`, `3/2` - nothing for one unit
 */
export function formatLength(length: Fraction): string {
  const above = length.numerator === 1 ? "" : String(length.numerator);
  let below: string;
  switch (length.denominator) {
    case 1:
      below = "";
      break;
    case 2:
      below = above ? "/2" : "/";
      break;
    default:
      below = `/${length.denominator}`;
  }
  return `${above}${below}`;
}

function kindOf(rest: boolean, chord: boolean): NoteKind {
  let kind: NoteKind = "note";
  if (rest) {
    kind = "rest";
  } else if (chord) {
    kind = "chord";
  }
  return kind;
}

/** The staff step of a letter with its octave marks. */
function stepOf(letter: string, marks: string): number {
  const base = LETTERS.indexOf(letter.toUpperCase());
  const upper = letter === letter.toUpperCase() ? 0 : OCTAVE;
  const shift = [...marks].reduce(
    (sum, mark) => sum + (mark === "'" ? OCTAVE : -OCTAVE),
    0,
  );
  return base + upper + shift;
}

/** The letter and octave marks of a staff step. */
function nameOf(step: number): string {
  const octave = Math.floor(step / OCTAVE);
  const letter = LETTERS[step - octave * OCTAVE];
  return octave > 0
    ? `${letter.toLowerCase()}${"'".repeat(octave - 1)}`
    : `${letter}${",".repeat(-octave)}`;
}

function greatestCommonDivisor(a: number, b: number): number {
  let [high, low] = [Math.abs(a), Math.abs(b)];
  while (low > 0) {
    [high, low] = [low, high % low];
  }
  return high;
}
