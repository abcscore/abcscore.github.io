/**
 * Playing a tune the way the simulated brass group performs it, and telling
 * the screen who is blowing at every moment.
 *
 * @module
 */
import * as abcjs from "abcjs";
import type { NoteMapTrackItem, TuneObject } from "abcjs";
import { Ambience } from "./ambience";
import type {
  Conditions,
  Flaw,
  PlayedNote,
  Weather,
  Incident,
} from "./performance";
import {
  BURIED_FOR,
  forecast,
  frostAt,
  FROZEN_FOR,
  PLOP_CLOG,
  PLOP_FLIGHT,
  BOO_BELOW,
  rainAt,
  rainfall,
  tubaFill,
  fillTime,
  SIP_FOR,
  TUMBLE_FOR,
  snowAt,
  gustStrength,
  HAT_GONE,
  perform,
  SHEET_GONE,
} from "./performance";
import { seededRandom } from "./seeded-random";

/** How a performance is to be played. */
export type SimulatorSettings = {
  /** Speed relative to the tempo of the tune, 1 being as written. */
  tempoFactor: number;
  conditions: Conditions;
  /** Decides which mishaps happen - same seed, same performance. */
  seed: number;
};

/** What one player does at a moment. */
export type VoiceFrame = {
  sounding: boolean;
  flaw: Flaw;
  /** Rain water is shooting out of the instrument right now. */
  spouting: boolean;
  /** The fountain out of the tuba next door has come down on the player. */
  drenched: boolean;
  /** How full of rain water the instrument is, from 0 to 1. */
  fill: number;
  /** The wind has taken the sheet of music off the stand. */
  sheetless: boolean;
  /** The wind has taken the hat. */
  hatless: boolean;
  /** The player is frozen into a block of ice. */
  frozen: boolean;
  /** Snow sits in the bell of the tuba and muffles it. */
  clogged: boolean;
  /** The tuba is blowing that snow out as a ball right now. */
  plopping: boolean;
  /** A snowball out of the tuba is hitting the player. */
  snowballed: boolean;
  /** The snow of a stall roof has come down on the player. */
  buried: boolean;
  /** The player is having a sip of mulled wine. */
  sipping: boolean;
  /** The player has had too much and lies in the snow. */
  tumbled: boolean;
};

/** The state of the performance at a moment. */
export type Frame = {
  /** Position in the tune, from 0 to 1. */
  progress: number;
  /** How hard the wind blows right now, from 0 to 1 - null while silent. */
  gust: number | null;
  /** How iced over the players are, from 0 to 1 - null before a tune. */
  frost: number | null;
  /** How deep the fresh snow lies, from 0 to 1 - null before a tune. */
  snow: number | null;
  /** How soaked everything is by the rain, from 0 to 1 - null before. */
  rain: number | null;
  /** One entry per voice, from the top voice down. */
  voices: VoiceFrame[];
};

/**
 * How long the group has stood in the weather - kept outside a playback,
 * so snow and ice stay when another tune or line-up follows.
 */
export type Standing = {
  /** How often a tune was played through since the last stop. */
  laps: number;
  /** Share of a tune the group had stood before the current playback. */
  before: number;
};

/** What a simulator playback reports while it runs. */
export type SimulatorListener = {
  /** Called for every animation frame while playing, and when it stops. */
  onFrame: (frame: Frame) => void;
  /** The tune was played to its end. */
  onFinished: () => void;
};

/** A played note with its times in seconds. */
type TimedNote = { start: number; end: number; flaw: Flaw };

const MILLISECONDS = 1000;
/** How long the water keeps shooting out of the tuba, in seconds. */
const SPOUT_SECONDS = 1.9;
/** How long the players around the tuba stay dripping wet after it. */
const DRENCHED_SECONDS = 5;
/** A splash this late is not worth making any more, in seconds. */
const SPLASH_TOLERANCE = 0.3;

