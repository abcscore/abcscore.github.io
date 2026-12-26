/**
 * Reading the header of an ABC tune: title, composer and the voices.
 *
 * @module
 */

/** One voice (`V:` field) of a tune. */
export type AbcVoice = {
  /** The id the tune uses to refer to the voice, e.g. `1`. */
  id: string;
  /** The display name from `name="..."`, empty if the tune gives none. */
  name: string;
  /** Whether the voice is a drum part (`clef=perc`) without pitches. */
  percussion: boolean;
};

/** What the header of a tune says about it. */
export type AbcHeader = {
  /** The first `T:` field, empty if missing. */
  title: string;
  /** The first `C:` field, empty if missing. */
  composer: string;
  /** The voices in the order they first appear - at least one. */
  voices: AbcVoice[];
};

/** Id of the single voice of a tune without any `V:` field. */
const DEFAULT_VOICE_ID = "1";

/** Starts every tune of a file. */
const TUNE_START = /^X:/;

/** A `V:` field, as a line of its own or inline as `[V:...]`. */
const VOICE_FIELD = /^\[?V:\s*([^\s\]]+)([^\]]*)/;

/** The clef that marks a drum part inside a `V:` field. */
const PERCUSSION_CLEF = /\b(?:clef=)?perc\b/;

/** The display name inside a `V:` field. */
const VOICE_NAME = /\b(?:name|nm)="([^"]*)"/;

/**
 * Reads the header fields of the first tune in an ABC text.
 *
 * @param abc - the ABC text, may hold several tunes
 * @returns title, composer and voices of the first tune
 */
export function parseAbcHeader(abc: string): AbcHeader {
  const header: AbcHeader = { title: "", composer: "", voices: [] };
  for (const line of firstTuneLines(abc)) {
    const voice = VOICE_FIELD.exec(line);
    if (voice) {
      addVoice(header.voices, voice[1], voice[2]);
    } else if (line.startsWith("T:")) {
      header.title ||= fieldValue(line);
    } else if (line.startsWith("C:")) {
      header.composer ||= fieldValue(line);
    }
  }
  if (header.voices.length === 0) {
    header.voices.push({ id: DEFAULT_VOICE_ID, name: "", percussion: false });
  }
  return header;
}

/** The trimmed lines up to the second `X:` field. */
function firstTuneLines(abc: string): string[] {
  const lines = abc.split(/\r?\n/).map((line) => line.trim());
  const first = lines.findIndex((line) => TUNE_START.test(line));
  const next = lines.findIndex(
    (line, index) => index > first && TUNE_START.test(line),
  );
  return next === -1 ? lines : lines.slice(0, next);
}

/** Adds a voice once and keeps the first name given for it. */
function addVoice(voices: AbcVoice[], id: string, rest: string): void {
  const name = VOICE_NAME.exec(rest)?.[1] ?? "";
  const percussion = PERCUSSION_CLEF.test(rest.replace(VOICE_NAME, ""));
  const known = voices.find((voice) => voice.id === id);
  if (known) {
    known.name ||= name;
    known.percussion ||= percussion;
  } else {
    voices.push({ id, name, percussion });
  }
}

/** The text after the `X:` of a header field. */
function fieldValue(line: string): string {
  return line.slice(2).trim();
}
