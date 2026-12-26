/**
 * Playing a rendered tune: the synthesizer and the clock that follows it.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { MidiBuffer, NoteTimingEvent, TuneObject } from "abcjs";
import { withSlurs } from "./legato";
import type { MeasureSpan, Passage } from "./measure-spans";
import { clicksOf, measureSpans } from "./measure-spans";
import { playedOrder, signsOf } from "./played-order";
import {
  completeSounds,
  prepareLegato,
  prepareSounds,
  SOUND_FONT_URL,
} from "./sound-store";
import type { Tone, ToneStyle } from "./tone-sound";
import { buzzerSound, recordBuzzer, ToneSound } from "./tone-sound";

/** How a tune is to be played. */
export type PlaybackSettings = {
  /** Beats per minute. */
  tempo: number;
  /** Indexes of the voices that stay silent, counting the drawn voices. */
  mutedVoices: readonly number[];
  /** How loud each drawn voice is, 1 for as loud as the tune says. */
  volumes: readonly number[];
};

/** What helps to practise - can change at any time while playing. */
export type Practice = {
  /** Whether every beat is heard as a click. */
  metronome: boolean;
  /** Whether a measure of clicks comes before the first note. */
  countIn: boolean;
  /** What is played again and again - null for the tune once. */
  passage: Passage | null;
  /** How much faster it gets every time, in beats per minute. */
  faster: number;
};

/** Practising without any help. */
export const NO_PRACTICE: Practice = {
  metronome: false,
  countIn: false,
  passage: null,
  faster: 0,
};

/** The slowest and the fastest tempo, in beats per minute. */
export const TEMPO = { least: 20, most: 400 };

/** What a playback reports while it runs. */
export type PlaybackListener = {
  /** The notes sounding now changed - empty when nothing sounds. */
  onNotes: (elements: Element[]) => void;
  /** The position moved, as a fraction of the tune from 0 to 1. */
  onProgress: (fraction: number) => void;
  /** The tune was played to its end. */
  onFinished: () => void;
  /** The passage starts again, faster than before: the new tempo. */
  onTempo: (tempo: number) => void;
};

/** What a tune is played with: instruments, or the tone of a buzzer. */
export type SoundKind = "instruments" | "tone";

/** What the playback needs of a sound. */
type Sound = Pick<MidiBuffer, "start" | "seek"> & {
  pause: () => unknown;
  stop: () => unknown;
};

/** A drawn tune with the times abcjs worked out for its notes. */
type TimedTune = {
  noteTimings?: {
    milliseconds?: number;
    measureNumber?: number;
    measureStart?: boolean;
    startCharArray?: (number | null)[];
    elements?: Element[][];
  }[];
};

/** A synthesizer with the sound it has worked out. */
type RenderedSynth = MidiBuffer & { audioBuffers?: AudioBuffer[] };

/** How far into a measure still counts as its beginning, in measures. */
const MEASURE_START = 0.1;

/** Milliseconds in a second. */
const MILLISECONDS = 1000;

/** The clicks of the metronome: hertz, and how long one is in seconds. */
const CLICK = { accent: 1600, plain: 1100, length: 0.03 };
const CLICK_STYLE: ToneStyle = { wave: "triangle", volume: 0.5 };

const SECONDS_PER_MINUTE = 60;

/** Rounding must not cut the last beat of a count-in, in beats. */
const ROUNDING = 0.01;

/** Progress reports per beat, so the position moves smoothly. */
const BEAT_SUBDIVISIONS = 4;

/**
 * Plays one tune that abcjs has drawn.
 *
 * @remarks
 * The sound is rendered ahead for a given set of settings. Changing them
 * renders it again and continues at the same position.
 */
export class ScorePlayback {
  /** Tempo the tune asks for, in beats per minute. */
  readonly naturalTempo: number;

  /** Length of the tune in beats, whatever the tempo. */
  readonly totalBeats: number;

  /** The measures in the order they are played. */
  readonly measures: readonly MeasureSpan[];

  /** The passages in the order they sound - several if signs like "D.C."
   * send the player elsewhere. */
  readonly order: readonly Passage[];
  /** The one that sounds now - -1 behind a place none of them holds. */
  private leg = 0;

  /** The share of one measure in the whole tune, 0 if that is unknown. */
  private readonly measureShare: number;

  private synth: Sound | null = null;
  /** The metronome - it always runs, but is only heard if it is wanted. */
  private clicks: ToneSound | null = null;
  /** The clicks before the first note, while they are heard. */
  private counting: ToneSound | null = null;
  private practice = NO_PRACTICE;
  private settings: PlaybackSettings | null = null;
  private timer: abcjs.TimingCallbacks | null = null;
  /** The settings the current sound was rendered for. */
  private renderedFor = "";
  private position = 0;
  private running = false;
  /** Counts the commands, so an outdated asynchronous one can give up. */
  private command = 0;