/** How long one sound fades into the next when the settings change. */
const CROSSFADE_SECONDS = 0.15;
/** How long a new sound may wait for an entrance to take over at. */
const ENTRANCE_WAIT_SECONDS = 0.6;
/** How long the sounds cross right before such an entrance. */
const ENTRANCE_FADE_SECONDS = 0.03;
/** How long before its moment the change of sounds is arranged. */
const TAKE_OVER_AHEAD = 0.08;
/** How fast a voice fades when a snowball silences it, in seconds. */
const GAIN_SMOOTHING = 0.03;
/** How long the snowball takes to leave the tuba and the stage, in seconds. */
const PLOP_SECONDS = 1.1;
/** How long a snowball falls, bursts and melts on a head, in seconds. */
const HIT_SECONDS = 2.9;
/** Share of the wind that is heard even in a lull. */
const WIND_FLOOR = 0.2;
/** How much of the wind is heard while nobody plays: a steady breeze. */
const IDLE_WIND = 0.5;

/** What abcjs calls the sound of a drum part. */
const DRUMS_SOUND = "percussion";

/** A rendered performance, ready to be played. */
type Rendering = {
  /** The sound of each voice by itself, so one can fall silent alone. */
  buffers: AudioBuffer[];
  notes: TimedNote[][];
  /** Length of the performance in seconds. */
  duration: number;
  /** Seconds per whole note. */
  scale: number;
  gustPhase: number;
  wind: number;
  /** When the tuba spouts, in seconds. */
  spouts: number[];
  /** How long the rain takes to fill the tuba, in seconds - 0 if dry. */
  filling: number;
  /** When the wind takes the sheet of each voice, in seconds. */
  sheets: number[][];
  /** When the wind takes the hat of each voice, in seconds. */
  hats: number[][];
  /** When each voice freezes into a block of ice, in seconds. */
  freezes: number[][];
  /** When a block of ice bursts, in seconds and in order. */
  thaws: number[];
  /** When the tuba blows its snow out, in seconds. */
  plops: number[];
  /** When a snowball hits each voice, in seconds. */
  hits: number[][];
  /** When the snow of a roof comes down on each voice, in seconds. */
  avalanches: number[][];
  /** When snow lands with a thump, in seconds and in order. */
  thumps: number[];
  /** When each voice stops for a sip, in seconds. */
  sips: number[][];
  /** When each voice falls over drunk, in seconds. */
  tumbles: number[][];
  conditions: Conditions;
};

/** One voice of a sound that is playing, behind its fader. */
type Sounding = { source: AudioBufferSourceNode; fader: GainNode };

/** Plays one tune as a simulated performance. */
export class SimulatorPlayback {
  /** Whether the text held a tune that can be played. */
  readonly playable: boolean;
  /** Length of the tune at its own tempo, in seconds. */
  readonly naturalDuration: number;

  private readonly tune: TuneObject | null;
  private rendering: Rendering | null = null;
  private ambience: Ambience | null = null;
  /** The sound that is playing right now, each voice behind its fader. */
  private sources: Sounding[] = [];
  /** The sound before, while it fades out. */
  private retiring: Sounding[] = [];
  /** A newly rendered sound that waits for its moment to take over. */
  private waiting: Rendering | null = null;
  /** That moment, in seconds of the sound that is playing. */
  private entrance = 0;
  /** When the last change of sounds is through, on the audio clock. */
  private settledAt = 0;
  /** The loudness of each voice - a snowball can turn one down. */
  private gains: GainNode[] = [];
  /** Index of the next spout that has not splashed yet. */
  private nextSpout = 0;
  /** Index of the next block of ice that has not burst yet. */
  private nextThaw = 0;
  /** Indexes of the next snowball and the next thump not yet heard. */
  private nextPlop = 0;
  private nextThump = 0;
  /** The settings the current sound was rendered for. */
  private renderedFor = "";
  private position = 0;
  private startedAt = 0;
  private running = false;
  private frameRequest = 0;
  /** Counts the commands, so an outdated asynchronous one can give up. */
  private command = 0;

  /**
   * @param abc - the ABC text of the tune, with the instruments set
   * @param tubaVoice - index of the voice with the tuba, or -1 without one
   * @param listener - told about every frame and the end
   * @param silent - indexes of the voices nobody plays
   * @param standing - how long the group has stood in the weather already
   */
  constructor(
    abc: string,
    private readonly tubaVoice: number,
    private readonly listener: SimulatorListener,
    private readonly silent: readonly number[] = [],
    private readonly standing: Standing = { laps: 0, before: 0 },
  ) {
    const [tune] = abcjs.parseOnly(abc);
    this.tune = tune && tune.lines.length > 0 ? tune : null;
    this.playable = this.tune !== null;
    this.naturalDuration = this.tune
      ? this.tune.setUpAudio({}).totalDuration * secondsPerWhole(this.tune, 1)
      : 0;
  }

