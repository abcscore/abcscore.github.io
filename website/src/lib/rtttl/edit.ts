/**
 * Editing a ringtone through the ABC text made of it: what the tools of
 * the sheet change there goes back into the ringtone.
 *
 * @module
 */
import { parseAbcHeader } from "../abc-header";
import { exportRtttl, ringtoneName } from "./export";
import { SECTION_JOINT } from "./format";
import type { Ringtone, RingtoneVoice } from "./import";
import { readRtttl, voiceParts, writtenNotes } from "./import";

/** The title in the header of an ABC text. */
const TITLE_LINE = /^T:.*$/m;

/** What stands behind the last note, such as a line break. */
const TRAILING_BLANKS = /\s*$/;

/** A ringtone after a change on its sheet. */
export type RingtoneEdit = {
  text: string;
  /** The selected place in the ABC text made of the new ringtone. */
  cursor: number | null;
};

/**
 * Takes a change of the ABC text over into the ringtone.
 *
 * @param text - the ringtone before the change
 * @param ringtone - the same as it was read
 * @param abc - the ABC text made of it, with the change
 * @param cursor - a place in that text, null for none
 * @param fallbackTitle - the title of a ringtone without a name
 * @returns the new ringtones - null if RTTTL cannot tell the difference, as
 *   with a bar line, or if no note is left in a voice
 */
export function editRtttl(
  text: string,
  ringtone: Ringtone,
  abc: string,
  cursor: number | null,
  fallbackTitle: string,
): RingtoneEdit | null {
  const parts = ringtone.voices.map((voice) =>
    editedVoice(text, voice, ringtone, abc),
  );
  let edit: RingtoneEdit | null = null;
  if (parts.every((part) => part !== null)) {
    const next = parts.join("");
    const nextAbc = readRtttl(next, fallbackTitle).abc;
    if (nextAbc !== null && nextAbc !== ringtone.abc) {
      edit = { text: next, cursor: movedCursor(abc, cursor, nextAbc) };
    }
  }
  return edit;
}

/**
 * Takes a change over into one ringtone of the file; those that did not
 * change stay as the user wrote them.
 *
 * @returns its new text, null if no note is left in it
 */
function editedVoice(
  text: string,
  { id, start, end, defaults }: RingtoneVoice,
  ringtone: Ringtone,
  abc: string,
): string | null {
  const before = ringtone.abc ?? "";
  const own = text.slice(start, end);
  const joint = own.indexOf(SECTION_JOINT);
  const title = parseAbcHeader(before).title;
  const nextTitle = parseAbcHeader(abc).title;
  let name = own.slice(0, joint);
  let rest: string | null = own.slice(joint);
  if (id !== null) {
    if (nextTitle !== title && ringtone.titled) {
      name = ringtoneName(nextTitle + name.trim().slice(title.length));
    } else if (nextTitle !== title && ringtone.voices.length === 1) {
      name = ringtoneName(nextTitle);
    }
    if (musicOf(abc, id) !== musicOf(before, id)) {
      const written = exportRtttl(abc, id, "", defaults);
      const blanks = TRAILING_BLANKS.exec(own)?.[0] ?? "";
      rest = written && written.slice(written.indexOf(SECTION_JOINT)) + blanks;
    }
  }
  return rest === null ? null : name + rest;
}

/** What makes the sound of a voice: the header but the title, its music. */
function musicOf(abc: string, voiceId: string): string {
  const parts = voiceParts(abc);
  const header = abc.slice(0, parts[0].start).replace(TITLE_LINE, "");
  const music = parts
    .filter(({ id }) => id === voiceId)
    .map(({ start, end }) => abc.slice(start, end));
  return [header, ...music].join("\n");
}

/** The place in one ABC text that sounds when a place in another does. */
function movedCursor(
  from: string,
  cursor: number | null,
  to: string,
): number | null {
  const note =
    cursor === null
      ? undefined
      : writtenNotes(from).findLast(({ start }) => start <= cursor);
  return note === undefined
    ? null
    : (writtenNotes(to).findLast(
        ({ voice, time }) => voice === note.voice && time <= note.time,
      )?.start ?? null);
}
