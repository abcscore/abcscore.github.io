/**
 * Plays the shown tune: tempo, voices, the passage to practise, and the
 * listening to who plays along.
 *
 * @module
 */
"use client";

import type { Dispatch, RefObject, SetStateAction } from "react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { PassageChoice } from "@/components/practice-menu";
import type { PlayerStatus } from "@/components/transport-bar";
import type { Selecting } from "@/components/tune/use-selection";
import type { SheetText } from "@/components/tune/use-sheet-text";
import type { VoiceChoice, VoiceState } from "@/lib/abc-voices";
import { mutedIndexes, toSource, volumesOf } from "@/lib/abc-voices";
import { restAt } from "@/lib/editor/score-commands";
import type { ScoreItem } from "@/lib/editor/score-items";
import { neighbour } from "@/lib/editor/score-items";
import type { MessageKey } from "@/lib/i18n/messages";
import type { MeasureSpan } from "@/lib/measure-spans";
import { passageOf } from "@/lib/measure-spans";
import { keepResult } from "@/lib/practice-log";
import {
  readPreferences,
  serverPreferences,
  subscribePreferences,
} from "@/lib/preferences";
import type {
  PlaybackSettings,
  Practice,
  ScorePlayback,
} from "@/lib/score-playback";
import { NO_PRACTICE } from "@/lib/score-playback";
import { updateSettings } from "@/lib/stored-settings";
import type { PlayAlongView } from "@/lib/use-play-along";
import { soundingPitches, usePlayAlong } from "@/lib/use-play-along";
import { useStoredSettings } from "@/lib/use-stored-settings";

/** What drawing the tune resulted in. */
export type Sheet =
  | { kind: "pending" }
  | { kind: "empty" }
  | {
      kind: "ready";
      naturalTempo: number;
      totalBeats: number;
      measures: readonly MeasureSpan[];
    };

/** Where to pick up after the sheet was drawn anew. */
type Resume = {
  /** Position in the tune, from 0 to 1. */
  progress: number;
  playing: boolean;
};

/** The settings the next playback starts with, minus the tune's own tempo. */
type Latest = Omit<PlaybackSettings, "tempo"> & {
  /** Beats per minute, or null for the tempo of the tune. */
  tempo: number | null;
  practice: Practice;
};

/** The passage to repeat, with null for the whole tune. */
type OpenPassage = Omit<PassageChoice, "first" | "last"> & {
  first: number | null;
  last: number | null;
};

/** Before anything is drawn there are no measures. */
const NO_MEASURES: readonly MeasureSpan[] = [];

/** Nothing is repeated, and if so then the whole tune. */
const WHOLE_TUNE: OpenPassage = {
  on: false,
  first: null,
  last: null,
  faster: 0,
};

/** How far rounding may move a note in front of its bar line. */
const POSITION_ERROR = 1e-6;

/** Key of what is said when the sound does not start. */
const AUDIO_ERROR: MessageKey = "editor.view.audioError";

/** The playback of the shown tune. */
export type Player = {
  sheet: Sheet;
  setSheet: Dispatch<SetStateAction<Sheet>>;
  status: PlayerStatus;
  setStatus: Dispatch<SetStateAction<PlayerStatus>>;
  /** Whether the tune plays or is about to. */
  active: boolean;
  /** Position in the tune, from 0 to 1. */
  progress: number;
  setProgress: Dispatch<SetStateAction<number>>;
  /** Key of what went wrong with the sound, null for nothing. */
  error: MessageKey | null;
  setError: Dispatch<SetStateAction<MessageKey | null>>;
  tempo: number;
  naturalTempo: number;
  setPassTempo: Dispatch<SetStateAction<number | null>>;
  /** What is heard of the voices. */
  settings: Omit<PlaybackSettings, "tempo">;
  /** The id of the only voice to hear, null for all. */
  solo: string | null;
  /** The passage to repeat and the measures there are. */
  shownPassage: PassageChoice;
  limits: { first: number; last: number };
  playAlong: PlayAlongView;
  playbackRef: RefObject<ScorePlayback | null>;
  /** Where to pick up after the sheet was drawn anew. */
  resumeRef: RefObject<Resume | null>;
  /** What the next playback starts with. */
  latestRef: RefObject<Latest>;
  /** Remembers the place, for a sheet that is about to be drawn anew. */
  keepPlace: (playing: boolean) => void;
  play: (change?: Partial<PlaybackSettings>) => void;
  pause: () => void;
  stop: () => void;
  seekTo: (item: ScoreItem | null) => void;
  judgeNotes: (elements: readonly Element[]) => void;
  changeTempo: (next: number) => void;
  changeSolo: (id: string | null) => void;
  changePassage: (change: Partial<PassageChoice>) => void;
  selectedMeasures: () => Pick<PassageChoice, "first" | "last"> | null;
  changeVoice: (voice: VoiceState, change: Partial<VoiceChoice>) => void;
  changeAllPrograms: (program: number) => void;
};