  /**
   * Starts or continues the performance, rendering the sound first if the
   * settings changed.
   *
   * @param settings - how to play
   * @returns whether the group is playing now - false if another command
   *   came in while the sound was prepared
   * @throws if the browser cannot play audio or the sounds fail to load
   */
  async play(settings: SimulatorSettings): Promise<boolean> {
    const command = ++this.command;
    const key = JSON.stringify(settings);
    if (this.tune && key !== this.renderedFor) {
      // What sounds goes on until the new sound is ready to take over.
      const rendering = await renderPerformance(
        this.tune,
        settings,
        this.tubaVoice,
        this.silent,
      );
      if (command === this.command) {
        if (this.running) {
          this.queue(rendering);
        } else {
          this.waiting = null;
          this.rendering = rendering;
        }
        this.renderedFor = key;
      }
    }
    if (command === this.command && !this.running && this.rendering) {
      await abcjs.synth.activeAudioContext().resume();
    }
    if (command === this.command && !this.running && this.rendering) {
      const context = abcjs.synth.activeAudioContext();
      const offset = this.position * this.rendering.duration;
      this.sound(offset);
      this.startedAt = context.currentTime - offset;
      this.ambience ??= new Ambience(context, context.destination);
      this.skipSpouts(offset);
      this.running = true;
      this.tick();
    }
    return command === this.command && this.running;
  }

  /** Stops the sound and keeps the position. */
  pause(): void {
    this.command++;
    this.halt();
    this.listener.onFrame({ ...this.frameAt(-1), progress: this.position });
  }

  /** Stops the sound and goes back to the beginning. */
  stop(): void {
    this.command++;
    this.halt();
    this.position = 0;
    this.standing.laps = 0;
    this.standing.before = 0;
    this.listener.onFrame(this.frameAt(-1));
  }

  /**
   * Jumps to a position, playing or not.
   *
   * @param fraction - the position in the tune, from 0 to 1
   */
  seek(fraction: number): void {
    this.position = fraction;
    this.adoptWaiting();
    if (this.running && this.rendering) {
      const offset = fraction * this.rendering.duration;
      this.sound(offset);
      this.startedAt = abcjs.synth.activeAudioContext().currentTime - offset;
      this.skipSpouts(offset);
    } else {
      this.listener.onFrame({ ...this.frameAt(-1), progress: fraction });
    }
  }

  /**
   * A snowball lands on a player: a thump, a noise that fits the place,
   * and the voice falls silent for a while.
   *
   * @param voice - index of the voice of the player
   * @param noise - what is heard besides the thump
   * @param mute - how long the voice stays silent, in seconds
   */
  pelt(voice: number, noise: "plop" | "squeak" | "none", mute: number): void {
    this.hush(voice, mute);
    this.ambience?.thump();
    switch (noise) {
      case "plop":
        this.ambience?.plop();
        break;
      case "squeak":
        this.ambience?.squeak();
        break;
      default:
    }
  }

