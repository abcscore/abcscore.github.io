/**
 * A slider that a finger cannot move by accident while scrolling the page.
 *
 * @module
 */
"use client";

import { useRef } from "react";
import type { PointerEvent, ReactElement } from "react";

type RangeInputProps = {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  onChange: (value: number) => void;
};

/** Width of the knob as the browsers draw it, in pixels. */
const KNOB_WIDTH = 16;
/** How far from the middle of the knob a finger still takes hold of it. */
const GRAB_RADIUS = 24;
/** How far a finger has to travel before it is clear where it is going. */
const DRAG_START = 6;

/** A finger that touched the knob and has not shown yet where it is going. */
type Touch = { x: number; y: number };

/**
 * A range input for mouse, keyboard and touch.
 *
 * @remarks
 * A finger has to start on the knob and drag it sideways to move it. A
 * touch anywhere else on the track, and one that goes up or down, is left
 * to the page, so that scrolling over a slider does not change its value.
 * Mouse and keyboard work as usual.
 */
export function RangeInput({
  value,
  min,
  max,
  step = 1,
  disabled,
  className,
  onChange,
}: RangeInputProps): ReactElement {
  /** Whether the gesture going on may change the value. */
  const armed = useRef(true);
  /** The finger on the knob, as long as it may still be scrolling. */
  const undecided = useRef<Touch | null>(null);

  function takeHold(event: PointerEvent<HTMLInputElement>): void {
    const finger = event.pointerType === "touch";
    const onKnob =
      Math.abs(event.clientX - knobCentre(event.currentTarget, value)) <=
      GRAB_RADIUS;
    armed.current = !finger;
    undecided.current =
      finger && onKnob ? { x: event.clientX, y: event.clientY } : null;
  }

  /** Takes a finger for dragging once it clearly goes sideways. */
  function follow(event: PointerEvent<HTMLInputElement>): void {
    const start = undecided.current;
    if (start) {
      const across = Math.abs(event.clientX - start.x);
      const along = Math.abs(event.clientY - start.y);
      if (Math.max(across, along) >= DRAG_START) {
        armed.current = across > along;
        undecided.current = null;
      }
    }
  }

  function letGo(): void {
    armed.current = true;
    undecided.current = null;
  }

  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onPointerDown={takeHold}
      onPointerMove={follow}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onChange={(event) => {
        // Without a call the input stays controlled at its old value.
        if (armed.current) {
          onChange(Number(event.target.value));
        }
      }}
      className={`touch-pan-y ${className ?? ""}`}
    />
  );
}

/**
 * Where the knob of a slider is on the screen.
 *
 * @param input - the slider
 * @param value - the value it shows
 * @returns the horizontal middle of the knob, in viewport pixels
 */
function knobCentre(input: HTMLInputElement, value: number): number {
  const box = input.getBoundingClientRect();
  const min = Number(input.min);
  const span = Number(input.max) - min;
  const share = span > 0 ? (value - min) / span : 0;
  return box.left + KNOB_WIDTH / 2 + share * (box.width - KNOB_WIDTH);
}