  /**
   * @param tune - the tune, already drawn by `renderAbc`
   * @param listener - told about notes, progress and the end
   */
  constructor(
    private readonly tune: TuneObject,
    private readonly listener: PlaybackListener,
    /** Semitones the sound lies above the drawn notes. */
    private readonly transpose = 0,
    private readonly sound: SoundKind = "instruments",
  ) {
    this.naturalTempo = tune.getBpm();
    tune.setTiming(this.naturalTempo);
    this.totalBeats = tune.getTotalBeats() ?? 0;
    this.measureShare =
      this.totalBeats > 0 ? tune.getBeatsPerMeasure() / this.totalBeats : 0;
    const timings = (tune as TimedTune).noteTimings ?? [];
    const total = (tune.getTotalTime() ?? 0) * MILLISECONDS;
    this.measures = measureSpans(timings, total, this.measureShare);
    this.order = playedOrder(signsOf(tune), timings, this.measures, total);
  }

  /** Sets what helps to practise, also while the tune is playing. */
  setPractice(practice: Practice): void {
    this.practice = practice;
    this.clicks?.setAudible(practice.metronome);
  }

  /**
   * Starts or continues playing, rendering the sound first if needed.
   *
   * @param settings - how to play; may differ from the last call
   * @returns whether the tune is playing now - false if another command
   *   came in while the sound was prepared
   * @throws if the browser cannot play audio or the sounds fail to load
   */
  async play(settings: PlaybackSettings): Promise<boolean> {
    const { passage } = this.practice;
    if (
      passage &&
      (this.position < passage.from || this.position >= passage.to)
    ) {
      this.seek(passage.from);
    }
    // A change while it plays goes on without counting in again.
    return this.begin(settings, this.practice.countIn && !this.running);
  }

  /**
   * Works out the sound of the whole tune without playing it.
   *
   * @param settings - how it is played
   * @returns the sound - null if there is nothing to hear
   * @throws if the sounds of the instruments fail to load
   */
  async record(settings: PlaybackSettings): Promise<AudioBuffer | null> {
    let sound: AudioBuffer | null;
    if (this.sound === "tone") {
      sound = await recordBuzzer(this.tune, settings.tempo);
    } else {
      const synth: RenderedSynth = await renderSound(
        this.tune,
        settings,
        this.transpose,
      );
      sound = synth.audioBuffers?.[0] ?? null;
    }
    const seconds = (this.totalBeats * SECONDS_PER_MINUTE) / settings.tempo;
    return sound && inOrder(sound, this.order, seconds);
  }

  /** Stops the sound and keeps the position. */
  pause(): void {
    this.command++;
    if (this.running) {
      this.timer?.pause();
      this.synth?.pause();
      this.clicks?.pause();
      this.running = false;
    }
    this.stopCounting();
  }

  /** Stops the sound and goes back to the beginning. */
  stop(): void {
    this.command++;
    this.halt();
    this.rewind();
  }

  /**
   * Jumps to a position, playing or not.
   *
   * @param fraction - the position in the tune, from 0 to 1
   */
  seek(fraction: number): void {
    const holds = ({ from, to }: Passage): boolean =>
      from <= fraction && fraction < to;
    if (!this.order[this.leg] || !holds(this.order[this.leg])) {
      this.leg = this.order.findIndex(holds);
    }
    this.position = fraction;
    this.moveTo(fraction);
    this.listener.onProgress(fraction);
  }

  /**
   * Jumps to the beginning of a measure next to the position.
   *
   * @param direction - -1 for the measure before, 1 for the one after;
   *   right behind a bar line "before" is the measure that just began
   */
  stepMeasure(direction: number): void {
    const share = this.measureShare;
    if (share > 0) {
      const at = this.position / share;
      const index =
        direction < 0
          ? Math.ceil(at - MEASURE_START) - 1
          : Math.floor(at + MEASURE_START) + 1;
      const last = Math.max(0, Math.ceil(1 / share - MEASURE_START) - 1);
      this.seek(Math.min(last, Math.max(0, index)) * share);
    }
  }

  /**
   * Where in the tune a drawn element sounds.
   *
   * @param element - something abcjs drew for a note or a rest
   * @returns the position where it sounds first, from 0 to 1 - null if it
   *   never sounds, like a bar line
   */
  positionOf(element: Element): number | null {
    const total = (this.tune.getTotalTime() ?? 0) * MILLISECONDS;
    const event = (this.tune as TimedTune).noteTimings?.find((timing) =>
      (timing.elements ?? []).flat().includes(element),
    );
    return event && total > 0
      ? Math.min(1, (event.milliseconds ?? 0) / total)
      : null;
  }

