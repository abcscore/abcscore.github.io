/**
 * The instruments of the brass players in the simulator - the note editor
 * offers all of General MIDI (see general-midi.ts).
 *
 * @module
 */
/** An instrument on offer. */
export type InstrumentChoice = {
  /** General MIDI program number of the sound. */
  program: number;
  /** German name, as shown on screen. */
  label: string;
};

/** The instruments on offer, by General MIDI program number. */
export const INSTRUMENTS: readonly InstrumentChoice[] = [
  { program: 0, label: "Klavier" },
  { program: 56, label: "Trompete" },
  { program: 60, label: "Horn" },
  { program: 57, label: "Posaune" },
  { program: 58, label: "Tuba" },
  { program: 71, label: "Klarinette" },
  { program: 73, label: "Flöte" },
  { program: 65, label: "Saxophon" },
];
