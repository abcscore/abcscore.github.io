/**
 * Tests for where unsaved changes go that a crash left behind.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import type { Draft } from "./draft-store";
import { placeOfDraft } from "./draft-store";

const DRAFT: Draft = {
  tabId: "folder:Noten:a.abc",
  rootId: "Noten",
  libraryId: "Noten:a.abc",
  handle: null,
  fileName: "a.abc",
  text: "new",
  saved: "old",
};

describe("placeOfDraft", () => {
  it("goes back into its file", () => {
    expect(placeOfDraft(DRAFT, "old", false)).toBe("file");
  });

  it("tells when the file was changed in the meantime", () => {
    expect(placeOfDraft(DRAFT, "other", false)).toBe("changedFile");
  });

  it("is done when the file holds the changes already", () => {
    expect(placeOfDraft(DRAFT, "new", false)).toBe("done");
  });

  it("waits for its folder, and opens on its own without one", () => {
    expect(placeOfDraft(DRAFT, null, true)).toBe("wait");
    expect(placeOfDraft(DRAFT, null, false)).toBe("loose");
  });

  it("keeps the way back to a single file", () => {
    const single = { ...DRAFT, rootId: null, libraryId: null };
    expect(placeOfDraft(single, null, false)).toBe("file");
  });
});
