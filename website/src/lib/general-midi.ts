/**
 * Every instrument of General MIDI - the sounds ABC notation can ask for
 * with `%%MIDI program` - in its families.
 *
 * @module
 */
import type { MessageKey } from "./i18n/messages";

/** An instrument of General MIDI. */
export type MidiInstrument = {
  /** Its General MIDI program number, 0 to 127. */
  program: number;
  /** Key of its name in the language the note editor speaks. */
  labelKey: MessageKey;
};

/** Eight instruments that belong together. */
export type MidiFamily = {
  /** Key of the name of the family. */
  nameKey: MessageKey;
  instruments: readonly MidiInstrument[];
};

/** All 128 instruments, family by family, in the order of the standard. */
export const MIDI_FAMILIES: readonly MidiFamily[] = [
  {
    nameKey: "editor.gm.family.piano",
    instruments: [
      { program: 0, labelKey: "editor.gm.p0" },
      { program: 1, labelKey: "editor.gm.p1" },
      { program: 2, labelKey: "editor.gm.p2" },
      { program: 3, labelKey: "editor.gm.p3" },
      { program: 4, labelKey: "editor.gm.p4" },
      { program: 5, labelKey: "editor.gm.p5" },
      { program: 6, labelKey: "editor.gm.p6" },
      { program: 7, labelKey: "editor.gm.p7" },
    ],
  },
  {
    nameKey: "editor.gm.family.chromaticPercussion",
    instruments: [
      { program: 8, labelKey: "editor.gm.p8" },
      { program: 9, labelKey: "editor.gm.p9" },
      { program: 10, labelKey: "editor.gm.p10" },
      { program: 11, labelKey: "editor.gm.p11" },
      { program: 12, labelKey: "editor.gm.p12" },
      { program: 13, labelKey: "editor.gm.p13" },
      { program: 14, labelKey: "editor.gm.p14" },
      { program: 15, labelKey: "editor.gm.p15" },
    ],
  },
  {
    nameKey: "editor.gm.family.organ",
    instruments: [
      { program: 16, labelKey: "editor.gm.p16" },
      { program: 17, labelKey: "editor.gm.p17" },
      { program: 18, labelKey: "editor.gm.p18" },
      { program: 19, labelKey: "editor.gm.p19" },
      { program: 20, labelKey: "editor.gm.p20" },
      { program: 21, labelKey: "editor.gm.p21" },
      { program: 22, labelKey: "editor.gm.p22" },
      { program: 23, labelKey: "editor.gm.p23" },
    ],
  },
  {
    nameKey: "editor.gm.family.guitar",
    instruments: [
      { program: 24, labelKey: "editor.gm.p24" },
      { program: 25, labelKey: "editor.gm.p25" },
      { program: 26, labelKey: "editor.gm.p26" },
      { program: 27, labelKey: "editor.gm.p27" },
      { program: 28, labelKey: "editor.gm.p28" },
      { program: 29, labelKey: "editor.gm.p29" },
      { program: 30, labelKey: "editor.gm.p30" },
      { program: 31, labelKey: "editor.gm.p31" },
    ],
  },
  {
    nameKey: "editor.gm.family.bass",
    instruments: [
      { program: 32, labelKey: "editor.gm.p32" },
      { program: 33, labelKey: "editor.gm.p33" },
      { program: 34, labelKey: "editor.gm.p34" },
      { program: 35, labelKey: "editor.gm.p35" },
      { program: 36, labelKey: "editor.gm.p36" },
      { program: 37, labelKey: "editor.gm.p37" },
      { program: 38, labelKey: "editor.gm.p38" },
      { program: 39, labelKey: "editor.gm.p39" },
    ],
  },
  {
    nameKey: "editor.gm.family.strings",
    instruments: [
      { program: 40, labelKey: "editor.gm.p40" },
      { program: 41, labelKey: "editor.gm.p41" },
      { program: 42, labelKey: "editor.gm.p42" },
      { program: 43, labelKey: "editor.gm.p43" },
      { program: 44, labelKey: "editor.gm.p44" },
      { program: 45, labelKey: "editor.gm.p45" },
      { program: 46, labelKey: "editor.gm.p46" },
      { program: 47, labelKey: "editor.gm.p47" },
    ],
  },
  {
    nameKey: "editor.gm.family.ensemble",
    instruments: [
      { program: 48, labelKey: "editor.gm.p48" },
      { program: 49, labelKey: "editor.gm.p49" },
      { program: 50, labelKey: "editor.gm.p50" },
      { program: 51, labelKey: "editor.gm.p51" },
      { program: 52, labelKey: "editor.gm.p52" },
      { program: 53, labelKey: "editor.gm.p53" },
      { program: 54, labelKey: "editor.gm.p54" },
      { program: 55, labelKey: "editor.gm.p55" },
    ],
  },
  {
    nameKey: "editor.gm.family.brass",
    instruments: [
      { program: 56, labelKey: "editor.gm.p56" },
      { program: 57, labelKey: "editor.gm.p57" },
      { program: 58, labelKey: "editor.gm.p58" },
      { program: 59, labelKey: "editor.gm.p59" },
      { program: 60, labelKey: "editor.gm.p60" },
      { program: 61, labelKey: "editor.gm.p61" },
      { program: 62, labelKey: "editor.gm.p62" },
      { program: 63, labelKey: "editor.gm.p63" },
    ],
  },
  {
    nameKey: "editor.gm.family.reed",
    instruments: [
      { program: 64, labelKey: "editor.gm.p64" },
      { program: 65, labelKey: "editor.gm.p65" },
      { program: 66, labelKey: "editor.gm.p66" },
      { program: 67, labelKey: "editor.gm.p67" },
      { program: 68, labelKey: "editor.gm.p68" },
      { program: 69, labelKey: "editor.gm.p69" },
      { program: 70, labelKey: "editor.gm.p70" },
      { program: 71, labelKey: "editor.gm.p71" },
    ],
  },
  {
    nameKey: "editor.gm.family.pipe",
    instruments: [
      { program: 72, labelKey: "editor.gm.p72" },
      { program: 73, labelKey: "editor.gm.p73" },
      { program: 74, labelKey: "editor.gm.p74" },
      { program: 75, labelKey: "editor.gm.p75" },
      { program: 76, labelKey: "editor.gm.p76" },
      { program: 77, labelKey: "editor.gm.p77" },
      { program: 78, labelKey: "editor.gm.p78" },
      { program: 79, labelKey: "editor.gm.p79" },
    ],
  },
  {
    nameKey: "editor.gm.family.synthLead",
    instruments: [
      { program: 80, labelKey: "editor.gm.p80" },
      { program: 81, labelKey: "editor.gm.p81" },
      { program: 82, labelKey: "editor.gm.p82" },
      { program: 83, labelKey: "editor.gm.p83" },
      { program: 84, labelKey: "editor.gm.p84" },
      { program: 85, labelKey: "editor.gm.p85" },
      { program: 86, labelKey: "editor.gm.p86" },
      { program: 87, labelKey: "editor.gm.p87" },
    ],
  },
  {
    nameKey: "editor.gm.family.synthPad",
    instruments: [
      { program: 88, labelKey: "editor.gm.p88" },
      { program: 89, labelKey: "editor.gm.p89" },
      { program: 90, labelKey: "editor.gm.p90" },
      { program: 91, labelKey: "editor.gm.p91" },
      { program: 92, labelKey: "editor.gm.p92" },
      { program: 93, labelKey: "editor.gm.p93" },
      { program: 94, labelKey: "editor.gm.p94" },
      { program: 95, labelKey: "editor.gm.p95" },
    ],
  },
  {
    nameKey: "editor.gm.family.synthEffects",
    instruments: [
      { program: 96, labelKey: "editor.gm.p96" },
      { program: 97, labelKey: "editor.gm.p97" },
      { program: 98, labelKey: "editor.gm.p98" },
      { program: 99, labelKey: "editor.gm.p99" },
      { program: 100, labelKey: "editor.gm.p100" },
      { program: 101, labelKey: "editor.gm.p101" },
      { program: 102, labelKey: "editor.gm.p102" },
      { program: 103, labelKey: "editor.gm.p103" },
    ],
  },
  {
    nameKey: "editor.gm.family.ethnic",
    instruments: [
      { program: 104, labelKey: "editor.gm.p104" },
      { program: 105, labelKey: "editor.gm.p105" },
      { program: 106, labelKey: "editor.gm.p106" },
      { program: 107, labelKey: "editor.gm.p107" },
      { program: 108, labelKey: "editor.gm.p108" },
      { program: 109, labelKey: "editor.gm.p109" },
      { program: 110, labelKey: "editor.gm.p110" },
      { program: 111, labelKey: "editor.gm.p111" },
    ],
  },
  {
    nameKey: "editor.gm.family.percussive",
    instruments: [
      { program: 112, labelKey: "editor.gm.p112" },
      { program: 113, labelKey: "editor.gm.p113" },
      { program: 114, labelKey: "editor.gm.p114" },
      { program: 115, labelKey: "editor.gm.p115" },
      { program: 116, labelKey: "editor.gm.p116" },
      { program: 117, labelKey: "editor.gm.p117" },
      { program: 118, labelKey: "editor.gm.p118" },
      { program: 119, labelKey: "editor.gm.p119" },
    ],
  },
  {
    nameKey: "editor.gm.family.soundEffects",
    instruments: [
      { program: 120, labelKey: "editor.gm.p120" },
      { program: 121, labelKey: "editor.gm.p121" },
      { program: 122, labelKey: "editor.gm.p122" },
      { program: 123, labelKey: "editor.gm.p123" },
      { program: 124, labelKey: "editor.gm.p124" },
      { program: 125, labelKey: "editor.gm.p125" },
      { program: 126, labelKey: "editor.gm.p126" },
      { program: 127, labelKey: "editor.gm.p127" },
    ],
  },
];
