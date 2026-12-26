/**
 * The signs that send the player to another place of the tune: D.C.,
 * D.S., Fine, Segno and Coda, however they are written.
 *
 * @module
 */

/** The signs by the names ABC gives them between exclamation marks. */
export const JUMP_SIGNS = [
  "segno",
  "coda",
  "dacoda",
  "fine",
  "D.C.",
  "D.C.alfine",
  "D.C.alcoda",
  "D.S.",
  "D.S.alfine",
  "D.S.alcoda",
] as const;

/** One of those signs. */
export type JumpSign = (typeof JUMP_SIGNS)[number];

/** The signs that mark a place to go on from: they belong to its note. */
export const PLACE_SIGNS: readonly JumpSign[] = ["segno", "coda"];

/** What the usual ways to write a sign look like. */
const SPELLINGS: Readonly<Record<string, RegExp>> = {
  segno: /^\W*segno\W*$/i,
  coda: /^\W*coda\W*$/i,
  dacoda: /^\W*(?:to|da|al)\s*coda\W*$/i,
  fine: /^\W*fine\W*$/i,
  "D.C.": /^\W*(?:d\.?\s?c|da\s?capo)(?![a-z])/i,
  "D.S.": /^\W*(?:d\.?\s?s|dal\s?segno)(?![a-z])/i,
};

/** Where the repeated part ends, in the words behind D.C. and D.S. */
const TO_CODA = /coda/i;
const TO_FINE = /fine/i;

/**
 * Reads a sign out of a text.
 *
 * @param text - e.g. `D.C. al Fine`, `da capo` or the name of a decoration
 * @returns the sign - null if the text is none
 */
export function jumpSignOf(text: string): JumpSign | null {
  const sign = JUMP_SIGNS.find((name) => SPELLINGS[name]?.test(text)) ?? null;
  let ending = "";
  if (sign === "D.C." || sign === "D.S.") {
    if (TO_CODA.test(text)) {
      ending = "alcoda";
    } else if (TO_FINE.test(text)) {
      ending = "alfine";
    }
  }
  return ending ? (`${sign}${ending}` as JumpSign) : sign;
}

/**
 * How a sign is written in words, as in other notation programs.
 *
 * @param sign - the sign
 * @returns e.g. `D.C. al Fine`
 */
export function jumpText(sign: JumpSign): string {
  const words: Readonly<Record<JumpSign, string>> = {
    segno: "Segno",
    coda: "Coda",
    dacoda: "To Coda",
    fine: "Fine",
    "D.C.": "D.C.",
    "D.C.alfine": "D.C. al Fine",
    "D.C.alcoda": "D.C. al Coda",
    "D.S.": "D.S.",
    "D.S.alfine": "D.S. al Fine",
    "D.S.alcoda": "D.S. al Coda",
  };
  return words[sign];
}
