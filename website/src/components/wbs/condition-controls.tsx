/**
 * The sliders of the simulator: tempo, the state of the players, the weather.
 *
 * @module
 */
import type { ReactElement } from "react";
import { SliderRow } from "@/components/wbs/slider-row";
import type { Player } from "@/lib/wbs/ensemble";
import type { Conditions } from "@/lib/wbs/performance";
import {
  DEFAULT_INTONATION,
  MAX_ALCOHOL,
  RAIN_FROM,
} from "@/lib/wbs/performance";

/** Everything the user can set for a performance. */
export type Setup = {
  /** Speed in percent of the tempo of the tune. */
  tempo: number;
  conditions: Conditions;
};

type ConditionControlsProps = {
  setup: Setup;
  players: Player[];
  onChange: (setup: Setup) => void;
};

/** A remark that applies up to a value. */
type Remark = { upTo: number; text: string };

const PERCENT = 100;
const SLOWEST = 50;
const FASTEST = 150;
const TEMPO_STEP = 5;
const COLDEST = -20;
const WARMEST = 5;
/**
 * All sliders but the tempo snap to a few fixed stops, far enough apart that
 * each one looks and sounds different - and each has a remark of its own.
 */
const SHARE_STEP = 20;
const ALCOHOL_STEP = 0.5;
const TEMPERATURE_STEP = 5;

const PRESSURE_REMARKS: Remark[] = [
  { upTo: 10, text: "Nur heiße Luft - die halben Töne fehlen" },
  { upTo: 30, text: "Kaum Luft - Töne bleiben weg" },
  { upTo: 50, text: "Zaghaft - dünne Tönchen" },
  { upTo: 70, text: "Solider Ansatz" },
  { upTo: 90, text: "Kräftig, leicht zu hoch" },
  { upTo: PERCENT, text: "Volle Backen, roter Kopf - es kiekst" },
];
const PRACTICE_REMARKS: Remark[] = [
  { upTo: 10, text: "Noten zum ersten Mal gesehen - lauter Fragezeichen" },
  { upTo: 30, text: "Einmal kurz angeschaut" },
  { upTo: 50, text: "Einmal durchgespielt" },
  { upTo: 70, text: "Sitzt halbwegs" },
  { upTo: 90, text: "Fast sicher - nur ab und zu daneben" },
  { upTo: PERCENT, text: "Auswendig im Schlaf" },
];
const ALCOHOL_REMARKS: Remark[] = [
  { upTo: 0.2, text: "Nüchtern" },
  { upTo: 0.7, text: "Ein Glühwein zum Aufwärmen - ab und zu ein Schluck" },
  { upTo: 1.2, text: "Zwei Glühwein - es wird gemütlich schief" },
  { upTo: 1.7, text: "Gut gelaunt - jeder hat sein eigenes Tempo" },
  { upTo: 2.2, text: "Sehr fröhlich - Hicks, und Schneebälle gehen daneben" },
  { upTo: 2.7, text: "Voll wie eine Tuba - es fällt schon mal einer um" },
  {
    upTo: MAX_ALCOHOL,
    text: "Sternhagelvoll - mehr im Schnee als am Notenständer",
  },
];
const TEMPERATURE_REMARKS: Remark[] = [
  { upTo: -18, text: "Sibirisch - reihenweise Eisblöcke statt Bläser" },
  { upTo: -13, text: "Eisig - der erste Bläser friert zum Eisblock" },
  { upTo: -8, text: "Klirrend kalt - die Ventile frieren ein" },
  { upTo: -3, text: "Bitterkalt - alles klingt zu tief, Eiszapfen wachsen" },
  { upTo: RAIN_FROM - 1, text: "Frostig - Niederschlag fällt als Schnee" },
  { upTo: WARMEST, text: "Mild - Niederschlag fällt als Regen" },
];
const RAIN_REMARKS: Remark[] = [
  { upTo: 10, text: "Trocken" },
  { upTo: 30, text: "Es nieselt - langsam füllt sich die Tuba" },
  { upTo: 50, text: "Es regnet - die Notenblätter werden feucht" },
  { upTo: 70, text: "Es schüttet - die Noten weichen durch" },
  { upTo: 90, text: "Wolkenbruch - Pfützen unter den Füßen" },
  { upTo: PERCENT, text: "Land unter - alles trieft" },
];
const SNOW_REMARKS: Remark[] = [
  { upTo: 10, text: "Trocken" },
  { upTo: 30, text: "Leise rieselt der Schnee" },
  {
    upTo: 50,
    text: "Es schneit - der Schnee bleibt liegen, die Tuba verstopft",
  },
  { upTo: 70, text: "Dichter Schneefall - es türmt sich auf den Dächern" },
  { upTo: 90, text: "Dachlawinen gehen auf die Bläser nieder" },
  { upTo: PERCENT, text: "Schneetreiben - und mit Wind ein Schneesturm" },
];
const WIND_REMARKS: Remark[] = [
  { upTo: 10, text: "Windstill" },
  { upTo: 30, text: "Ein Lüftchen - die Notenblätter flattern" },
  { upTo: 50, text: "Frischer Wind - ab und zu fliegt ein Notenblatt davon" },
  { upTo: 70, text: "Böig - der Klang verweht, Mützen fliegen" },
  { upTo: 90, text: "Stürmisch - Noten und Mützen sind ständig unterwegs" },
  { upTo: PERCENT, text: "Sturm - kaum etwas bleibt, wo es war" },
];

