/**
 * The notes, rests and bar lines of a drawn tune as the editor sees them:
 * where each stands in the ABC text and which one follows which.
 *
 * @module
 */
import type { TuneObject } from "abcjs";
import type { TextRange } from "./score-commands";

/** One element of the sheet that can be selected. */
export type ScoreItem = TextRange & {
  kind: "note" | "bar";
  /** The voice it belongs to - elements of one voice follow each other. */
  voice: string;
  /** The key it stands in: how far each letter is raised, if it is. */
  key: KeySignature;
  /** What draws it on the sheet. */
  elements: Element[];
};

/** The letters a key raises (1) or lowers (-1). */
export type KeySignature = Readonly<Record<string, number>>;

/** A key the way abcjs keeps it. */
type ParsedKey = { accidentals?: { acc: string; note: string }[] };

/** An element the way abcjs keeps it after drawing. */
type DrawnElement = {
  el_type?: string;
  startChar?: number;
  endChar?: number;
  abselem?: { elemset?: Element[] };
} & ParsedKey;

/** How far the accidentals of a key raise a note. */
const ALTERS: Readonly<Record<string, number>> = { sharp: 1, flat: -1 };

/**
 * Lists everything selectable of a drawn tune.
 *
 * @param tune - the tune as abcjs drew it
 * @param toSource - leads from a place in the drawn text to the place in
 *   the ABC text that is edited, or to null where there is none
 * @returns the elements, voice by voice, each voice in reading order
 */
export function scoreItems(
  tune: TuneObject,
  toSource: (position: number) => number | null,
): ScoreItem[] {
  const voices = new Map<string, ScoreItem[]>();
  for (const line of tune.lines) {
    (line.staff ?? []).forEach((staff, staffIndex) => {
      (staff.voices ?? []).forEach((elements, voiceIndex) => {
        const voice = `${staffIndex}.${voiceIndex}`;
        const items = voices.get(voice) ?? [];
        voices.set(voice, items);
        let key = signatureOf(staff.key as ParsedKey | undefined);
        for (const element of elements as DrawnElement[]) {
          key = element.el_type === "key" ? signatureOf(element) : key;
          const item = itemOf(element, voice, key, toSource);
          if (item) {
            items.push(item);
          }
        }
      });
    });
  }
  return [...voices.values()].flat();
}

/**
 * The element at a place of the ABC text.
 *
 * @param items - the elements of the tune
 * @param cursor - a character position, or null for none
 * @returns the element holding that place - failing that the last one
 *   before it, and null without a place
 */
export function itemAt(
  items: readonly ScoreItem[],
  cursor: number | null,
): ScoreItem | null {
  let found: ScoreItem | null = null;
  if (cursor !== null) {
    found =
      items.find((item) => item.start <= cursor && cursor < item.end) ??
      items.findLast((item) => item.start <= cursor) ??
      items[0] ??
      null;
  }
  return found;
}

/**
 * An element before or after another in the same voice.
 *
 * @param items - the elements of the tune
 * @param item - where to start
 * @param offset - how many elements on, negative for back
 * @returns that element - null at the ends of the voice
 */
export function neighbour(
  items: readonly ScoreItem[],
  item: ScoreItem,
  offset: number,
): ScoreItem | null {
  const voice = items.filter((other) => other.voice === item.voice);
  return voice[voice.indexOf(item) + offset] ?? null;
}

/**
 * The bar line that ends the measure of an element.
 *
 * @param items - the elements of the tune
 * @param item - an element of the measure
 * @returns the element itself if it is a bar line, else the next bar line
 *   of its voice - failing that the last element of the voice
 */
export function closingBar(
  items: readonly ScoreItem[],
  item: ScoreItem,
): ScoreItem {
  const voice = items.filter((other) => other.voice === item.voice);
  const from = voice.indexOf(item);
  return (
    voice.find((other, index) => index >= from && other.kind === "bar") ??
    voice.at(-1) ??
    item
  );
}

/**
 * How many measures the longest voice of a tune has.
 *
 * @param items - the elements of the tune
 * @returns the number of bar lines of that voice, at least 1
 */
export function measureCount(items: readonly ScoreItem[]): number {
  const bars = new Map<string, number>();
  for (const item of items) {
    if (item.kind === "bar") {
      bars.set(item.voice, (bars.get(item.voice) ?? 0) + 1);
    }
  }
  return Math.max(1, ...bars.values());
}

/** Makes an item of a drawn element, if it is one the editor handles. */
function itemOf(
  element: DrawnElement,
  voice: string,
  key: KeySignature,
  toSource: (position: number) => number | null,
): ScoreItem | null {
  const kind = element.el_type;
  const start = toSource(element.startChar ?? -1);
  const end = toSource(element.endChar ?? -1);
  return (kind === "note" || kind === "bar") && start !== null && end !== null
    ? { kind, voice, start, end, key, elements: element.abselem?.elemset ?? [] }
    : null;
}

/** Which letters a key raises or lowers. */
function signatureOf(key: ParsedKey | undefined): KeySignature {
  return Object.fromEntries(
    (key?.accidentals ?? []).map(({ note, acc }) => [
      note.toUpperCase(),
      ALTERS[acc] ?? 0,
    ]),
  );
}
