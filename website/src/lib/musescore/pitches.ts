/**
 * How MuseScore names pitches, keys, clefs and drums, and what they are in
 * a score.
 *
 * @module
 */
import type { Drum, ScorePitch } from "../musicxml/score";
import type { Transposition } from "../musicxml/transpose";
import type { XmlNode } from "../musicxml/xml";
import { child, childrenOf, numberOf, textOf } from "../musicxml/xml";

/** A drum and where it is drawn. */
export type PlacedDrum = { place: ScorePitch; drum: Drum };

/** The letters in the order MuseScore counts them, by fifths. */
const FIFTHS = "FCGDAEB";
/** The number of the first letter without an accidental, and of C. */
const NATURAL_F = 13;
const NATURAL_C = 14;

/** The letters from C on, as they stand on the staff. */
const LETTERS = "CDEFGAB";

/** Half steps in an octave, and how many of them make a fifth. */
const OCTAVE = 12;
const FIFTH = 7;

/** From how many fifths above C on a pitch without a name is a flat. */
const MOST_SHARPS = 6;

/** The place of the top line of a staff, counted in letters: the high F. */
const TOP_LINE = 38;

/** The middle line, counted from the top one in lines and spaces. */
const MIDDLE_LINE = 4;

/** The clefs by their names in the file, as ABC names them. */
const CLEFS: Readonly<Record<string, string>> = {
  G: "treble",
  G8va: "treble+8",
  G8vb: "treble-8",
  G8vbp: "treble-8",
  F: "bass",
  F8va: "bass+8",
  F_8va: "bass+8",
  F8vb: "bass-8",
  C3: "alto",
  C4: "tenor",
  PERC: "perc",
  PERC2: "perc",
};

/** The note heads of drums ABC knows, by their names in the file. */
const HEADS: Readonly<Record<string, string>> = {
  cross: "x",
  xcircle: "x",
  diamond: "harmonic",
  "triangle-up": "triangle",
  "triangle-down": "triangle",
};

/**
 * Names a clef.
 *
 * @param name - the clef as the file calls it, e.g. "G8vb"
 * @returns the clef as ABC names it, that of the violin for unknown ones
 */
export function clefOf(name: string): string {
  return CLEFS[name] ?? CLEFS[name.charAt(0)] ?? CLEFS.G;
}

/**
 * Reads how far an instrument sounds from what is written for it.
 *
 * @param instrument - the instrument of the file
 */
export function transpositionOf(
  instrument: XmlNode | undefined,
): Transposition {
  return {
    diatonic: numberOf(instrument, "transposeDiatonic", 0),
    chromatic: numberOf(instrument, "transposeChromatic", 0),
  };
}

/**
 * Reads the pitch of a note, as it sounds.
 *
 * @param note - the note of the file
 */
export function pitchOf(note: XmlNode): ScorePitch {
  const sound = numberOf(note, "pitch", 0);
  const fifths = ((sound % OCTAVE) * FIFTH) % OCTAVE;
  const name = numberOf(
    note,
    "tpc",
    NATURAL_C + (fifths > MOST_SHARPS ? fifths - OCTAVE : fifths),
  );
  const { step, alter } = letterOfFifths(name);
  return {
    step,
    alter,
    octave: Math.floor((sound - alter) / OCTAVE) - 1,
    marked: child(note, "Accidental") !== undefined,
    tied: childrenOf(note, "Spanner").some(
      (spanner) =>
        spanner.attributes.type === "Tie" &&
        child(spanner, "next") !== undefined,
    ),
  };
}

/**
 * Names the root or the bass of a chord symbol.
 *
 * @param fifths - its number in the file
 * @returns e.g. "Bb"
 */
export function rootName(fifths: number): string {
  const { step, alter } = letterOfFifths(fifths);
  return step + (alter < 0 ? "b" : "#").repeat(Math.abs(alter));
}

/**
 * Reads the drums of an instrument.
 *
 * @param instrument - the instrument of the file
 * @returns the drums by their number in General MIDI
 */
export function drumsOf(
  instrument: XmlNode | undefined,
): Map<number, PlacedDrum> {
  return new Map(
    childrenOf(instrument, "Drum").map((drum) => {
      const sound = Number(drum.attributes.pitch);
      return [
        sound,
        drumOn(
          numberOf(drum, "line", 0),
          sound,
          HEADS[textOf(drum, "head")] ?? "",
        ),
      ];
    }),
  );
}

/**
 * Places a drum the instrument does not know: on the middle line.
 *
 * @param sound - its number in General MIDI
 */
export function unknownDrum(sound: number): PlacedDrum {
  return drumOn(MIDDLE_LINE, sound, "");
}

/** A drum on a line or a space, counted from the top line down. */
function drumOn(line: number, sound: number, head: string): PlacedDrum {
  const row = TOP_LINE - line;
  return {
    place: {
      step: LETTERS[row % LETTERS.length],
      alter: 0,
      octave: Math.floor(row / LETTERS.length),
      marked: false,
      tied: false,
    },
    drum: { sound, head },
  };
}

/** The letter and the accidental behind a number that counts fifths. */
function letterOfFifths(name: number): { step: string; alter: number } {
  const place = name - NATURAL_F;
  const alter = Math.floor(place / FIFTHS.length);
  return { step: FIFTHS[place - alter * FIFTHS.length], alter };
}