  /** Stops everything - the playback is not to be used afterwards. */
  dispose(): void {
    this.command++;
    this.halt();
    this.synth = null;
    this.clicks = null;
    this.timer = null;
  }

  /** Plays from the position on, with clicks before it if wanted. */
  private async begin(
    settings: PlaybackSettings,
    countIn: boolean,
  ): Promise<boolean> {
    const command = ++this.command;
    const key = JSON.stringify(settings);
    this.settings = settings;
    this.stopCounting();
    if (key !== this.renderedFor) {
      this.halt();
      const synth =
        this.sound === "tone"
          ? buzzerSound(this.tune, settings.tempo)
          : await renderSound(this.tune, settings, this.transpose);
      if (command === this.command) {
        this.synth = synth;
        this.clicks = this.metronomeAt(settings.tempo);
        this.clicks.setAudible(this.practice.metronome);
        this.timer = this.createTimer(settings.tempo);
        this.renderedFor = key;
        this.moveTo(this.position);
      }
    }
    if (command === this.command && !this.running) {
      await abcjs.synth.activeAudioContext().resume();
    }
    if (countIn && command === this.command) {
      await this.count(settings.tempo);
    }
    if (command === this.command && !this.running) {
      this.synth?.start();
      this.clicks?.start();
      this.timer?.start();
      this.running = true;
    }
    return command === this.command && this.running;
  }

  /** Goes on somewhere else, maybe faster. */
  private async goOn(from: number, faster: number): Promise<void> {
    const settings = this.settings;
    if (settings) {
      const tempo = Math.min(
        Math.max(TEMPO.most, settings.tempo),
        settings.tempo + faster,
      );
      this.halt();
      this.seek(from);
      if (tempo !== settings.tempo) {
        this.listener.onTempo(tempo);
      }
      try {
        await this.begin({ ...settings, tempo }, false);
      } catch {
        // The sounds are gone, e.g. the device - as if the tune was over.
        this.finish();
      }
    }
  }

  /** The clicks of a measure, and of what a pickup lacks of one. */
  private async count(tempo: number): Promise<void> {
    const beat = SECONDS_PER_MINUTE / tempo;
    const inMeasure = Math.max(1, Math.round(this.tune.getBeatsPerMeasure()));
    const [first] = this.measures;
    const pickup =
      first?.number === 0 && this.position < first.to
        ? (first.to - first.from) * this.totalBeats
        : inMeasure;
    const count = inMeasure + Math.ceil(inMeasure - pickup - ROUNDING);
    const clicks = Array.from({ length: count }, (_click, index) =>
      clickTone(index * beat, index % inMeasure === 0),
    );
    const sound = new ToneSound([clicks], count * beat, CLICK_STYLE);
    this.counting = sound;
    sound.start();
    await new Promise((resolve) =>
      window.setTimeout(resolve, count * beat * MILLISECONDS),
    );
  }

  private stopCounting(): void {
    this.counting?.stop();
    this.counting = null;
  }

  private metronomeAt(tempo: number): ToneSound {
    const duration = (this.totalBeats * SECONDS_PER_MINUTE) / tempo;
    const clicks = clicksOf(
      this.measures,
      this.totalBeats > 0 ? 1 / this.totalBeats : 1,
      this.measureShare,
    );
    return new ToneSound(
      [clicks.map(({ at, accent }) => clickTone(at * duration, accent))],
      duration,
      CLICK_STYLE,
    );
  }

  /** Silences the sound and the clock, wherever they are. */
  private halt(): void {
    this.stopCounting();
    if (this.running) {
      this.timer?.pause();
      this.synth?.stop();
      this.clicks?.stop();
      this.running = false;
    }
  }

  /** Puts sound, clock and listener back to the beginning. */
  private rewind(): void {
    this.position = 0;
    this.leg = 0;
    this.moveTo(0);
    this.listener.onNotes([]);
    this.listener.onProgress(0);
  }

  /** Moves the rendered sound and the clock, if there are any yet. */
  private moveTo(fraction: number): void {
    this.timer?.setProgress(fraction);
    this.synth?.seek(fraction);
    this.clicks?.seek(fraction);
  }

  private createTimer(tempo: number): abcjs.TimingCallbacks {
    return new abcjs.TimingCallbacks(this.tune, {
      qpm: tempo,
      beatSubdivisions: BEAT_SUBDIVISIONS,
      beatCallback: (beat, totalBeats) => this.reportBeat(beat, totalBeats),
      eventCallback: (event) => this.reportEvent(event),
    });
  }

