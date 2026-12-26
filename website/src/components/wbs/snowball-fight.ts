/**
 * What flies across the stage: the snowball the user throws, the one an
 * annoyed player throws back - and the tomatoes of an annoyed audience.
 *
 * @module
 */

import type { Aim } from "@/lib/wbs/snowball";

/** A point on the screen, as pointer events give it. */
export type ScreenPoint = { clientX: number; clientY: number };

/** How the user's snowball flies: from below the middle, shrinking. */
const THROW = { milliseconds: 260, startSize: 3.2, below: 40 };
/** How the ball thrown back flies: it grows until it fills the view. */
const REVENGE = { milliseconds: 420, startSize: 0.4, endSize: 28 };
/** A miss: the ball grows less and leaves at the side, a little upwards. */
const MISS = { milliseconds: 520, endSize: 9, aside: 0.75, up: 0.35 };
/** A fumble: the ball drops by this share of the height of the stage. */
const FUMBLE = { milliseconds: 380, aside: 14, down: 0.27 };
/** How a tomato flies: up from the audience, slower than a snowball. */
const TOMATO = { milliseconds: 480, startSize: 2.4, below: 30 };
const HALF = 0.5;

/** How a flight is timed. */
type Timing = { duration: number; easing: string };

/**
 * Throws a snowball from the front of the stage at a point.
 *
 * @param stage - the stage the ball flies over
 * @param target - where it is thrown at
 * @returns a promise that settles when the ball has landed and burst
 */
export function flySnowball(
  stage: HTMLElement,
  target: ScreenPoint,
): Promise<void> {
  const frame = stage.getBoundingClientRect();
  const x = target.clientX - frame.left;
  const y = target.clientY - frame.top;
  const ball = place(stage, "wbs-throw", x, y);
  const fromX = frame.width * HALF - x;
  const fromY = frame.height + THROW.below - y;
  const flight = ball.animate(
    [
      { translate: `${fromX}px ${fromY}px`, scale: THROW.startSize },
      { translate: "0 0", scale: 1 },
    ],
    { duration: THROW.milliseconds, easing: "ease-out" },
  );
  return flight.finished.then(() => {
    ball.remove();
    const burst = place(stage, "wbs-impact", x, y);
    burst.addEventListener("animationend", () => burst.remove());
  });
}

/**
 * Lets the audience throw a tomato at a point; it leaves a red splat.
 *
 * @param stage - the stage the tomato flies over
 * @param target - where it is thrown at
 * @param from - where along the front of the stage it comes from, 0 to 1
 * @param delay - how long it waits before it flies, in milliseconds
 * @returns a promise that settles when the tomato has landed
 */
export function flyTomato(
  stage: HTMLElement,
  target: ScreenPoint,
  from: number,
  delay: number,
): Promise<void> {
  const frame = stage.getBoundingClientRect();
  const x = target.clientX - frame.left;
  const y = target.clientY - frame.top;
  const tomato = place(stage, "wbs-throw wbs-tomato", x, y);
  const fromX = frame.width * from - x;
  const fromY = frame.height + TOMATO.below - y;
  const flight = tomato.animate(
    [
      { translate: `${fromX}px ${fromY}px`, scale: TOMATO.startSize },
      { translate: "0 0", scale: 1 },
    ],
    {
      duration: TOMATO.milliseconds,
      delay,
      easing: "ease-out",
      fill: "backwards",
    },
  );
  return flight.finished.then(() => {
    tomato.remove();
    const splat = place(stage, "wbs-tomato-splat", x, y);
    splat.addEventListener("animationend", () => splat.remove());
  });
}

/**
 * Lets a player throw a snowball back at the viewer.
 *
 * @param stage - the stage the ball flies out of
 * @param from - where the hand lets go of the ball
 * @param aim - "hit": it flies out of the picture and leaves the view
 *   covered in snow for a moment; "miss": it flies past, out at the side;
 *   "fumble": it slips out of the hand and drops to the ground
 */
export function throwBack(
  stage: HTMLElement,
  from: ScreenPoint,
  aim: Aim,
): void {
  const frame = stage.getBoundingClientRect();
  const x = from.clientX - frame.left;
  const y = from.clientY - frame.top;
  const ball = place(stage, "wbs-throw wbs-thrown-back", x, y);
  // A miss goes out at the side the player stands nearer to.
  const aside = (x < frame.width * HALF ? -1 : 1) * frame.width * MISS.aside;
  const flights: Record<Aim, { frames: Keyframe[]; timing: Timing }> = {
    hit: {
      frames: [{ scale: REVENGE.startSize }, { scale: REVENGE.endSize }],
      timing: { duration: REVENGE.milliseconds, easing: "ease-in" },
    },
    miss: {
      frames: [
        { scale: REVENGE.startSize, translate: "0 0" },
        {
          scale: MISS.endSize,
          translate: `${aside}px ${-frame.height * MISS.up}px`,
        },
      ],
      timing: { duration: MISS.milliseconds, easing: "ease-in" },
    },
    fumble: {
      frames: [
        { scale: 1, translate: "0 0" },
        {
          scale: 1,
          translate: `${FUMBLE.aside}px ${frame.height * FUMBLE.down}px`,
        },
      ],
      timing: { duration: FUMBLE.milliseconds, easing: "ease-in" },
    },
  };
  const landings: Record<Aim, () => void> = {
    hit: () => {
      const splat = document.createElement("div");
      splat.className = "wbs-revenge";
      splat.addEventListener("animationend", () => splat.remove());
      stage.append(splat);
    },
    miss: () => undefined,
    fumble: () => {
      const burst = place(
        stage,
        "wbs-impact",
        x + FUMBLE.aside,
        y + frame.height * FUMBLE.down,
      );
      burst.addEventListener("animationend", () => burst.remove());
    },
  };
  ball.animate(flights[aim].frames, flights[aim].timing).finished.then(
    () => {
      ball.remove();
      landings[aim]();
    },
    () => ball.remove(),
  );
}

/**
 * Where a point on the screen lies in the drawing of a figure.
 *
 * @param figure - the SVG of the figure
 * @param point - the point on the screen
 * @returns the point in the units of the drawing - far outside if the
 *   drawing is not on screen
 */
export function figurePoint(
  figure: SVGSVGElement,
  point: ScreenPoint,
): { x: number; y: number } {
  const matrix = figure.getScreenCTM();
  const spot = matrix
    ? new DOMPoint(point.clientX, point.clientY).matrixTransform(
        matrix.inverse(),
      )
    : new DOMPoint(-Infinity, -Infinity);
  return { x: spot.x, y: spot.y };
}

/**
 * Where a point of the drawing of a figure lies on the screen.
 *
 * @param figure - the SVG of the figure
 * @param x - the point, in the units of the drawing
 * @param y - the same, from the top down
 * @returns the point on the screen - the corner if the drawing is not shown
 */
export function screenPoint(
  figure: SVGSVGElement,
  x: number,
  y: number,
): ScreenPoint {
  const matrix = figure.getScreenCTM();
  const spot = matrix
    ? new DOMPoint(x, y).matrixTransform(matrix)
    : new DOMPoint(0, 0);
  return { clientX: spot.x, clientY: spot.y };
}

/** Puts an element for a ball or its burst on the stage. */
function place(
  stage: HTMLElement,
  className: string,
  x: number,
  y: number,
): HTMLElement {
  const element = document.createElement("span");
  element.className = className;
  element.style.left = `${x}px`;
  element.style.top = `${y}px`;
  stage.append(element);
  return element;
}