  /**
   * Lets one voice fall silent for a while.
   *
   * @param voice - index of the voice
   * @param seconds - how long it stays silent
   */
  hush(voice: number, seconds: number): void {
    const gain = this.gains[voice];
    if (gain && seconds > 0) {
      const now = gain.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, GAIN_SMOOTHING);
      gain.gain.setTargetAtTime(1, now + seconds, GAIN_SMOOTHING);
    }
  }

  /** Stops everything - the playback is not to be used afterwards. */
  dispose(): void {
    this.command++;
    this.halt();
    // Nobody plays any more, but the snow that fell stays for the next one.
    if (this.rendering) {
      const stood = this.weathered(-1);
      this.listener.onFrame(this.frameAt(-1));
      this.standing.before = stood;
    }
    this.rendering = null;
    this.waiting = null;
    this.ambience?.silence();
  }

  /**
   * Lets wind and rain be heard while nobody plays - a playing group
   * brings its own weather along.
   *
   * @remarks
   * Browsers only let a page sound after the user has clicked or typed
   * somewhere on it: call this no earlier.
   *
   * @param conditions - the weather
   */
  weather(conditions: Conditions): void {
    if (!this.running) {
      const context = abcjs.synth.activeAudioContext();
      context.resume().catch(() => undefined);
      this.ambience ??= new Ambience(context, context.destination);
      this.ambience.setWind(conditions.wind * IDLE_WIND);
      this.ambience.setRain(rainfall(conditions));
    }
  }

  /**
   * Lets the audience say what it thinks: applause, or boos.
   *
   * @param liking - how much they liked it, from 0 to 1
   */
  applaud(liking: number): void {
    if (liking < BOO_BELOW) {
      this.ambience?.boo();
    } else {
      this.ambience?.applause(liking);
    }
  }

  /**
   * How long the group has stood in the weather, as a share of a tune:
   * what it had before, plus this tune so far - while silent as far as it
   * got - and after a first round as long as it gets.
   */
  private weathered(seconds: number): number {
    const duration = this.rendering?.duration ?? 0;
    const playing = duration > 0 ? Math.max(0, seconds) / duration : 0;
    const stood = seconds >= 0 ? playing : this.position;
    return this.standing.laps > 0
      ? 1
      : Math.min(1, this.standing.before + stood);
  }

  /** Silences the sound and remembers where it was. */
  private halt(): void {
    if (this.running) {
      const duration = this.rendering?.duration ?? 0;
      this.position = duration > 0 ? this.elapsed() / duration : 0;
      this.adoptWaiting();
      this.mute();
      this.running = false;
      cancelAnimationFrame(this.frameRequest);
      // The weather goes on when the players stop.
      if (this.rendering) {
        this.weather(this.rendering.conditions);
      }
    }
  }

  /**
   * A newly rendered sound waits for its moment to take over from the one
   * that is playing: the next entrance of as many voices as possible, where
   * the change is hidden behind the new notes.
   */
  private queue(rendering: Rendering): void {
    const seconds = this.elapsed();
    // A sound that was waiting already has its moment - it stays.
    if (!this.waiting || this.entrance <= seconds) {
      this.entrance = entranceAfter(this.rendering?.notes ?? [], seconds);
    }
    this.waiting = rendering;
  }

  /** The waiting sound becomes the current one without being heard yet. */
  private adoptWaiting(): void {
    if (this.waiting) {
      this.rendering = this.waiting;
      this.waiting = null;
    }
  }

  /** Lets the waiting sound take over once its entrance is about to come. */
  private takeOverIfDue(): void {
    const context = abcjs.synth.activeAudioContext();
    const now = context.currentTime;
    const seconds = this.elapsed();
    const before = this.rendering?.duration ?? 0;
    if (
      this.waiting &&
      now >= this.settledAt &&
      this.entrance - seconds <= TAKE_OVER_AHEAD
    ) {
      // Without an entrance in reach the sounds cross over a longer fade.
      const hidden = this.entrance > seconds;
      const fade = hidden ? ENTRANCE_FADE_SECONDS : CROSSFADE_SECONDS;
      const at = Math.max(seconds, this.entrance);
      const begin = hidden ? Math.max(now, now + (at - seconds) - fade) : now;
      // The same place in the tune, in the time of the new sound.
      const place =
        (before > 0 ? at / before : 0) * this.waiting.duration -
        (now + (at - seconds) - begin);
      const offset = Math.max(0, place);
      this.adoptWaiting();
      this.sound(offset, fade, begin);
      this.startedAt = begin - offset;
      this.settledAt = begin + fade;
      this.skipSpouts(offset);
    }
  }

  /**
   * Starts the rendered sound at a time in seconds.
   *
   * @param offset - where in the sound to start
   * @param fade - how long the sound before fades into this one, in
   *   seconds - 0 cuts it off
   * @param begin - when to start, on the clock of the audio context - now
   *   if left out
   */
  private sound(offset: number, fade = 0, begin?: number): void {
    const context = abcjs.synth.activeAudioContext();
    const from = begin ?? context.currentTime;
    if (fade > 0) {
      this.sources.forEach((playing) => {
        const { source, fader } = playing;
        fader.gain.cancelScheduledValues(from);
        fader.gain.setValueAtTime(1, from);
        fader.gain.linearRampToValueAtTime(0, from + fade);
        source.stop(from + fade);
        source.onended = () => {
          source.disconnect();
          fader.disconnect();
          this.retiring = this.retiring.filter((other) => other !== playing);
        };
      });
      this.retiring.push(...this.sources);
      this.sources = [];
    } else {
      this.mute();
    }
    // All voices start in the same instant, so they stay together.
    this.sources = (this.rendering?.buffers ?? []).map((buffer, voice) => {
      const source = context.createBufferSource();
      const fader = context.createGain();
      source.buffer = buffer;
      this.gains[voice] ??= context.createGain();
      this.gains[voice].connect(context.destination);
      if (fade > 0) {
        fader.gain.setValueAtTime(0, context.currentTime);
        fader.gain.setValueAtTime(0, from);
        fader.gain.linearRampToValueAtTime(1, from + fade);
      }
      source.connect(fader);
      fader.connect(this.gains[voice]);
      source.start(from, offset);
      return { source, fader };
    });
  }

  /** Cuts off everything that sounds, a sound that is fading out too. */
  private mute(): void {
    [...this.sources, ...this.retiring].forEach(({ source, fader }) => {
      source.onended = null;
      source.stop();
      source.disconnect();
      fader.disconnect();
    });
    this.sources = [];
    this.retiring = [];
  }

  private elapsed(): number {
    return abcjs.synth.activeAudioContext().currentTime - this.startedAt;
  }

  /** Reports the current moment and asks for the next frame. */
  private tick(): void {
    if (this.running && this.rendering) {
      this.takeOverIfDue();
      const seconds = this.elapsed();
      if (seconds >= this.rendering.duration) {
        // A sound that is still being prepared for this round comes too late.
        this.command++;
        this.halt();
        this.position = 0;
        // Snow and ice stay when the tune starts over.
        this.standing.laps++;
        this.listener.onFrame(this.frameAt(-1));
        this.listener.onFinished();
      } else {
        this.soundWeather(this.rendering, seconds);
        this.listener.onFrame(this.frameAt(seconds));
        this.frameRequest = requestAnimationFrame(() => this.tick());
      }
    }
  }

  /** Who sounds at a time in seconds - nobody for a negative time. */
  private frameAt(seconds: number): Frame {
    const rendering = this.rendering;
    const duration = rendering?.duration ?? 0;
    const spouting =
      rendering?.spouts.some(
        (time) => time <= seconds && seconds < time + SPOUT_SECONDS,
      ) ?? false;
    const scale = rendering?.scale ?? 0;
    /** Whether one of the moments began less than a while ago. */
    const lasting = (times: number[] | undefined, length: number): boolean =>
      times?.some((time) => time <= seconds && seconds < time + length) ??
      false;
    const gone = (times: number[] | undefined, wholeNotes: number): boolean =>
      lasting(times, wholeNotes * scale);
    const tuba = (voice: number): boolean => voice === this.tubaVoice;
    const progress = duration > 0 ? Math.max(0, seconds) / duration : 0;
    const weathered = this.weathered(seconds);
    // A paused tuba keeps the water it had caught by then.
    const filledAt = seconds >= 0 ? seconds : this.position * duration;
    return {
      progress,
      gust:
        rendering && seconds >= 0
          ? rendering.wind *
            gustStrength(seconds / rendering.scale, rendering.gustPhase)
          : null,
      frost: rendering
        ? frostAt(rendering.conditions.temperature, weathered)
        : null,
      snow: rendering ? snowAt(rendering.conditions, weathered) : null,
      rain: rendering ? rainAt(rendering.conditions, weathered) : null,
      voices: (rendering?.notes ?? []).map((track, voice) => {
        const note = track.find(
          (candidate) => candidate.start <= seconds && seconds < candidate.end,
        );
        return {
          sounding: note !== undefined,
          flaw: note?.flaw ?? "none",
          spouting: spouting && voice === this.tubaVoice,
          // The fountain is high enough to come down on the neighbours too.
          drenched:
            this.tubaVoice >= 0 &&
            Math.abs(voice - this.tubaVoice) <= 1 &&
            lasting(rendering?.spouts, DRENCHED_SECONDS),
          fill:
            rendering && tuba(voice)
              ? tubaFill(rendering.spouts, filledAt, rendering.filling)
              : 0,
          sheetless: gone(rendering?.sheets[voice], SHEET_GONE),
          hatless: gone(rendering?.hats[voice], HAT_GONE),
          frozen: gone(rendering?.freezes[voice], FROZEN_FOR),
          clogged:
            tuba(voice) &&
            (rendering?.plops.some(
              (time) => time - PLOP_CLOG * scale <= seconds && seconds < time,
            ) ??
              false),
          plopping: tuba(voice) && lasting(rendering?.plops, PLOP_SECONDS),
          snowballed: lasting(rendering?.hits[voice], HIT_SECONDS),
          buried: gone(rendering?.avalanches[voice], BURIED_FOR),
          sipping: gone(rendering?.sips[voice], SIP_FOR),
          tumbled: gone(rendering?.tumbles[voice], TUMBLE_FOR),
        };
      }),
    };
  }

  /** Lets the wind follow its gusts and makes the noises that are due. */
  private soundWeather(rendering: Rendering, seconds: number): void {
    const gust = gustStrength(seconds / rendering.scale, rendering.gustPhase);
    this.ambience?.setWind(
      rendering.wind * (WIND_FLOOR + (1 - WIND_FLOOR) * gust),
    );
    this.ambience?.setRain(rainfall(rendering.conditions));
    this.nextSpout = soundDue(rendering.spouts, this.nextSpout, seconds, () =>
      this.ambience?.splash(),
    );
    this.nextThaw = soundDue(rendering.thaws, this.nextThaw, seconds, () =>
      this.ambience?.crack(),
    );
    this.nextPlop = soundDue(rendering.plops, this.nextPlop, seconds, () =>
      this.ambience?.plop(),
    );
    this.nextThump = soundDue(rendering.thumps, this.nextThump, seconds, () =>
      this.ambience?.thump(),
    );
  }

  /** Forgets the spouts and thaws before a time, so only later ones sound. */
  private skipSpouts(seconds: number): void {
    this.nextSpout = firstFrom(this.rendering?.spouts ?? [], seconds);
    this.nextThaw = firstFrom(this.rendering?.thaws ?? [], seconds);
    this.nextPlop = firstFrom(this.rendering?.plops ?? [], seconds);
    this.nextThump = firstFrom(this.rendering?.thumps ?? [], seconds);
  }
}