  private reportBeat(beat: number, totalBeats: number): void {
    // The clock also reports when it is moved; only a running one counts,
    // or a seek would be answered with the (coarser) beat position.
    if (this.running && totalBeats > 0) {
      this.position = Math.min(1, beat / totalBeats);
      this.listener.onProgress(this.position);
      const passage = this.practice.passage ?? this.order[this.leg];
      const over = this.position >= (passage?.to ?? 1) - ROUNDING / totalBeats;
      if (over && (this.practice.passage || (passage?.to ?? 1) < 1)) {
        this.leave();
      }
    }
  }

  /**
   * A passage is over: it starts again, the next one follows, or the tune
   * ends - as soon as the clock is done with its report.
   */
  private leave(): void {
    const command = this.command;
    queueMicrotask(() => {
      const { passage, faster } = this.practice;
      const next = this.order[this.leg + 1];
      if (command === this.command && this.running) {
        if (passage) {
          void this.goOn(passage.from, faster);
        } else if (this.leg >= 0 && next) {
          this.leg++;
          void this.goOn(next.from, 0);
        } else {
          this.finish();
        }
      }
    });
  }

  /** A note starts - or, without an event, the tune is over. */
  private reportEvent(event: NoteTimingEvent | null): undefined {
    if (event) {
      // The note behind a jump is due in the moment of the jump.
      const total =
        (this.totalBeats * SECONDS_PER_MINUTE * MILLISECONDS) /
        (this.settings?.tempo ?? this.naturalTempo);
      const over =
        !this.practice.passage &&
        event.milliseconds / total >=
          (this.order[this.leg]?.to ?? Infinity) - ROUNDING / this.totalBeats;
      if (!over) {
        this.listener.onNotes((event.elements ?? []).flat());
      }
    } else {
      this.leave();
    }
    return undefined;
  }

  private finish(): void {
    this.halt();
    this.rewind();
    this.listener.onFinished();
  }
}

/**
 * Puts the parts of a sound one after another as they are to be heard.
 *
 * @param sound - the tune from its beginning to its end
 * @param order - the passages, in shares of the tune
 * @param seconds - how long the tune is; the sound fades out behind it
 */
function inOrder(
  sound: AudioBuffer,
  order: readonly Passage[],
  seconds: number,
): AudioBuffer {
  const parts = order.map(({ from, to }, index) => {
    const start = Math.round(from * seconds * sound.sampleRate);
    const fades = index === order.length - 1 && to >= 1;
    const end = fades
      ? sound.length
      : Math.min(sound.length, Math.round(to * seconds * sound.sampleRate));
    return { start, end };
  });
  const ordered =
    order.length > 1
      ? new AudioBuffer({
          length: parts.reduce((sum, { start, end }) => sum + end - start, 0),
          numberOfChannels: sound.numberOfChannels,
          sampleRate: sound.sampleRate,
        })
      : sound;
  for (let channel = 0; channel < sound.numberOfChannels; channel++) {
    let at = 0;
    for (const { start, end } of ordered === sound ? [] : parts) {
      const samples = sound.getChannelData(channel).subarray(start, end);
      ordered.copyToChannel(samples, channel, at);
      at += samples.length;
    }
  }
  return ordered;
}

/** A click of the metronome as a short tone. */
function clickTone(start: number, accent: boolean): Tone {
  return {
    frequency: accent ? CLICK.accent : CLICK.plain,
    start,
    end: start + CLICK.length,
  };
}

/** Loads the instrument sounds and renders the tune into an audio buffer. */
async function renderSound(
  tune: TuneObject,
  settings: PlaybackSettings,
  transpose: number,
): Promise<MidiBuffer> {
  const synth = new abcjs.synth.CreateSynth();
  const tracks = tune.setUpAudio({
    voicesOff: [...settings.mutedVoices],
    midiTranspose: transpose,
  });
  await prepareSounds(tracks);
  const measure = tune.millisecondsPerMeasure(settings.tempo);
  const { num = 1, den = 1 } = tune.getMeterFraction();
  const whole = (measure / MILLISECONDS) * (den / num);
  await synth.init({
    visualObj: tune,
    millisecondsPerMeasure: measure,
    options: {
      soundFontUrl: SOUND_FONT_URL,
      voicesOff: [...settings.mutedVoices],
      midiTranspose: transpose,
      sequenceCallback: (tracks) => {
        // The tracks come in the order of the voices, then the chords.
        settings.volumes.forEach((volume, voice) =>
          tracks[voice]?.forEach((note) => {
            note.volume = Math.round(note.volume * volume);
          }),
        );
        // abcjs goes on with the lists it handed over, not with new ones.
        for (const track of tracks) {
          track.splice(0, track.length, ...withSlurs(track, whole));
          prepareLegato(track);
        }
        return tracks;
      },
    },
  });
  await synth.prime();
  void completeSounds(tracks);
  return synth;
}
