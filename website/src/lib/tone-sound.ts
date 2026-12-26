/**
 * Bare tones, one at a time in every voice: the square wave of a buzzer or
 * an old phone for ringtones, and the clicks of the metronome.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { TuneObject } from "abcjs";

/** A tone with its place in the tune, in seconds. */
export type Tone = { frequency: number; start: number; end: number };

/** How the tones are made. */
export type ToneStyle = {
  wave: OscillatorType;
  /** How loud a voice is, from 0 to 1. */
  volume: number;
};

/** Tones on their way to the speaker. */
type Playing = { wave: OscillatorNode; volume: GainNode };

/** The tone the others are counted from: a' as a MIDI number and in hertz. */
const CONCERT_PITCH = { midi: 69, hertz: 440 };

/** Half steps in an octave. */
const OCTAVE = 12;

const SECONDS_PER_MINUTE = 60;

/** A buzzer - quiet, as a square wave sounds piercing. */
const BUZZER: ToneStyle = { wave: "square", volume: 0.12 };

/** How loud all waves together get at most, so that nothing is clipped. */
const TOTAL_VOLUME = 0.6;

/**
 * The silence at the end of a tone, or the same tone twice would sound as
 * one: a share of its length, at most some seconds.
 */
const GAP = { share: 0.1, most: 0.03 };

/** How long the wave takes to come and go without a click, in seconds. */
const RAMP = 0.002;

/** How far ahead the first tone is scheduled, in seconds. */
const LEAD = 0.02;

/** Samples a second in a file. */
const SAMPLE_RATE = 44_100;

/** Plays tones that are known in advance. */
export class ToneSound {
  private playing: Playing[] = [];
  /** What all voices go through, to be switched off while they go on. */
  private output: GainNode | null = null;
  private audible = true;
  private startedAt = 0;
  /** Where to start, in seconds from the beginning. */
  private offset = 0;

  /**
   * @param voices - the tones of every voice
   * @param duration - how long all of it is, in seconds
   * @param style - how the tones are made
   */
  constructor(
    private readonly voices: readonly (readonly Tone[])[],
    private readonly duration: number,
    private readonly style: ToneStyle,
  ) {}

  /** Starts at the position that was last left or sought. */
  start(): void {
    const context = abcjs.synth.activeAudioContext();
    this.silence();
    this.output = context.createGain();
    this.output.gain.value = Number(this.audible);
    this.output.connect(context.destination);
    const now = context.currentTime + LEAD;
    this.playing = startVoices(
      this.output,
      this.voices,
      this.style,
      now,
      this.offset,
    );
    this.startedAt = now;
  }

  /** Switches the sound on or off without losing its place. */
  setAudible(audible: boolean): void {
    this.audible = audible;
    if (this.output) {
      this.output.gain.value = Number(audible);
    }
  }

  /** Stops and keeps the position. */
  pause(): void {
    if (this.playing.length > 0) {
      const { currentTime } = abcjs.synth.activeAudioContext();
      this.offset += Math.max(0, currentTime - this.startedAt);
      this.silence();
    }
  }

  /** Stops and goes back to the beginning. */
  stop(): void {
    this.silence();
    this.offset = 0;
  }

  /**
   * Jumps to a position, playing or not.
   *
   * @param fraction - the position in the tune, from 0 to 1
   */
  seek(fraction: number): void {
    this.offset = fraction * this.duration;
    if (this.playing.length > 0) {
      this.start();
    }
  }

  private silence(): void {
    for (const { wave, volume } of this.playing) {
      wave.stop();
      volume.disconnect();
    }
    this.playing = [];
    this.output?.disconnect();
    this.output = null;
  }
}

/**
 * The sound of a ringtone.
 *
 * @param tune - the tune, drawn or only read
 * @param tempo - beats per minute
 * @returns the notes of the tune as a buzzer plays them
 */
export function buzzerSound(tune: TuneObject, tempo: number): ToneSound {
  const { voices, duration } = tonesAt(tune, tempo);
  return new ToneSound(voices, duration, BUZZER);
}

/**
 * Works out the sound of a ringtone without playing it, for a file.
 *
 * @param tune - the tune, drawn or only read
 * @param tempo - beats per minute
 */
export async function recordBuzzer(
  tune: TuneObject,
  tempo: number,
): Promise<AudioBuffer> {
  const { voices, duration } = tonesAt(tune, tempo);
  const context = new OfflineAudioContext(
    1,
    Math.ceil((duration + LEAD) * SAMPLE_RATE),
    SAMPLE_RATE,
  );
  startVoices(context.destination, voices, BUZZER, 0, 0);
  return context.startRendering();
}

/**
 * The tones of a tune.
 *
 * @param tune - the tune, one note at a time in every voice
 * @param whole - the length of a whole note in seconds
 * @returns for every voice with notes its tones, each ending a little early
 */
export function tonesOf(tune: TuneObject, whole: number): Tone[][] {
  return tune
    .setUpAudio({ chordsOff: true })
    .tracks.map((track) =>
      track.flatMap((event) => {
        const tones: Tone[] = [];
        if (event.cmd === "note") {
          const length = event.duration * whole;
          const start = event.start * whole;
          tones.push({
            frequency:
              CONCERT_PITCH.hertz *
              2 ** ((event.pitch - CONCERT_PITCH.midi) / OCTAVE),
            start,
            end: start + length - Math.min(GAP.most, length * GAP.share),
          });
        }
        return tones;
      }),
    )
    .filter((tones) => tones.length > 0);
}

/** The tones of a tune at a tempo, and how long it is. */
function tonesAt(
  tune: TuneObject,
  tempo: number,
): { voices: Tone[][]; duration: number } {
  const beat = SECONDS_PER_MINUTE / tempo;
  return {
    voices: tonesOf(tune, beat / (tune.getBeatLength() || 1)),
    duration: (tune.getTotalBeats() ?? 0) * beat,
  };
}

/**
 * Schedules what is left of all voices.
 *
 * @param output - what they go to
 * @param voices - their tones
 * @param style - how the tones are made
 * @param now - the time of the context to start at
 * @param offset - where in the tune that is, in seconds
 */
function startVoices(
  output: AudioNode,
  voices: readonly (readonly Tone[])[],
  style: ToneStyle,
  now: number,
  offset: number,
): Playing[] {
  const { context } = output;
  const loudness = Math.min(style.volume, TOTAL_VOLUME / voices.length);
  return voices.map((tones) => {
    const wave = context.createOscillator();
    const volume = context.createGain();
    wave.type = style.wave;
    volume.gain.setValueAtTime(0, context.currentTime);
    for (const tone of tones.filter(({ end }) => end > offset)) {
      const start = now + Math.max(0, tone.start - offset);
      const end = now + tone.end - offset;
      const rise = Math.min(RAMP, (end - start) / 2);
      wave.frequency.setValueAtTime(tone.frequency, start);
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(loudness, start + rise);
      volume.gain.setValueAtTime(loudness, end - rise);
      volume.gain.linearRampToValueAtTime(0, end);
    }
    wave.connect(volume).connect(output);
    wave.start();
    return { wave, volume };
  });
}
