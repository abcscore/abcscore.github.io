/**
 * The album of mishaps: everything that can go wrong in the game, to be
 * discovered.
 *
 * @module
 */
import type { Frame } from "./simulator-playback";

/** One mishap to discover. */
export type AlbumEntry = {
  id: string;
  title: string;
  /** What is shown while it is not discovered yet. */
  hint: string;
};

/** Coins for every mishap seen for the first time. */
export const ALBUM_REWARD = 5;

/** All mishaps, in the order of the album. */
export const ALBUM: readonly AlbumEntry[] = [
  { id: "sheet", title: "Noten im Wind", hint: "Der Wind nimmt etwas mit." },
  { id: "hat", title: "Mütze weg", hint: "Noch etwas für den Wind." },
  {
    id: "plop",
    title: "Tuba-Schneeball",
    hint: "Schnee sammelt sich im Bass.",
  },
  {
    id: "snowballed",
    title: "Volltreffer vom Kollegen",
    hint: "Wo landet, was die Tuba verschießt?",
  },
  {
    id: "buried",
    title: "Dachlawine",
    hint: "Auf den Buden liegt viel Schnee.",
  },
  { id: "frozen", title: "Eisblock", hint: "Bei bitterer Kälte." },
  { id: "sip", title: "Ein Schlückchen", hint: "Der Glühwein steht bereit." },
  { id: "hiccup", title: "Hicks!", hint: "Ein paar Glühwein mehr." },
  { id: "tumble", title: "Umgefallen", hint: "Viel zu viel Glühwein." },
  { id: "stand", title: "Notenständer gefällt", hint: "Ziele daneben." },
  { id: "revenge", title: "Rache!", hint: "Dreimal denselben treffen." },
  {
    id: "miss",
    title: "Daneben geworfen",
    hint: "Wer zielt noch gut nach ein paar Glühwein?",
  },
  {
    id: "fumble",
    title: "Ausgerutscht",
    hint: "Werfen mit sehr viel Glühwein.",
  },
  {
    id: "vendor",
    title: "Verkäufer vertrieben",
    hint: "Ein Störenfried mit Tablett.",
  },
  {
    id: "tomatoes",
    title: "Tomaten!",
    hint: "Ein Stück vergeigen.",
  },
  {
    id: "ovation",
    title: "Tosender Applaus",
    hint: "Ein Stück ohne Störung beenden.",
  },
  {
    id: "fullhat",
    title: "Voller Hut",
    hint: "100 Münzen an einem Abend.",
  },
];

/**
 * The mishaps that can be seen in a frame.
 *
 * @param frame - what the stage shows at a moment
 * @returns the ids of their album entries
 */
export function sightings(frame: Frame): string[] {
  const seen = new Set<string>();
  for (const voice of frame.voices) {
    const signs: Record<string, boolean> = {
      sheet: voice.sheetless,
      hat: voice.hatless,
      plop: voice.plopping,
      snowballed: voice.snowballed,
      buried: voice.buried,
      frozen: voice.frozen,
      sip: voice.sipping,
      hiccup: voice.flaw === "hiccup",
      tumble: voice.tumbled,
    };
    Object.entries(signs).forEach(([id, shown]) => {
      if (shown) {
        seen.add(id);
      }
    });
  }
  return [...seen];
}
