import { describe, expect, it } from "vitest";
import { copyElements, hasCopiedElement, pasteElement } from "./note-clipboard";

describe("note clipboard", () => {
  it("pastes nothing before anything was copied", () => {
    expect(hasCopiedElement()).toBe(false);
    expect(pasteElement("C D |", { start: 0, end: 2 })).toBeNull();
  });

  it("pastes a copied element behind another one", () => {
    const abc = "C ^D2 E |";
    copyElements(abc, [{ start: 2, end: 6 }]);
    expect(hasCopiedElement()).toBe(true);
    const edit = pasteElement(abc, { start: 6, end: 8 });
    expect(edit).toEqual({ abc: "C ^D2 E ^D2 |", cursor: 8 });
  });

  it("puts a blank in front where there is none", () => {
    copyElements("C D", [{ start: 0, end: 1 }]);
    expect(pasteElement("E|", { start: 0, end: 1 })).toEqual({
      abc: "E C |",
      cursor: 2,
    });
  });
});