/**
 * Lets the user play the tune.
 *
 * @param sheetText - the text of the tune and its voices
 * @param selecting - what is selected on the sheet
 * @param soundShift - semitones the tune sounds above what the text says
 * @param storageKey - what the tempo of the tune and how it was played are
 *   remembered under
 */
export function usePlayer(
  { abc, voices, drawn, isRingtone }: SheetText,
  { itemsRef, leadRef, unpickRef, select, selected }: Selecting,
  soundShift: number,
  storageKey: string,
): Player {
  const stored = useStoredSettings();
  const { metronome, countIn } = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  /** The id of the only voice to hear, null for all. */
  const [solo, setSolo] = useState<string | null>(null);
  const [passage, setPassage] = useState(WHOLE_TUNE);
  /** The tempo a repeated passage has reached, null while it does not. */
  const [passTempo, setPassTempo] = useState<number | null>(null);
  const [sheet, setSheet] = useState<Sheet>({ kind: "pending" });
  const [status, setStatus] = useState<PlayerStatus>("stopped");
  const [progress, setProgress] = useState(0);
  /** Key of what went wrong with the sound, null for nothing. */
  const [error, setError] = useState<MessageKey | null>(null);
  const playbackRef = useRef<ScorePlayback | null>(null);
  const resumeRef = useRef<Resume | null>(null);
  const latestRef = useRef<Latest>({
    tempo: null,
    mutedVoices: [],
    volumes: [],
    practice: NO_PRACTICE,
  });

  const naturalTempo = sheet.kind === "ready" ? sheet.naturalTempo : 0;
  const tempoChoice = stored.tempos[storageKey] ?? null;
  const tempo = passTempo ?? tempoChoice ?? naturalTempo;
  const settings = settingsFor(voices, solo);
  const measures = sheet.kind === "ready" ? sheet.measures : NO_MEASURES;
  const numbers = measures.map(({ number }) => number);
  const limits = { first: numbers[0] ?? 1, last: Math.max(1, ...numbers) };
  const shownPassage: PassageChoice = {
    ...passage,
    first: within(passage.first ?? limits.first, limits),
    last: within(passage.last ?? limits.last, limits),
  };
  const { first: firstMeasure, last: lastMeasure } = shownPassage;
  const practice = useMemo(
    () => ({
      metronome,
      countIn,
      passage: passage.on
        ? passageOf(measures, firstMeasure, lastMeasure)
        : null,
      faster: passage.faster,
    }),
    [
      metronome,
      countIn,
      passage.on,
      passage.faster,
      measures,
      firstMeasure,
      lastMeasure,
    ],
  );
  const active = status === "playing" || status === "loading";
  const playAlong = usePlayAlong(
    () => setError("shell.microphone.failed"),
    (at, played) =>
      keepResult(storageKey, {
        at,
        ...played,
        tempo,
        measures: passage.on
          ? { first: firstMeasure, last: lastMeasure }
          : null,
      }),
  );
  const { listening } = playAlong;
  const pitches = useMemo(
    () =>
      listening
        ? new Map(
            [...soundingPitches(drawn.abc, soundShift)].map(([at, sound]) => [
              toSource(drawn, at),
              sound,
            ]),
          )
        : null,
    [listening, drawn, soundShift],
  );

  useEffect(() => {
    latestRef.current = {
      ...settings,
      tempo: passTempo ?? tempoChoice,
      practice,
    };
  });

  useEffect(() => {
    playbackRef.current?.setPractice(practice);
  }, [practice]);

  /** Tells who listens to the player what has to be played now. */
  function judgeNotes(elements: readonly Element[]): void {
    const items = itemsRef.current;
    const lead = leadRef.current ?? items[0]?.voice;
    const item = items.find(
      (other) =>
        other.voice === lead &&
        other.elements.some((element) => elements.includes(element)),
    );
    if (pitches && elements.length === 0) {
      playAlong.arrive(null, []);
    } else if (pitches && item) {
      const wanted = pitches.get(item.start);
      const rest = restAt(abc, item);
      // Without a pitch a tie leads here: the note before goes on.
      if (wanted || rest) {
        playAlong.arrive(rest ? null : item, wanted ?? []);
      }
    }
  }

  /** What is heard: a solo silences all other voices. */
  function settingsFor(
    states: readonly VoiceState[],
    only: string | null,
  ): Omit<PlaybackSettings, "tempo"> {
    const alone = states.some(({ id, hidden }) => id === only && !hidden);
    const heard = alone
      ? states.map((state) => ({ ...state, muted: state.id !== only }))
      : states;
    // The voices of a ringtone cannot be chosen.
    return isRingtone
      ? { mutedVoices: [], volumes: [] }
      : { mutedVoices: mutedIndexes(heard), volumes: volumesOf(heard) };
  }

  function keepPlace(playing: boolean): void {
    resumeRef.current = { progress, playing };
  }

  function play(change: Partial<PlaybackSettings> = {}): void {
    const playback = playbackRef.current;
    if (playback) {
      // While it plays only the sounding notes are marked.
      select(null);
      unpickRef.current();
      if (status === "stopped") {
        playAlong.clear();
      }
      startPlayback(
        playback,
        { ...settings, tempo, ...change },
        setStatus,
        setError,
      );
    }
  }

  function pause(): void {
    playbackRef.current?.pause();
    setStatus("paused");
  }

  function stop(): void {
    playAlong.finish();
    playbackRef.current?.stop();
    setStatus("stopped");
    setPassTempo(null);
  }

  function changeTempo(next: number): void {
    setPassTempo(null);
    updateSettings((stored) => {
      const tempos = { ...stored.tempos, [storageKey]: next };
      if (next === naturalTempo) {
        delete tempos[storageKey];
      }
      return { ...stored, tempos };
    });
    if (active) {
      play({ tempo: next });
    }
  }

  /** Lets one voice sound alone, or all again. */
  function changeSolo(id: string | null): void {
    setSolo(id);
    if (active) {
      play(settingsFor(voices, id));
    }
  }

  function changePassage(change: Partial<PassageChoice>): void {
    const several = selected().length > 1;
    const untouched = passage.first === null && passage.last === null;
    // Several notes are selected for a reason: they are the passage.
    const taken = change.on && untouched && several ? selectedMeasures() : null;
    setPassage({ ...passage, ...taken, ...change });
  }

  /** The measures the selected notes stand in, null if none is selected. */
  function selectedMeasures(): Pick<PassageChoice, "first" | "last"> | null {
    const found = selected().flatMap(({ elements: [element] }) => {
      const at = element ? playbackRef.current?.positionOf(element) : null;
      const span = measures.findLast(
        ({ from }) => typeof at === "number" && from <= at + POSITION_ERROR,
      );
      return span ? [span.number] : [];
    });
    return found.length > 0
      ? { first: Math.min(...found), last: Math.max(...found) }
      : null;
  }

  function changeVoice(voice: VoiceState, change: Partial<VoiceChoice>): void {
    const next = voices.map((state) =>
      state.id === voice.id ? { ...state, ...change } : state,
    );
    if ("muted" in change || "volume" in change) {
      if (active) {
        play(settingsFor(next, solo));
      }
    } else {
      // Hiding a voice or changing an instrument draws the sheet anew.
      keepPlace(active);
    }
    updateSettings((settings) => ({
      ...settings,
      voices: {
        ...settings.voices,
        [voice.key]: {
          hidden: voice.hidden,
          muted: voice.muted,
          program: voice.program,
          volume: voice.volume,
          ...change,
        },
      },
    }));
  }

  function changeAllPrograms(program: number): void {
    keepPlace(active);
    updateSettings((settings) => ({
      ...settings,
      defaultProgram: program,
      voices: Object.fromEntries(
        Object.entries(settings.voices).map(([key, choice]) => [
          key,
          { ...choice, program },
        ]),
      ),
    }));
  }

  /** Moves the playback to an element - a bar line stands for what follows. */
  function seekTo(item: ScoreItem | null): void {
    const playback = playbackRef.current;
    const sounding = [item, item && neighbour(itemsRef.current, item, 1)]
      .map((candidate) => candidate?.elements[0])
      .map((element) => (element ? playback?.positionOf(element) : null))
      .find((position) => typeof position === "number");
    if (typeof sounding === "number") {
      playback?.seek(sounding);
    }
  }

  return {
    sheet,
    setSheet,
    status,
    setStatus,
    active,
    progress,
    setProgress,
    error,
    setError,
    tempo,
    naturalTempo,
    setPassTempo,
    settings,
    solo,
    shownPassage,
    limits,
    playAlong,
    playbackRef,
    resumeRef,
    latestRef,
    keepPlace,
    play,
    pause,
    stop,
    seekTo,
    judgeNotes,
    changeTempo,
    changeSolo,
    changePassage,
    selectedMeasures,
    changeVoice,
    changeAllPrograms,
  };
}

/**
 * Starts a playback and reports how that went.
 *
 * @param playback - what to start
 * @param settings - how to play
 * @param setStatus - told "loading", then "playing" or "stopped"
 * @param setError - told the key of what went wrong, or null for nothing
 */
export function startPlayback(
  playback: ScorePlayback,
  settings: PlaybackSettings,
  setStatus: (status: PlayerStatus) => void,
  setError: (message: MessageKey | null) => void,
): void {
  setStatus("loading");
  setError(null);
  playback.play(settings).then(
    (started) => {
      if (started) {
        setStatus("playing");
      }
    },
    () => {
      setStatus("stopped");
      setError(AUDIO_ERROR);
    },
  );
}

/** Brings the number of a measure within those there are. */
function within(
  number: number,
  { first, last }: { first: number; last: number },
): number {
  return Math.min(last, Math.max(first, number));
}
