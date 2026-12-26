/**
 * Dragging a note of a sheet up and down the staff.
 *
 * @remarks
 * abcjs can do this itself, but goes wrong as soon as the sheet is shown
 * larger or smaller than it was drawn: it mixes up the two sizes.
 *
 * @module
 */

/** The distance of two places on the staff, as abcjs draws it. */
const STEP = 3.875;

/** What can be dragged. */
const DRAGGABLE = ".abcjs-note";

/** A note that is held. */
type Held = {
  note: SVGElement;
  /** Where it was taken, in pixels below the top of the sheet. */
  from: number;
  steps: number;
};

/** A sheet whose notes can be dragged. */
export type DraggableSheet = {
  /** How far the held note was dragged, in steps down the page. */
  steps: () => number;
};

/**
 * Lets the notes of a sheet follow the mouse or the finger.
 *
 * @param host - what holds the drawing
 */
export function draggable(host: HTMLElement): DraggableSheet {
  let held: Held | null = null;

  function take(event: MouseEvent | TouchEvent): void {
    letGo();
    const { target } = event;
    const note =
      target instanceof Element ? target.closest<SVGElement>(DRAGGABLE) : null;
    const place = placeOf(event);
    if (note && place !== null) {
      held = { note, from: place - topOf(host), steps: 0 };
    }
  }

  function move(event: MouseEvent | TouchEvent): void {
    const place = placeOf(event);
    if (held && place === null) {
      // The button was released somewhere outside.
      letGo();
    } else if (held && place !== null) {
      // From the top of the sheet: scrolling it does not move the note.
      const way = place - topOf(host) - held.from;
      held.steps = draggedSteps(way, scaleOf(host));
      held.note.setAttribute("transform", `translate(0,${held.steps * STEP})`);
    }
  }

  function letGo(): void {
    held?.note.removeAttribute("transform");
    held = null;
  }

  // Ahead of abcjs, which reports the click when the button is released.
  const options = { capture: true, passive: true };
  host.addEventListener("mousedown", take, options);
  host.addEventListener("touchstart", take, options);
  host.addEventListener("mousemove", move, options);
  host.addEventListener("touchmove", move, options);
  return { steps: () => held?.steps ?? 0 };
}

/**
 * How many steps of the staff a way on the screen is.
 *
 * @param way - the way down the page in pixels, negative for up
 * @param scale - how large the sheet is shown, 1 for as it was drawn
 */
export function draggedSteps(way: number, scale: number): number {
  // Adding 0 turns the -0 of a small way up into 0.
  return Math.round(way / scale / STEP) + 0;
}

/** Where the mouse or finger is, null if nothing is pressed. */
function placeOf(event: MouseEvent | TouchEvent): number | null {
  const point = "touches" in event ? event.touches[0] : event;
  const pressed = "touches" in event || (event.buttons & 1) === 1;
  return pressed && point ? point.clientY : null;
}

function topOf(host: HTMLElement): number {
  return host.getBoundingClientRect().top;
}

/** How large the sheet is shown compared to how it was drawn. */
function scaleOf(host: HTMLElement): number {
  const sheet = host.querySelector("svg");
  const drawn = sheet?.viewBox.baseVal?.width ?? 0;
  return sheet && drawn > 0 ? sheet.getBoundingClientRect().width / drawn : 1;
}
