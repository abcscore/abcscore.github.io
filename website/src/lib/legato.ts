/**
 * Notes under a slur: wind and string players start only the first one
 * anew, the others follow without a new attack.
 *
 * @remarks
 * abcjs plays the recording of every note from its beginning. For the notes
 * within a slur there is a second set of recordings that lacks the attack;
 * it goes by the name of the instrument with an addition.
 *
 * @module
 */
import * as abcjs from "abcjs";

/** A note as abcjs hands it to the synthesizer, times in whole notes. */
export type SlurNote = {
  pitch: number;
  instrument: string;
  start: number;
  end: number;
};

/** What the name of an instrument gets for the notes within a slur. */
const ADDITION = " legato";

/**
 * How far a slurred note reaches into the next one. abcjs makes it 0.001
 * longer than written, other notes just as long as they are.
 */
const OVERLAP = { least: 0.0005, most: 0.0015 };

/**
 * The instruments that can hold a tone, first and last number of each group
 * in General MIDI: organs, bowed strings, string and vocal ensembles, winds
 * and synthesizer leads, bagpipe to shanai.
 */
const HOLDING = ["16 23", "40 44", "48 54", "56 95", "109 111"];

/** Reading the loudness of a recording: how long a look is, in seconds. */
const LOOK = 0.01;
/** Where the attack is to be found at the latest, in seconds. */
const LONGEST_ATTACK = 0.25;
/** The share of the full loudness that ends the attack. */
const FULL = 0.8;
/**
 * How long a tone without an attack takes to come in, in seconds. The one
 * before it fades out this much earlier, or both together were too loud.
 */
const FADE_IN = 0.04;

/** The names of the instruments that can hold a tone. */
const holding = new Set(
  HOLDING.flatMap((group) => {
    const [first, last] = group.split(" ").map(Number);
    const names: readonly string[] = abcjs.synth.instrumentIndexToName;
    return names.slice(first, last + 1);
  }),
);

/**
 * Connects the notes under slurs.
 *
 * @param notes - the notes of one voice in the order they start
 * @param whole - the length of a whole note in seconds
 * @returns the notes; those within a slur are played by the instrument
 *   without attack, and two equal notes under a slur are one, like a tie
 */
export function withSlurs<Note extends SlurNote>(
  notes: readonly Note[],
  whole: number,
): Note[] {
  const result: Note[] = [];
  for (const run of runsOf(notes)) {
    const [first, second] = run;
    const held = run.length === 2 && first.pitch === second.pitch;
    result.push(
      ...(held
        ? [{ ...first, end: second.end }]
        : run.map((note) => connected(note, run, FADE_IN / whole))),
    );
  }
  return result;
}

/**
 * The name for the recordings of an instrument without their attack.
 *
 * @param instrument - the name abcjs gives the instrument
 */
export function legatoName(instrument: string): string {
  return `${instrument}${ADDITION}`;
}

/**
 * Whether a name stands for recordings without attack.
 *
 * @param instrument - the name of an instrument
 * @returns the name of the instrument itself - null if it is an ordinary one
 */
export function attackedName(instrument: string): string | null {
  return instrument.endsWith(ADDITION)
    ? instrument.slice(0, -ADDITION.length)
    : null;
}

/**
 * Finds out how long a recording takes to get loud.
 *
 * @param samples - the recording
 * @param rate - samples in a second
 * @returns the number of samples up to there
 */
export function attackOf(samples: Float32Array, rate: number): number {
  const size = Math.round(LOOK * rate);
  const looks = Math.floor(
    Math.min(samples.length, LONGEST_ATTACK * rate) / size,
  );
  const loudness = Array.from({ length: looks }, (_look, index) =>
    samples
      .subarray(index * size, (index + 1) * size)
      .reduce((sum, sample) => sum + sample * sample, 0),
  ).map((power) => Math.sqrt(power / size));
  const most = Math.max(0, ...loudness);
  return most > 0
    ? loudness.findIndex((value) => value >= most * FULL) * size
    : 0;
}

/**
 * Takes the attack off a recording.
 *
 * @param recording - a note of an instrument
 * @returns the rest of it, coming in softly
 */
export function withoutAttack(recording: AudioBuffer): AudioBuffer {
  const { sampleRate, numberOfChannels, length } = recording;
  const start = attackOf(recording.getChannelData(0), sampleRate);
  const fade = Math.round(FADE_IN * sampleRate);
  const rest = new AudioBuffer({
    length: Math.max(1, length - start),
    numberOfChannels,
    sampleRate,
  });
  for (let channel = 0; channel < numberOfChannels; channel++) {
    const samples = recording.getChannelData(channel).slice(start);
    for (let index = 0; index < Math.min(fade, samples.length); index++) {
      samples[index] *= index / fade;
    }
    rest.copyToChannel(samples, channel);
  }
  return rest;
}

/** Puts notes together that lie under one slur; others stay alone. */
function runsOf<Note extends SlurNote>(notes: readonly Note[]): Note[][] {
  const runs: Note[][] = [];
  for (const note of notes) {
    const run = runs.at(-1);
    const belongs = run?.some(
      (other) => leadsTo(other, note) || other.start === note.start,
    );
    if (run && belongs) {
      run.push(note);
    } else {
      runs.push([note]);
    }
  }
  return runs;
}

/** Whether a slur leads from one note right to another. */
function leadsTo(note: SlurNote, next: SlurNote): boolean {
  const overlap = note.end - next.start;
  return (
    note.start < next.start && overlap > OVERLAP.least && overlap < OVERLAP.most
  );
}

/** A note as it is played among the others under its slur. */
function connected<Note extends SlurNote>(
  note: Note,
  run: readonly Note[],
  handover: number,
): Note {
  const leadsOn = run.some((next) => follows(next, note, run));
  const length = note.end - note.start;
  return {
    ...note,
    end: leadsOn ? note.end - Math.min(handover, length / 2) : note.end,
    instrument: run.some((before) => follows(note, before, run))
      ? legatoName(note.instrument)
      : note.instrument,
  };
}

/** Whether a note goes on from another one without an attack. */
function follows(
  note: SlurNote,
  before: SlurNote,
  run: readonly SlurNote[],
): boolean {
  const again = run.some(
    (other) => leadsTo(other, note) && other.pitch === note.pitch,
  );
  return leadsTo(before, note) && !again && holding.has(note.instrument);
}