/**
 * Finds the moment for a new sound to take over: where the most voices
 * come in with a new note within the next moments.
 *
 * @param notes - the notes of each voice, in seconds
 * @param seconds - the current time
 * @returns the time of that entrance - the current time if nobody comes in
 *   soon enough
 */
function entranceAfter(
  notes: readonly (readonly { start: number }[])[],
  seconds: number,
): number {
  const voicesAt = new Map<number, number>();
  notes.forEach((track) =>
    track
      .filter(
        (note) =>
          note.start > seconds && note.start <= seconds + ENTRANCE_WAIT_SECONDS,
      )
      .forEach((note) => {
        const moment = Math.round(note.start * MILLISECONDS);
        voicesAt.set(moment, (voicesAt.get(moment) ?? 0) + 1);
      }),
  );
  let best = seconds;
  let most = 0;
  [...voicesAt.entries()]
    .sort(([first], [second]) => first - second)
    .forEach(([moment, voices]) => {
      if (voices > most) {
        most = voices;
        best = moment / MILLISECONDS;
      }
    });
  return best;
}

/**
 * Makes the sound of every moment that has come since the last look.
 *
 * @param times - the moments in seconds, in order
 * @param next - index of the first moment that has not sounded yet
 * @param seconds - the current time
 * @param sound - makes the sound - left out for a moment long past
 * @returns the index of the first moment still to come
 */
