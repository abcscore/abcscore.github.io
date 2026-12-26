/**
 * What is drawn and checked of the text of a file.
 *
 * @module
 */
"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import type { AbcHeader } from "@/lib/abc-header";
import { parseAbcHeader } from "@/lib/abc-header";
import type { DrawnTune, VoiceChoice, VoiceState } from "@/lib/abc-voices";
import { drawVoiceChoices, resolveVoices } from "@/lib/abc-voices";
import type { AbcProblem } from "@/lib/editor/abc-problems";
import { findAbcProblems } from "@/lib/editor/abc-problems";
import { findRangeProblems } from "@/lib/editor/instrument-range";
import { keepingResults } from "@/lib/kept-results";
import {
  readPreferences,
  serverPreferences,
  subscribePreferences,
} from "@/lib/preferences";
import type { Ringtone } from "@/lib/rtttl/import";
import { readRtttl } from "@/lib/rtttl/import";
import { findRtttlProblems } from "@/lib/rtttl/problems";
import { useDelayedValue } from "@/lib/use-delayed-value";
import { useStoredSettings } from "@/lib/use-stored-settings";
import { withValves } from "@/lib/valves";

/** Of how many texts the problems are kept, for changing between tabs. */
const KEPT_PROBLEMS = 24;

const abcProblemsOf = keepingResults(findAbcProblems, KEPT_PROBLEMS);
/** The voices are written as JSON. */
const rangeProblemsOf = keepingResults(
  (abc: string, voices: string, shift: number) =>
    findRangeProblems(abc, JSON.parse(voices) as VoiceState[], shift),
  KEPT_PROBLEMS,
);

/** How long the text must rest before it is checked, in milliseconds. */
const CHECK_DELAY = 500;

/** How long typing must rest before the sheet is drawn, in milliseconds. */
const DRAW_DELAY = 200;

/** No choices for the voices. */
const NO_CHOICES: Readonly<Record<string, VoiceChoice>> = {};

/** The text of a file as the parts of the view need it. */
export type SheetText = {
  /** The text of the file: ABC, or RTTTL for a ringtone. */
  text: string;
  /** The ringtone in it, null for an ABC file. */
  ringtone: Ringtone | null;
  isRingtone: boolean;
  /** The ABC text the sheet is drawn from. */
  abc: string;
  header: AbcHeader;
  voices: VoiceState[];
  /** The ABC text with the choices for its voices. */
  chosen: DrawnTune;
  /** The same as it is drawn, maybe with the valves above the notes. */
  drawn: DrawnTune;
  problems: AbcProblem[];
  /** Whether the problems are those of the text as it is now. */
  problemsFresh: boolean;
  /** Tells that the user typed this text. */
  setTyped: (text: string) => void;
};

/**
 * Reads the text of a file.
 *
 * @param text - the text: ABC, or RTTTL for a ringtone
 * @param ringtoneTitle - the title of a ringtone without a name, null for ABC
 * @param soundShift - semitones the tune sounds above what the text says
 */
export function useSheetText(
  text: string,
  ringtoneTitle: string | null,
  soundShift: number,
): SheetText {
  const stored = useStoredSettings();
  const preferences = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  const ringtone = useMemo(
    () => (ringtoneTitle === null ? null : readRtttl(text, ringtoneTitle)),
    [text, ringtoneTitle],
  );
  // The voices of a ringtone cannot be chosen, so none may stay hidden.
  const voiceChoices = ringtone ? NO_CHOICES : stored.voices;
  /** The ABC text the sheet is drawn from. */
  const abc = ringtone ? (ringtone.abc ?? "") : text;
  const header = useMemo(() => parseAbcHeader(abc), [abc]);
  const voices = useMemo(
    () => resolveVoices(header.voices, voiceChoices, stored.defaultProgram),
    [header, voiceChoices, stored.defaultProgram],
  );
  /** The text as the user last typed it, null if it never was typed. */
  const [typed, setTyped] = useState<string | null>(null);
  const restedAbc = useDelayedValue(abc, DRAW_DELAY);
  // Drawing is heavy: while the user types, the sheet waits for a pause.
  // What the tools change is drawn at once - they work on the sheet.
  const sheetAbc = typed === text ? restedAbc : abc;
  // Read from the text of the sheet, so that typing alone changes nothing.
  const sheetVoices = useMemo(
    () =>
      resolveVoices(
        parseAbcHeader(sheetAbc).voices,
        voiceChoices,
        stored.defaultProgram,
      ),
    [sheetAbc, voiceChoices, stored.defaultProgram],
  );
  // Muting a voice or its volume changes the sound, but not the sheet.
  const drawnVoices = JSON.stringify(
    sheetVoices.map((voice) => ({ ...voice, muted: false, volume: 0 })),
  );
  const valves = ringtone ? "off" : preferences.valves;
  const chosen = useMemo(
    () => drawVoiceChoices(sheetAbc, JSON.parse(drawnVoices) as VoiceState[]),
    [sheetAbc, drawnVoices],
  );
  const drawn = useMemo(
    () => (valves === "off" ? chosen : withValves(chosen, valves, soundShift)),
    [chosen, valves, soundShift],
  );
  // Checking is heavy, so it waits until the typing pauses.
  const checkedText = useDelayedValue(text, CHECK_DELAY);
  const isRingtone = ringtone !== null;
  const textProblems = useMemo(
    () =>
      isRingtone ? findRtttlProblems(checkedText) : abcProblemsOf(checkedText),
    [checkedText, isRingtone],
  );
  const problems = useMemo(
    () =>
      isRingtone
        ? textProblems
        : [
            ...textProblems,
            ...rangeProblemsOf(checkedText, drawnVoices, soundShift),
          ].sort((one, other) => one.start - other.start),
    [textProblems, checkedText, isRingtone, drawnVoices, soundShift],
  );

  return {
    text,
    ringtone,
    isRingtone,
    abc,
    header,
    voices,
    chosen,
    drawn,
    problems,
    problemsFresh: checkedText === text,
    setTyped,
  };
}
