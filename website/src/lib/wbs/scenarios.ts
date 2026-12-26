/**
 * Ready-made evenings for the simulator: all sliders set at once.
 *
 * @module
 */
import type { Conditions } from "./performance";
import { DEFAULT_CONDITIONS } from "./performance";

/** A named set of conditions. */
export type Scenario = {
  label: string;
  /** Speed in percent of the tempo of the tune. */
  tempo: number;
  conditions: Conditions;
};

/** The evenings on offer, from harmless to hopeless. */
export const SCENARIOS: readonly Scenario[] = [
  {
    label: "Erste Probe",
    tempo: 90,
    conditions: { ...DEFAULT_CONDITIONS, practice: 0, pressure: 0.4 },
  },
  {
    label: "Nach dem dritten Glühwein",
    tempo: 100,
    conditions: {
      ...DEFAULT_CONDITIONS,
      alcohol: 2,
      practice: 0.8,
      temperature: 0,
    },
  },
  {
    label: "Dauerregen",
    tempo: 100,
    conditions: {
      ...DEFAULT_CONDITIONS,
      temperature: 5,
      precipitation: 1,
      wind: 0.2,
    },
  },
  {
    label: "Schneesturm",
    tempo: 100,
    conditions: {
      ...DEFAULT_CONDITIONS,
      temperature: -5,
      precipitation: 1,
      wind: 1,
    },
  },
  {
    label: "Sibirien",
    tempo: 90,
    conditions: {
      ...DEFAULT_CONDITIONS,
      temperature: -20,
      precipitation: 0.4,
      wind: 0.2,
    },
  },
  {
    label: "Betriebsfeier",
    tempo: 125,
    conditions: {
      ...DEFAULT_CONDITIONS,
      alcohol: 3,
      pressure: 1,
      practice: 0.4,
      temperature: 0,
      precipitation: 0.6,
    },
  },
];
