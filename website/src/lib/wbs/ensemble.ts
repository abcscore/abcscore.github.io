/**
 * Who plays which voice in the simulator.
 *
 * @module
 */
import { INSTRUMENTS } from "../instruments";

/** The brass instruments of the usual line-ups. */
export type InstrumentKind = "trumpet" | "horn" | "trombone" | "tuba";

/**
 * Everything a figure on the stage can be drawn with. The guitar has no
 * sound of its own: a character holds it, whatever its voice sounds like.
 */
export type FigureKind =
  | InstrumentKind
  | "piano"
  | "clarinet"
  | "flute"
  | "saxophone"
  | "guitar"
  | "drums";

/** One player of the ensemble. */
export type Player = {
  /** The instrument the player is drawn with. */
  figure: FigureKind;
  /** General MIDI program number of the sound. */
  program: number;
  /** The voice the player has, as shown on screen: "1. Stimme", "Bass". */
  voice: string;
  /** German name of the instrument. */
  instrument: string;
  /** The user sent the player home: nobody stands there, nothing sounds. */
  absent: boolean;
  /** The drummer: keeps the drums, whatever the others are given. */
  drums: boolean;
};

/** The choice that leaves a voice without instrument and player. */
export const NO_INSTRUMENT = -1;

/** What abcjs calls the drum kit - no General MIDI program has the number. */
export const DRUMS_PROGRAM = 128;

/** German name of the drum kit and of the voice that plays it. */
export const DRUMS_LABEL = "Schlagzeug";

const PROGRAMS: Record<InstrumentKind, number> = {
  trumpet: 56,
  trombone: 57,
  tuba: 58,
  horn: 60,
};

/** The instrument each sound on offer is drawn with, by program number. */
const FIGURES: Record<number, FigureKind> = {
  0: "piano",
  56: "trumpet",
  57: "trombone",
  58: "tuba",
  60: "horn",
  65: "saxophone",
  71: "clarinet",
  73: "flute",
};

const BASS_VOICE = "Bass";

/** The line-ups for small tunes, from the top voice down. */
const LINE_UPS: readonly InstrumentKind[][] = [
  [],
  ["trumpet"],
  ["trumpet", "trombone"],
  ["trumpet", "trombone", "tuba"],
  ["trumpet", "trumpet", "trombone", "tuba"],
  ["trumpet", "trumpet", "horn", "trombone", "tuba"],
  ["trumpet", "trumpet", "horn", "trombone", "trombone", "tuba"],
];

/**
 * Picks the players for a tune.
 *
 * @param voiceCount - number of voices of the tune
 * @param choices - the program number of the instrument the user gave a
 *   voice, by index of the voice - a missing, null or unknown entry leaves
 *   the usual instrument, {@link NO_INSTRUMENT} sends the player home
 * @param drumVoices - indexes of the voices that are drum parts: a drummer
 *   plays them, and the line-up is made of the other voices
 * @returns one player per voice, from the top voice down
 */
export function ensembleFor(
  voiceCount: number,
  choices: readonly (number | null | undefined)[] = [],
  drumVoices: readonly number[] = [],
): Player[] {
  const all = Array.from({ length: Math.max(0, voiceCount) }, (_, i) => i);
  const winds = all.filter((index) => !drumVoices.includes(index));
  const largest = LINE_UPS[LINE_UPS.length - 1];
  const usual =
    winds.length < LINE_UPS.length
      ? LINE_UPS[winds.length]
      : [
          ...largest.slice(0, -1),
          ...Array<InstrumentKind>(winds.length - largest.length).fill(
            "trombone",
          ),
          "tuba" as const,
        ];
  return all.map((index) => {
    const seat = winds.indexOf(index);
    const absent = choices[index] === NO_INSTRUMENT;
    let player: Player;
    if (seat === -1) {
      player = {
        figure: "drums",
        program: DRUMS_PROGRAM,
        voice: DRUMS_LABEL,
        instrument: DRUMS_LABEL,
        absent,
        drums: true,
      };
    } else {
      const kind = usual[seat];
      const chosen = choices[index] ?? PROGRAMS[kind];
      const program = FIGURES[chosen] ? chosen : PROGRAMS[kind];
      // The lowest of several voices is the bass, the others are numbered.
      const bass = seat > 0 && seat === winds.length - 1;
      player = {
        figure: FIGURES[program],
        program,
        voice: bass ? BASS_VOICE : `${seat + 1}. Stimme`,
        instrument:
          INSTRUMENTS.find((candidate) => candidate.program === program)
            ?.label ?? "",
        absent,
        drums: false,
      };
    }
    return player;
  });
}
