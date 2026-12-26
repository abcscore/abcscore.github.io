/**
 * The sounds of the instruments, kept on the device: once an instrument was
 * heard, it plays without the internet.
 *
 * @remarks
 * Every note of an instrument is a small file of its own. They are put into
 * the memory of abcjs before it asks for them, so it never loads them
 * itself.
 *
 * @module
 */
import type { AudioTracks } from "abcjs";
import * as abcjs from "abcjs";
import soundsCache from "abcjs/src/synth/sounds-cache";
import { attackedName, withoutAttack } from "./legato";

/**
 * Where all instruments are. The files are kept under their address there,
 * wherever they came from.
 */
export const SOUND_FONT_URL =
  "https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/";

/** The same files at the one who made them, without the drums. */
const SPARE_SOUNDS = "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/";

/** The part of them that comes with the site, see public/sounds. */
const OWN_SOUNDS = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sounds/`;
const OWN_INSTRUMENTS: ReadonlySet<string> = new Set([
  "acoustic_grand_piano",
  "trumpet",
  "french_horn",
  "trombone",
  "tuba",
  "clarinet",
  "flute",
  "alto_sax",
  "percussion",
]);

/** A note of an instrument, in the words of the files. */
type Sound = { instrument: string; name: string };

/** What the browser keeps the files under. */
const CACHE = "abcscore-sounds";
/** The number abcjs gives to the drums, behind the instruments. */
const DRUMS = 128;
/** The lowest and the highest note there is a file for, as MIDI numbers. */
const RANGE = { from: 21, to: 108 };
const DRUM_RANGE = { from: 35, to: 81 };
/** How many files are loaded at once in the background. */
const LANES = 4;

/** The names of the notes in the files, by their MIDI number. */
const noteNames = abcjs.synth.pitchToNoteName as unknown as Readonly<
  Record<number, string | undefined>
>;

/** The instruments whose notes were completed in this visit. */
const completed = new Set<number>();

/**
 * Gets every sound a tune needs ready.
 *
 * @param tracks - the notes of the tune as abcjs works them out
 * @throws if a sound is neither on the device nor can be loaded
 */
export async function prepareSounds(tracks: AudioTracks): Promise<void> {
  await Promise.all(
    soundsOf(tracks).map(async (sound) => {
      const known = (soundsCache[sound.instrument] ??= {});
      known[sound.name] ??= decoded(sound);
      try {
        await known[sound.name];
      } catch (error) {
        // Forgotten, so the next try asks for it again.
        delete known[sound.name];
        throw error;
      }
    }),
  );
}

/**
 * Gets the recordings without attack ready that the notes under slurs need.
 * The recordings they are made of have to be there already.
 *
 * @param notes - the notes with the names of their instruments
 */
export function prepareLegato(
  notes: readonly { instrument: string; pitch: number }[],
): void {
  for (const { instrument, pitch } of notes) {
    const original = attackedName(instrument);
    const name = noteNames[pitch];
    const recording = original && name && soundsCache[original]?.[name];
    if (recording) {
      const known = (soundsCache[instrument] ??= {});
      known[name] ??= recording.then((sound) => ({
        ...sound,
        audioBuffer: withoutAttack(sound.audioBuffer),
      }));
    }
  }
}

/**
 * Loads all other notes of the instruments of a tune, so that other tunes
 * play without the internet, too. Nobody has to wait for it.
 *
 * @param tracks - the notes of the tune as abcjs works them out
 */
export async function completeSounds(tracks: AudioTracks): Promise<void> {
  if (!savesData() && (await openCache())) {
    const programs = programsOf(tracks).filter(
      (program) => !completed.has(program),
    );
    programs.forEach((program) => completed.add(program));
    const waiting = programs.flatMap(allSoundsOf);
    const lane = async (): Promise<void> => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        await loadSound(next);
      }
    };
    try {
      await Promise.all(Array.from({ length: LANES }, lane));
    } catch {
      // No connection: the next time a tune is played goes on with it.
      programs.forEach((program) => completed.delete(program));
    }
  }
}

/**
 * The sounds a tune needs, each once.
 *
 * @param tracks - the notes of the tune as abcjs works them out
 * @returns the instruments and notes there are files for
 */
export function soundsOf(tracks: AudioTracks): Sound[] {
  const sounds = new Map<string, Sound>();
  for (const item of tracks.tracks.flat()) {
    if (item.cmd === "note") {
      const sound = soundOf(item.instrument, item.pitch);
      if (sound) {
        sounds.set(urlOf(sound), sound);
      }
    }
  }
  return [...sounds.values()];
}

/**
 * Reads the file of a sound: from the device, else from the first place that
 * has it - then it stays on the device.
 *
 * @param sound - the instrument and the note
 * @returns its content, null if there is no such file
 * @throws if there is no connection
 */
export async function loadSound(sound: Sound): Promise<ArrayBuffer | null> {
  const cache = await openCache();
  const key = urlOf(sound);
  let response = (await cache?.match(key)) ?? null;
  if (!response) {
    response = await fetchSound(sound);
    if (response) {
      // A full device keeps nothing, but the sound is there for now.
      await cache?.put(key, response.clone()).catch(() => undefined);
    }
  }
  return response?.arrayBuffer() ?? null;
}

/**
 * Asks one place after the other for the file of a sound.
 *
 * @returns the first answer with a file, null if no place has it
 * @throws if a place that may have it could not be asked
 */
async function fetchSound(sound: Sound): Promise<Response | null> {
  const failures: unknown[] = [];
  let found: Response | null = null;
  for (const place of placesOf(sound)) {
    if (!found) {
      try {
        const response = await fetch(urlOf(sound, place));
        found = response.ok ? response : null;
      } catch (error) {
        failures.push(error);
      }
    }
  }
  if (!found && failures.length > 0) {
    throw failures[0];
  }
  return found;
}

/** Where there may be a file for the sound, the best place first. */
function placesOf({ instrument }: Sound): string[] {
  return OWN_INSTRUMENTS.has(instrument)
    ? [OWN_SOUNDS, SOUND_FONT_URL, SPARE_SOUNDS]
    : [SOUND_FONT_URL, SPARE_SOUNDS];
}

/** Loads a sound the way abcjs keeps it. */
async function decoded(
  sound: Sound,
): Promise<Awaited<(typeof soundsCache)[string][string]>> {
  const data = await loadSound(sound);
  if (!data) {
    throw new Error(`No sound for ${sound.instrument} ${sound.name}`);
  }
  const audioBuffer = await abcjs.synth
    .activeAudioContext()
    .decodeAudioData(data);
  return { ...sound, status: "loaded", audioBuffer };
}

function programsOf({ tracks }: AudioTracks): number[] {
  return [
    ...new Set(
      tracks
        .flat()
        .flatMap((item) => (item.cmd === "note" ? [item.instrument] : [])),
    ),
  ];
}

/** Every note there is a file for. */
function allSoundsOf(program: number): Sound[] {
  const { from, to } = program === DRUMS ? DRUM_RANGE : RANGE;
  return Array.from({ length: to - from + 1 }, (_note, index) =>
    soundOf(program, from + index),
  ).filter((sound) => sound !== null);
}

function soundOf(program: number, pitch: number): Sound | null {
  // The types of abcjs take these lists for ones with a single entry.
  const instruments: readonly (string | undefined)[] =
    abcjs.synth.instrumentIndexToName;
  const instrument = instruments[program];
  const name = noteNames[pitch];
  return instrument && name ? { instrument, name } : null;
}

function urlOf(
  { instrument, name }: Sound,
  place: string = SOUND_FONT_URL,
): string {
  return `${place}${instrument}-mp3/${name}.mp3`;
}

/** The place for the files - null where the browser has none. */
async function openCache(): Promise<Cache | null> {
  let cache: Cache | null = null;
  try {
    cache = await caches.open(CACHE);
  } catch {
    // Blocked, e.g. in private mode or without a safe connection.
  }
  return cache;
}

/** Whether the user asked the browser to load as little as possible. */
function savesData(): boolean {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return connection?.saveData === true;
}
