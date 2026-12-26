import { describe, expect, it } from "vitest";
import { blobId, markOf, sameGitState } from "./git-status";
import type { GitState } from "./git-status";

function state(branch: string, marks: GitState["marks"]): GitState {
  return { head: "1", branch, tree: new Map(), ignored: new Map(), marks };
}

describe("blobId", () => {
  it("gives a text the id git gives it", async () => {
    expect(await blobId("")).toBe("e69de29bb2d1d6434b8b29ae775ad8c2e48c5391");
    expect(await blobId("hello\n")).toBe(
      "ce013625030ba8dba906f756967f9e9ca394464a",
    );
  });
});

describe("markOf", () => {
  it("marks a file whose ids are all different from the commit", () => {
    expect(markOf("a", ["b", "c"])).toBe("M");
  });

  it("leaves a file alone that matches in one way to end its lines", () => {
    expect(markOf("a", ["b", "a"])).toBeNull();
  });
});

describe("sameGitState", () => {
  it("compares branch and marks", () => {
    expect(
      sameGitState(state("main", { a: "M" }), state("main", { a: "M" })),
    ).toBe(true);
    expect(sameGitState(state("main", { a: "M" }), state("main", {}))).toBe(
      false,
    );
    expect(sameGitState(state("main", {}), state("work", {}))).toBe(false);
    expect(sameGitState(null, null)).toBe(true);
    expect(sameGitState(null, state("main", {}))).toBe(false);
  });
});
