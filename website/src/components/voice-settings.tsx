/**
 * The voices of a tune: which are shown, which sound, and with what.
 *
 * @module
 */
import type { ReactElement } from "react";
import { useState } from "react";
import { RangeInput } from "@/components/range-input";
import { SoloIcon, SoundOffIcon, SoundOnIcon } from "@/components/icons";
import type { VoiceChoice, VoiceState } from "@/lib/abc-voices";
import { FULL_VOLUME } from "@/lib/abc-voices";
import { useTranslation } from "@/lib/i18n/use-translation";
import { MIDI_FAMILIES } from "@/lib/general-midi";

type VoiceSettingsProps = {
  voices: VoiceState[];
  /** The id of the only voice that sounds, null for all of them. */
  solo: string | null;
  /** The user wants to hear one voice alone - or null for all again. */
  onSolo: (id: string | null) => void;
  /** The user changed something about one voice. */
  onChange: (voice: VoiceState, change: Partial<VoiceChoice>) => void;
  /** The user picked one instrument for every voice, in every tune. */
  onChangeAllPrograms: (program: number) => void;
};

/** Value of the "all voices" choice while the voices differ. */
const MIXED = "";
/** What the instrument field of a drum part shows instead of a choice. */
const DRUMS = "drums";

/** How far one step of the volume goes, in percent. */
const VOLUME_STEP = 5;

/** The look of a round button that stays pressed. */
const TOGGLE =
  "border-line hover:border-ink-soft aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-30";

/** One row per voice: show it, mute it, its volume and its instrument. */
export function VoiceSettings({
  voices,
  solo,
  onSolo,
  onChange,
  onChangeAllPrograms,
}: VoiceSettingsProps): ReactElement {
  const t = useTranslation();
  const shown = voices.filter((voice) => !voice.hidden).length;
  const programs = new Set(voices.map((voice) => voice.program));
  const common = programs.size === 1 ? String(voices[0].program) : MIXED;

  return (
    <fieldset className="@container p-3">
      <legend className="sr-only">{t("editor.voices.label")}</legend>
      <label className="border-line mb-3 flex items-center justify-end gap-2 border-b pb-3 text-sm">
        <span className="text-ink-soft">
          {t("editor.voices.allInstrument")}
        </span>
        <select
          value={common}
          onChange={(event) => onChangeAllPrograms(Number(event.target.value))}
          className="border-line bg-paper w-36 shrink-0 rounded-md border px-2 py-1"
        >
          {common === MIXED ? (
            <option value={MIXED} disabled>
              {t("editor.voices.mixed")}
            </option>
          ) : null}
          {MIDI_FAMILIES.map((family) => (
            <optgroup key={family.nameKey} label={t(family.nameKey)}>
              {family.instruments.map((instrument) => (
                <option key={instrument.program} value={instrument.program}>
                  {t(instrument.labelKey)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <ul className="grid gap-x-6 gap-y-2 @3xl:grid-cols-2">
        {voices.map((voice) => (
          <li
            key={voice.id}
            className="flex flex-wrap items-center gap-2 text-sm"
          >
            <label className="flex min-w-0 grow basis-full cursor-pointer items-center gap-2 @md:basis-0">
              <input
                type="checkbox"
                checked={!voice.hidden}
                // The last voice stays - a tune without voices shows nothing.
                disabled={!voice.hidden && shown === 1}
                onChange={() => onChange(voice, { hidden: !voice.hidden })}
                className="accent-accent size-4"
              />
              <span
                className={`truncate ${voice.hidden ? "text-ink-soft" : ""}`}
              >
                {voice.label}
              </span>
            </label>
            <button
              type="button"
              disabled={voice.hidden}
              onClick={() => onChange(voice, { muted: !voice.muted })}
              aria-pressed={voice.muted}
              aria-label={t("editor.voices.muteLabel", { name: voice.label })}
              title={
                voice.muted
                  ? t("editor.voices.unmute")
                  : t("editor.voices.mute")
              }
              className={TOGGLE}
            >
              {voice.muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </button>
            <button
              type="button"
              disabled={voice.hidden || shown === 1}
              onClick={() => onSolo(solo === voice.id ? null : voice.id)}
              aria-pressed={solo === voice.id}
              title={t("editor.voices.solo")}
              aria-label={`${t("editor.voices.solo")}: ${voice.label}`}
              className={TOGGLE}
            >
              <SoloIcon />
            </button>
            <VolumeSlider
              label={t("editor.voices.volumeFor", { name: voice.label })}
              volume={voice.volume}
              disabled={voice.hidden}
              onChange={(volume) => onChange(voice, { volume })}
            />
            <select
              value={voice.percussion ? DRUMS : voice.program}
              disabled={voice.hidden || voice.percussion}
              onChange={(event) =>
                onChange(voice, { program: Number(event.target.value) })
              }
              aria-label={t("editor.voices.instrumentFor", {
                name: voice.label,
              })}
              className="border-line bg-paper w-36 shrink-0 rounded-md border px-2 py-1 disabled:opacity-30"
            >
              {voice.percussion ? (
                <option value={DRUMS}>{t("editor.voices.drums")}</option>
              ) : null}
              {MIDI_FAMILIES.map((family) => (
                <optgroup key={family.nameKey} label={t(family.nameKey)}>
                  {family.instruments.map((instrument) => (
                    <option key={instrument.program} value={instrument.program}>
                      {t(instrument.labelKey)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

/**
 * The volume of a voice.
 *
 * @remarks
 * The sound is worked out anew for it, so it is told only once the slider
 * is let go.
 */
function VolumeSlider({
  label,
  volume,
  disabled,
  onChange,
}: {
  label: string;
  volume: number;
  disabled: boolean;
  onChange: (volume: number) => void;
}): ReactElement {
  /** Where the slider is while it is moved, null while it rests. */
  const [moved, setMoved] = useState<number | null>(null);

  function letGo(): void {
    if (moved !== null && moved !== volume) {
      onChange(moved);
    }
    setMoved(null);
  }

  return (
    <label
      title={label}
      onPointerUp={letGo}
      onKeyUp={letGo}
      onBlur={letGo}
      className="flex shrink-0 items-center"
    >
      <span className="sr-only">{label}</span>
      <RangeInput
        value={moved ?? volume}
        min={0}
        max={FULL_VOLUME}
        step={VOLUME_STEP}
        disabled={disabled}
        onChange={setMoved}
        className="accent-accent w-20 disabled:opacity-30"
      />
    </label>
  );
}
