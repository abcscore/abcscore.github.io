/**
 * The sounds around the group: wind and rain, water or snow leaving a tuba,
 * bursting ice and snow coming down.
 * Made on the spot from noise and sine waves - no recordings.
 *
 * @module
 */

/** Length of the noise that is looped for the wind, in seconds. */
const NOISE_SECONDS = 2;
/** How fast the wind follows a new strength, in seconds. */
const WIND_SMOOTHING = 0.25;
const WIND_LOUDEST = 0.5;
/** Pitch of the howl in a lull and how much a full gust raises it, in Hz. */
const WIND_LOW = 260;
const WIND_RISE = 520;
const WIND_SHARPNESS = 0.7;
/** How fast the rain follows a new strength, in seconds. */
const RAIN_SMOOTHING = 0.4;
const RAIN_LOUDEST = 0.3;
/** Drizzle only hisses above this; a cloudburst roars down to there, in Hz. */
const RAIN_THIN = 3200;
const RAIN_FULL = 900;
const RAIN_SHARPNESS = 0.4;

/** How long the water is blown through the tuba, in seconds. */
const BLOW_SECONDS = 1.9;
const BLOW_ATTACK = 0.08;
/** Share of the time the blowing stays at full strength before it fades. */
const BLOW_HOLD = 0.65;
const HISS_LOUDNESS = 0.4;
/** The spray of the water wanders from here to there, in Hz. */
const HISS_HIGH = 1800;
const HISS_LOW = 700;
const HISS_SHARPNESS = 0.8;
const GURGLE_LOUDNESS = 0.45;
/** The gurgle in the tube sinks from here to there, in Hz. */
const GURGLE_HIGH = 110;
const GURGLE_LOW = 60;
/** Everything above this is cut off the gurgle, in Hz. */
const GURGLE_MUFFLE = 500;
/** Two bubble rhythms that never quite meet make the blubbering uneven. */
const BUBBLE_SLOW = 9;
const BUBBLE_FAST = 14.5;
const BUBBLE_RATES = [BUBBLE_SLOW, BUBBLE_FAST];
/** How far a bubble bends the pitch of the gurgle, in Hz. */
const BUBBLE_BEND = 25;
/** How much of the loudness the bubbles take away and give back. */
const BUBBLE_DEPTH = 0.45;
const SILENT = 0.0001;

/** Ice bursts in a few sharp snaps, roughly this many seconds apart. */
const SNAP_COUNT = 5;
const SNAP_GAP = 0.06;
const SNAP_SECONDS = 0.09;
const SNAP_LOUDNESS = 0.7;
/** Only the bright part of the noise sounds like ice, in Hz. */
const SNAP_BRIGHT = 2400;
/** Every other snap comes late, at another pitch, from other noise. */
const SNAP_VARIETY = 0.35;

/** A snowball leaves the tuba with a pop that drops from here to there. */
const POP_HIGH = 260;
const POP_LOW = 70;
const POP_SECONDS = 0.16;
const POP_LOUDNESS = 0.9;
/** Snow lands with a dull thump: only the low part of the noise, in Hz. */
const THUMP_DULL = 170;
const THUMP_SECONDS = 0.45;
const THUMP_LOUDNESS = 1.4;
/** A startled player squeaks: a short chirp from here up to there, in Hz. */
const SQUEAK_LOW = 900;
const SQUEAK_HIGH = 1700;
const SQUEAK_SECONDS = 0.14;
const SQUEAK_LOUDNESS = 0.35;
/** Applause: so many single claps at most, spread over so many seconds. */
const CLAPS = 150;
const APPLAUSE_SECONDS = 2.4;
const CLAP_SECONDS = 0.03;
const CLAP_LOUDNESS = 0.5;
/** Hands sound in this band, in Hz. */
const CLAP_PITCH = 1600;
/** The applause swells quickly and thins out towards the end. */
const APPLAUSE_SWELL = 0.15;
/** Booing: so many voices, each a little higher and later than the last. */
const BOO_VOICES = 6;
const BOO_PITCH = 125;
const BOO_SPREAD = 21;
const BOO_STAGGER = 0.06;
const BOO_SECONDS = 1.7;
const BOO_LOUDNESS = 0.11;
/** A boo sinks to this share of its pitch and sounds muffled, in Hz. */
const BOO_DROP = 0.72;
const BOO_MUFFLE = 520;

/** A noise that keeps sounding and can be made louder and brighter. */
type Drone = {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
};

/** Wind and water for one performance. */
export class Ambience {
  private readonly noise: AudioBuffer;
  private wind: Drone | null = null;
  private rain: Drone | null = null;

  /**
   * @param context - the audio context the music plays in
   * @param stage - where the sounds of the group itself go: the tuba's water
   */
  constructor(
    private readonly context: AudioContext,
    private readonly stage: AudioNode,
  ) {
    const length = Math.floor(context.sampleRate * NOISE_SECONDS);
    this.noise = context.createBuffer(1, length, context.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let index = 0; index < length; index++) {
      samples[index] = Math.random() * 2 - 1;
    }
  }