function soundDue(
  times: readonly number[],
  next: number,
  seconds: number,
  sound: () => void,
): number {
  let index = next;
  while (index < times.length && times[index] <= seconds) {
    if (seconds - times[index] < SPLASH_TOLERANCE) {
      sound();
    }
    index++;
  }
  return index;
}

/** Index of the first moment at or after a time - the length if none. */
function firstFrom(times: readonly number[], seconds: number): number {
  const next = times.findIndex((time) => time >= seconds);
  return next === -1 ? times.length : next;
}

/** Loads the sounds and renders the performance into an audio buffer. */
async function renderPerformance(
  tune: TuneObject,
  settings: SimulatorSettings,
  tubaVoice: number,
  silent: readonly number[],
): Promise<Rendering> {
  const scale = secondsPerWhole(tune, settings.tempoFactor);
  let played: PlayedNote<NoteMapTrackItem>[][] = [];
  let written = 0;
  let weather: Weather | null = null;
  let performed = false;
  /**
   * Renders the sound of one voice alone. The first call also decides the
   * performance: abcjs hands over the notes of the score there.
   */
  const voiceAlone = async (voice: number): Promise<AudioBuffer> => {
    const synth = new abcjs.synth.CreateSynth();
    await synth.init({
      visualObj: tune,
      millisecondsPerMeasure: tune.millisecondsPerMeasure(
        tune.getBpm() * settings.tempoFactor,
      ),
      options: {
        sequenceCallback: (tracks) => {
          if (!performed) {
            performed = true;
            decide(tracks);
          }
          tracks.forEach((track, index) => {
            track.length = 0;
            if (index === voice) {
              track.push(...(played[index] ?? []));
            }
          });
          return tracks;
        },
      },
    });
    await synth.prime();
    return synth.getAudioBuffer() as AudioBuffer;
  };
  const decide = (tracks: NoteMapTrackItem[][]): void => {
    written = Math.max(0, ...tracks.flat().map((note) => note.end));
    const random = seededRandom(settings.seed);
    weather = forecast(
      settings.conditions,
      written,
      tubaVoice,
      random,
      tracks.length,
    );
    const drumVoices = tracks.flatMap((track, index) =>
      track.some((note) => note.instrument === DRUMS_SOUND) ? [index] : [],
    );
    played = perform(
      tracks,
      settings.conditions,
      random,
      weather,
      drumVoices,
    ).map((track, index) => (silent.includes(index) ? [] : track));
  };
  const first = await voiceAlone(0);
  const others = await Promise.all(
    played.slice(1).map((_, index) => voiceAlone(index + 1)),
  );
  const freezes = lossTimes(
    (weather as Weather | null)?.freezes,
    played.length,
    scale,
  );
  const hits = lossTimes(
    (weather as Weather | null)?.plops.map((plop) => ({
      voice: plop.voice,
      time: plop.time + PLOP_FLIGHT,
    })),
    played.length,
    scale,
  );
  const avalanches = lossTimes(
    (weather as Weather | null)?.avalanches,
    played.length,
    scale,
  );
  const tumbles = lossTimes(
    (weather as Weather | null)?.tumbles,
    played.length,
    scale,
  );
  return {
    hits,
    avalanches,
    tumbles,
    sips: lossTimes((weather as Weather | null)?.sips, played.length, scale),
    thumps: [...hits.flat(), ...avalanches.flat(), ...tumbles.flat()].sort(
      (first, second) => first - second,
    ),
    plops: (played[tubaVoice] ?? [])
      .filter((note) => note.flaw === "plop")
      .map((note) => note.start * scale),
    freezes,
    thaws: freezes
      .flat()
      .map((time) => time + FROZEN_FOR * scale)
      .filter((time) => time < written * scale)
      .sort((first, second) => first - second),
    conditions: settings.conditions,
    buffers: [first, ...others],
    scale,
    gustPhase: (weather as Weather | null)?.gustPhase ?? 0,
    wind: settings.conditions.wind,
    sheets: lossTimes(
      (weather as Weather | null)?.sheets,
      played.length,
      scale,
    ),
    hats: lossTimes((weather as Weather | null)?.hats, played.length, scale),
    spouts: (played[tubaVoice] ?? [])
      .filter((note) => note.flaw === "spout")
      .map((note) => note.start * scale),
    filling: fillTime(settings.conditions) * scale,
    duration: written * scale,
    notes: played.map((track) =>
      track.map((note) => ({
        start: note.start * scale,
        end: note.end * scale,
        flaw: note.flaw,
      })),
    ),
  };
}

/** When something happens to each voice, in seconds. */
function lossTimes(
  losses: readonly Incident[] | undefined,
  voices: number,
  scale: number,
): number[][] {
  return Array.from({ length: voices }, (_, voice) =>
    (losses ?? [])
      .filter((loss) => loss.voice === voice)
      .map((loss) => loss.time * scale),
  );
}

/** How long a whole note takes at a tempo relative to the tune's own. */
function secondsPerWhole(tune: TuneObject, tempoFactor: number): number {
  const meter = tune.getMeterFraction();
  const measure = meter.den ? meter.num / meter.den : 1;
  const milliseconds = tune.millisecondsPerMeasure(tune.getBpm() * tempoFactor);
  return milliseconds / MILLISECONDS / measure;
}
