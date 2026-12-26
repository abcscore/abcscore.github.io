/**
 * The keys of the texts that name tunings and clefs.
 *
 * @module
 */
import type { MessageKey } from "./i18n/messages";
import type { Clef, Tuning } from "./transposition";

/** What every tuning is called. */
export const TUNING_LABELS: Record<Tuning, MessageKey> = {
  c: "shell.tuning.c",
  b: "shell.tuning.b",
  es: "shell.tuning.es",
  f: "shell.tuning.f",
};

/** What every clef is called. */
export const CLEF_LABELS: Record<Clef, MessageKey> = {
  treble: "shell.export.clef.treble",
  bass: "shell.export.clef.bass",
  tenor: "shell.export.clef.tenor",
  alto: "shell.export.clef.alto",
};