/** All sliders, with the intonation of each player tucked away. */
export function ConditionControls({
  setup,
  players,
  onChange,
}: ConditionControlsProps): ReactElement {
  const { conditions } = setup;
  const intonation = players.map(
    (_, index) => conditions.intonation[index] ?? DEFAULT_INTONATION,
  );
  const average =
    intonation.reduce((sum, value) => sum + value, 0) /
    Math.max(1, intonation.length);

  function change(part: Partial<Conditions>): void {
    onChange({ ...setup, conditions: { ...conditions, ...part } });
  }

  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
      <SliderRow
        label="Tempo"
        display={`${setup.tempo} %`}
        value={setup.tempo}
        min={SLOWEST}
        max={FASTEST}
        step={TEMPO_STEP}
        onChange={(tempo) => onChange({ ...setup, tempo })}
      />
      <SliderRow
        label="Blasdruck"
        display={percent(conditions.pressure)}
        hint={remark(conditions.pressure * PERCENT, PRESSURE_REMARKS)}
        value={Math.round(conditions.pressure * PERCENT)}
        min={0}
        max={PERCENT}
        step={SHARE_STEP}
        onChange={(value) => change({ pressure: value / PERCENT })}
      />
      <SliderRow
        label="Noten vorher geübt"
        display={percent(conditions.practice)}
        hint={remark(conditions.practice * PERCENT, PRACTICE_REMARKS)}
        value={Math.round(conditions.practice * PERCENT)}
        min={0}
        max={PERCENT}
        step={SHARE_STEP}
        onChange={(value) => change({ practice: value / PERCENT })}
      />
      <SliderRow
        label="Glühwein-Pegel"
        display={`${conditions.alcohol.toFixed(1).replace(".", ",")} ‰`}
        hint={remark(conditions.alcohol, ALCOHOL_REMARKS)}
        value={conditions.alcohol}
        min={0}
        max={MAX_ALCOHOL}
        step={ALCOHOL_STEP}
        onChange={(alcohol) => change({ alcohol })}
      />
      <SliderRow
        label="Temperatur"
        display={`${conditions.temperature} °C`}
        hint={remark(conditions.temperature, TEMPERATURE_REMARKS)}
        value={conditions.temperature}
        min={COLDEST}
        max={WARMEST}
        step={TEMPERATURE_STEP}
        onChange={(temperature) => change({ temperature })}
      />
      <SliderRow
        label="Niederschlag"
        display={percent(conditions.precipitation)}
        hint={remark(
          conditions.precipitation * PERCENT,
          conditions.temperature >= RAIN_FROM ? RAIN_REMARKS : SNOW_REMARKS,
        )}
        value={Math.round(conditions.precipitation * PERCENT)}
        min={0}
        max={PERCENT}
        step={SHARE_STEP}
        onChange={(value) => change({ precipitation: value / PERCENT })}
      />
      <SliderRow
        label="Wind"
        display={percent(conditions.wind)}
        hint={remark(conditions.wind * PERCENT, WIND_REMARKS)}
        value={Math.round(conditions.wind * PERCENT)}
        min={0}
        max={PERCENT}
        step={SHARE_STEP}
        onChange={(value) => change({ wind: value / PERCENT })}
      />
      <div>
        <SliderRow
          label="Intonation (alle)"
          display={percent(average)}
          hint="100 % sauber - 0 % bis zu einem Halbton daneben"
          value={Math.round(average * PERCENT)}
          min={0}
          max={PERCENT}
          step={SHARE_STEP}
          onChange={(value) =>
            change({ intonation: players.map(() => value / PERCENT) })
          }
        />
        <details className="mt-2 text-sm">
          <summary className="text-accent cursor-pointer">
            Pro Bläser einstellen
          </summary>
          <div className="mt-2 flex flex-col gap-2">
            {players.map((player, index) => (
              <SliderRow
                key={index}
                label={player.voice}
                display={percent(intonation[index])}
                value={Math.round(intonation[index] * PERCENT)}
                min={0}
                max={PERCENT}
                step={SHARE_STEP}
                onChange={(value) =>
                  change({
                    intonation: intonation.map((old, other) =>
                      other === index ? value / PERCENT : old,
                    ),
                  })
                }
              />
            ))}
          </div>
        </details>
      </div>
    </div>
  );
}

function percent(fraction: number): string {
  return `${Math.round(fraction * PERCENT)} %`;
}

/** The remark for a value: the first whose limit the value does not pass. */
function remark(value: number, remarks: readonly Remark[]): string {
  const found = remarks.find((candidate) => value <= candidate.upTo);
  return (found ?? remarks[remarks.length - 1]).text;
}
