/**
 * One labelled slider of the simulator.
 *
 * @module
 */
import type { ReactElement } from "react";
import { RangeInput } from "@/components/range-input";

type SliderRowProps = {
  label: string;
  /** The value as shown, with its unit. */
  display: string;
  /** A remark on the current value. */
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
};

/** A slider with its name, value and a remark on what that value means. */
export function SliderRow({
  label,
  display,
  hint,
  value,
  min,
  max,
  step = 1,
  onChange,
}: SliderRowProps): ReactElement {
  return (
    <label className="block text-sm">
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums">{display}</span>
      </span>
      <RangeInput
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
        className="mt-1 w-full"
      />
      {hint ? (
        <span className="text-ink-soft block text-xs">{hint}</span>
      ) : null}
    </label>
  );
}
