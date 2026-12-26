/**
 * Exporting a voice of a tune as a program for an Arduino with a buzzer.
 *
 * @module
 */
import { exportRtttl } from "./export";
import {
  ITEM_JOINT,
  NOTE_NAMES,
  OCTAVE,
  QUARTERS,
  REST,
  SECTION_JOINT,
} from "./format";

/** What the exported program ends in. */
export const ARDUINO_EXTENSION = ".ino";

/** A note as `exportRtttl` writes it: length, name, dot and octave. */
const NOTE = /^(\d*)([a-gp]#?)(\.?)(\d?)$/;
/** One of the defaults in front of the notes. */
const DEFAULT = /([dob])=(\d+)/g;

/** Concert pitch: the a of the fourth octave, in hertz. */
const CONCERT = { name: "a", octave: 4, hertz: 440 };

const MILLISECONDS_PER_MINUTE = 60_000;

/** How much longer a dot makes a note. */
const DOTTED = 1.5;

/** How many notes stand on a line of the program. */
const NOTES_PER_LINE = 6;

/** What would end the comment with the title early. */
const LINE_BREAKS = /[\r\n\\]+/g;

/**
 * Turns one voice of a tune into an Arduino program.
 *
 * @remarks
 * It plays the melody once after the start, with nothing but `tone()`. The
 * notes lie in the flash memory, so long tunes fit too.
 *
 * @param abc - the ABC text of one tune, as it sounds
 * @param voiceId - the id of the voice
 * @param fallbackName - the title if the tune has none
 * @returns the program - null if the voice has no notes
 */
export function exportArduino(
  abc: string,
  voiceId: string,
  fallbackName: string,
): string | null {
  const rtttl = exportRtttl(abc, voiceId, fallbackName);
  return rtttl === null ? null : sketchOf(rtttl);
}

/** Writes the program for a ringtone. */
function sketchOf(rtttl: string): string {
  const [name, defaults, notes] = rtttl.split(SECTION_JOINT);
  const given = Object.fromEntries(
    [...defaults.matchAll(DEFAULT)].map(([, key, value]) => [
      key,
      Number(value),
    ]),
  );
  const whole = (MILLISECONDS_PER_MINUTE * QUARTERS) / given.b;
  const melody = notes.split(ITEM_JOINT).map((note) => {
    const [, length, pitch, dot, octave] = NOTE.exec(note) ?? [];
    const duration =
      (whole / Number(length || given.d)) * (dot === "" ? 1 : DOTTED);
    return `{${hertz(pitch, Number(octave || given.o))}, ${Math.round(duration)}}`;
  });
  const lines = Array.from(
    { length: Math.ceil(melody.length / NOTES_PER_LINE) },
    (_line, index) =>
      melody
        .slice(index * NOTES_PER_LINE, (index + 1) * NOTES_PER_LINE)
        .join(", "),
  );
  return `// ${name.replace(LINE_BREAKS, " ")}
#include <Arduino.h>

const uint8_t BUZZER_PIN = 8;

// Frequency in hertz (0 is a rest) and duration in milliseconds.
const uint16_t MELODY[][2] PROGMEM = {
  ${lines.join(",\n  ")}
};

void playMelody() {
  for (const auto &note : MELODY) {
    const uint16_t frequency = pgm_read_word(&note[0]);
    const uint16_t duration = pgm_read_word(&note[1]);
    if (frequency > 0) {
      // A short gap parts notes of the same pitch.
      tone(BUZZER_PIN, frequency, duration - duration / 10);
    }
    delay(duration);
  }
  noTone(BUZZER_PIN);
}

void setup() {
  pinMode(BUZZER_PIN, OUTPUT);
  playMelody();
}

void loop() {}
`;
}

/** The frequency of a note, 0 for a rest. */
function hertz(name: string, octave: number): number {
  const steps =
    NOTE_NAMES.indexOf(name) -
    NOTE_NAMES.indexOf(CONCERT.name) +
    (octave - CONCERT.octave) * OCTAVE;
  return name === REST ? 0 : Math.round(CONCERT.hertz * 2 ** (steps / OCTAVE));
}