  /**
   * Lets the wind blow at a strength; starts it if it was still.
   *
   * @param strength - from 0 (silent) to 1 (storm in full gust)
   */
  setWind(strength: number): void {
    this.wind ??= this.drone("bandpass", WIND_SHARPNESS, WIND_LOW);
    const wind = this.wind;
    const now = this.context.currentTime;
    wind.gain.gain.setTargetAtTime(
      strength * WIND_LOUDEST,
      now,
      WIND_SMOOTHING,
    );
    wind.filter.frequency.setTargetAtTime(
      WIND_LOW + strength * WIND_RISE,
      now,
      WIND_SMOOTHING,
    );
  }

  /**
   * Lets the rain patter at a strength; starts it once it rains.
   *
   * @param strength - from 0 (dry) to 1 (cloudburst)
   */
  setRain(strength: number): void {
    if (strength > 0) {
      this.rain ??= this.drone("highpass", RAIN_SHARPNESS, RAIN_THIN);
    }
    if (this.rain) {
      const now = this.context.currentTime;
      this.rain.gain.gain.setTargetAtTime(
        strength * RAIN_LOUDEST,
        now,
        RAIN_SMOOTHING,
      );
      this.rain.filter.frequency.setTargetAtTime(
        RAIN_THIN + strength * (RAIN_FULL - RAIN_THIN),
        now,
        RAIN_SMOOTHING,
      );
    }
  }

  /**
   * Water is blown through the tuba: a long, blubbering gurgle in the tube
   * with the spray hissing out of the bell.
   */
  splash(): void {
    const now = this.context.currentTime;
    const end = now + BLOW_SECONDS;
    const bubbles = BUBBLE_RATES.map((rate) => {
      const bubble = this.context.createOscillator();
      bubble.frequency.value = rate;
      bubble.start(now);
      bubble.stop(end);
      return bubble;
    });

    const hiss = this.context.createBufferSource();
    hiss.buffer = this.noise;
    hiss.loop = true;
    const band = this.context.createBiquadFilter();
    band.type = "bandpass";
    band.Q.value = HISS_SHARPNESS;
    band.frequency.setValueAtTime(HISS_HIGH, now);
    band.frequency.exponentialRampToValueAtTime(HISS_LOW, end);
    hiss
      .connect(band)
      .connect(this.bubbling(bubbles))
      .connect(this.envelope(HISS_LOUDNESS, now, end))
      .connect(this.stage);
    hiss.start(now);
    hiss.stop(end);

    const gurgle = this.context.createOscillator();
    gurgle.type = "sawtooth";
    gurgle.frequency.setValueAtTime(GURGLE_HIGH, now);
    gurgle.frequency.exponentialRampToValueAtTime(GURGLE_LOW, end);
    const bend = this.context.createGain();
    bend.gain.value = BUBBLE_BEND;
    bubbles.forEach((bubble) => bubble.connect(bend));
    bend.connect(gurgle.frequency);
    const muffle = this.context.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = GURGLE_MUFFLE;
    gurgle
      .connect(muffle)
      .connect(this.bubbling(bubbles))
      .connect(this.envelope(GURGLE_LOUDNESS, now, end))
      .connect(this.stage);
    gurgle.start(now);
    gurgle.stop(end);
  }

  /** The tuba blows out the snow that clogged it: one hollow pop. */
  plop(): void {
    const now = this.context.currentTime;
    const pop = this.context.createOscillator();
    pop.frequency.setValueAtTime(POP_HIGH, now);
    pop.frequency.exponentialRampToValueAtTime(POP_LOW, now + POP_SECONDS);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(POP_LOUDNESS, now);
    gain.gain.exponentialRampToValueAtTime(SILENT, now + POP_SECONDS);
    pop.connect(gain).connect(this.stage);
    pop.start(now);
    pop.stop(now + POP_SECONDS);
  }

  /** A load of snow lands on somebody: a short, dull thump. */
  thump(): void {
    const now = this.context.currentTime;
    const snow = this.context.createBufferSource();
    snow.buffer = this.noise;
    const dull = this.context.createBiquadFilter();
    dull.type = "lowpass";
    dull.frequency.value = THUMP_DULL;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(THUMP_LOUDNESS, now);
    gain.gain.exponentialRampToValueAtTime(SILENT, now + THUMP_SECONDS);
    snow.connect(dull).connect(gain).connect(this.stage);
    snow.start(now, 0, THUMP_SECONDS);
  }

