/**
 * Tests for dragging notes with the mouse.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { draggedSteps } from "./note-drag";

describe("draggedSteps", () => {
  it("counts the steps of the staff, down the page", () => {
    expect(draggedSteps(3.875, 1)).toBe(1);
    expect(draggedSteps(-2 * 3.875, 1)).toBe(-2);
  });

  it("goes by the size the sheet is shown in", () => {
    // Shown at half its size, half the way is a step.
    expect(draggedSteps(3.875, 0.5)).toBe(2);
    expect(draggedSteps(3.875, 2)).toBe(1);
    expect(draggedSteps(3.875, 4)).toBe(0);
  });

  it("does not take a shaky click for a drag", () => {
    expect(draggedSteps(-1, 1)).toBe(0);
    expect(Object.is(draggedSteps(-1, 1), 0)).toBe(true);
  });
});