  /** The audience boos: a few low voices that sink and fade. */
  boo(): void {
    const now = this.context.currentTime;
    const muffle = this.context.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = BOO_MUFFLE;
    muffle.connect(this.context.destination);
    for (let index = 0; index < BOO_VOICES; index++) {
      const start = now + index * BOO_STAGGER;
      const pitch = BOO_PITCH + index * BOO_SPREAD;
      const voice = this.context.createOscillator();
      voice.type = "sawtooth";
      voice.frequency.setValueAtTime(pitch, start);
      voice.frequency.exponentialRampToValueAtTime(
        pitch * BOO_DROP,
        start + BOO_SECONDS,
      );
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(SILENT, start);
      gain.gain.exponentialRampToValueAtTime(
        BOO_LOUDNESS,
        start + APPLAUSE_SWELL,
      );
      gain.gain.exponentialRampToValueAtTime(SILENT, start + BOO_SECONDS);
      voice.connect(gain).connect(muffle);
      voice.start(start);
      voice.stop(start + BOO_SECONDS);
    }
  }

  /**
   * The audience claps: many single claps, the more and the louder the
   * better they liked it - a few lonely ones if they did not.
   *
   * @param liking - how much they liked it, from 0 to 1
   */
  applause(liking: number): void {
    const now = this.context.currentTime;
    const band = this.context.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = CLAP_PITCH;
    band.connect(this.context.destination);
    const claps = Math.round(CLAPS * Math.max(liking, 1 / CLAPS) ** 2);
    for (let index = 0; index < claps; index++) {
      const start = now + Math.random() * APPLAUSE_SECONDS;
      const fade =
        Math.min(1, (start - now) / APPLAUSE_SWELL) *
        (1 - (start - now) / APPLAUSE_SECONDS);
      const clap = this.context.createBufferSource();
      clap.buffer = this.noise;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(
        Math.max(SILENT, CLAP_LOUDNESS * liking * fade * Math.random()),
        start,
      );
      gain.gain.exponentialRampToValueAtTime(SILENT, start + CLAP_SECONDS);
      clap.connect(gain).connect(band);
      clap.start(start, Math.random(), CLAP_SECONDS);
    }
  }

  /** A player who is hit by a snowball squeaks. */
  squeak(): void {
    const now = this.context.currentTime;
    const chirp = this.context.createOscillator();
    chirp.type = "triangle";
    chirp.frequency.setValueAtTime(SQUEAK_LOW, now);
    chirp.frequency.exponentialRampToValueAtTime(
      SQUEAK_HIGH,
      now + SQUEAK_SECONDS,
    );
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(SQUEAK_LOUDNESS, now);
    gain.gain.exponentialRampToValueAtTime(SILENT, now + SQUEAK_SECONDS);
    chirp.connect(gain).connect(this.stage);
    chirp.start(now);
    chirp.stop(now + SQUEAK_SECONDS);
  }

  /** A block of ice bursts: a handful of dry, bright snaps. */
  crack(): void {
    const now = this.context.currentTime;
    const bright = this.context.createBiquadFilter();
    bright.type = "highpass";
    bright.frequency.value = SNAP_BRIGHT;
    bright.connect(this.stage);
    for (let index = 0; index < SNAP_COUNT; index++) {
      const start = now + index * SNAP_GAP * (1 + (index % 2) * SNAP_VARIETY);
      const snap = this.context.createBufferSource();
      snap.buffer = this.noise;
      snap.playbackRate.value = 1 + (index % 2) * SNAP_VARIETY;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(SNAP_LOUDNESS, start);
      gain.gain.exponentialRampToValueAtTime(SILENT, start + SNAP_SECONDS);
      snap.connect(gain).connect(bright);
      snap.start(start, index * SNAP_VARIETY, SNAP_SECONDS);
    }
  }

  /** Stops wind and rain; a running splash fades out on its own. */
  silence(): void {
    for (const drone of [this.wind, this.rain]) {
      drone?.source.stop();
      drone?.gain.disconnect();
    }
    this.wind = null;
    this.rain = null;
  }

  /** Starts a silent, endless noise behind a filter. */
  private drone(
    type: BiquadFilterType,
    sharpness: number,
    pitch: number,
  ): Drone {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.Q.value = sharpness;
    filter.frequency.value = pitch;
    const gain = this.context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.context.destination);
    // Not all drones start at the same place of the noise.
    source.start(0, Math.random() * NOISE_SECONDS);
    return { source, filter, gain };
  }

  /** A gain whose loudness wobbles with the bubbles. */
  private bubbling(bubbles: OscillatorNode[]): GainNode {
    const gain = this.context.createGain();
    gain.gain.value = 1 - BUBBLE_DEPTH;
    const depth = this.context.createGain();
    depth.gain.value = BUBBLE_DEPTH / bubbles.length;
    bubbles.forEach((bubble) => bubble.connect(depth));
    depth.connect(gain.gain);
    return gain;
  }

  /** A gain that swells quickly, holds, and dies away until the end. */
  private envelope(peak: number, start: number, end: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(SILENT, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + BLOW_ATTACK);
    gain.gain.setValueAtTime(peak, start + (end - start) * BLOW_HOLD);
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    return gain;
  }
}
