/**
 * Tests for finding what is wrong with an ABC text.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { findAbcProblems, fixAbcProblems } from "./abc-problems";

/** The head of a tune in 4/4 with eighths as the unit. */
const HEAD = "X:1\nM:4/4\nL:1/8\nK:C\n";

/** The kinds of the problems of a tune body under {@link HEAD}. */
function kindsOf(body: string): string[] {
  return findAbcProblems(HEAD + body).map((problem) => problem.kind);
}

/** A text after the fix of its first problem that has one. */
function applied(abc: string): string {
  const fix = findAbcProblems(abc).find((problem) => problem.fix)?.fix;
  return fix ? abc.slice(0, fix.start) + fix.text + abc.slice(fix.end) : abc;
}

/** A tune body under {@link HEAD} after the fix of its first problem. */
function fixed(body: string): string {
  return applied(HEAD + body);
}

describe("findAbcProblems", () => {
  it("finds nothing in a sound tune", () => {
    expect(findAbcProblems(`${HEAD}c4 d4 | e8 |]\n`)).toEqual([]);
  });

  it("finds nothing in an empty text", () => {
    expect(findAbcProblems("  \n")).toEqual([]);
  });

  it("reports a measure that is too long with its place", () => {
    const [problem] = findAbcProblems(`${HEAD}c4 d4 | c4 d4 e2 | c8 |]\n`);
    expect(problem).toMatchObject({
      kind: "measureLong",
      line: 5,
      column: 9,
      found: "5/4",
      expected: "4/4",
    });
    expect((HEAD + "c4 d4 | c4 d4 e2").slice(problem.start, problem.end)).toBe(
      "c4 d4 e2",
    );
  });

  it("reports a measure that is too short", () => {
    const [problem] = findAbcProblems(`${HEAD}c4 d4 | c4 d | c8 |]\n`);
    expect(problem).toMatchObject({
      kind: "measureShort",
      found: "5/8",
      expected: "8/8",
    });
  });

  it("accepts a pickup and a short last measure", () => {
    expect(kindsOf("G2 | c4 d4 | e6 |]\n")).toEqual([]);
  });

  it("accepts short measures beside a repeat and an ending", () => {
    expect(kindsOf("c4 d4 | e6 :: G2 | c4 d4 |1 e6 :|2 e8 |]\n")).toEqual([]);
  });

  it("accepts what stands after the last bar line", () => {
    expect(kindsOf("c4 d4 | e2\n")).toEqual([]);
  });

  it("counts tuplets, chords and rests", () => {
    expect(kindsOf("(3cde [ce]2 z4 | c8 |]\n")).toEqual([]);
  });

  it("follows a change of the meter", () => {
    expect(kindsOf("c8 |[M:3/4] c6 | c8 | c6 |]\n")).toEqual(["measureLong"]);
  });

  it("knows the meters written as a sign", () => {
    const head = "X:1\nM:C|\nL:1/8\nK:C\n";
    const [problem] = findAbcProblems(`${head}c8 | c8 c4 | c8 |]\n`);
    expect(problem).toMatchObject({ found: "3/2", expected: "2/2" });
  });

  it("does not count a tune in free meter", () => {
    expect(
      findAbcProblems("X:1\nM:none\nL:1/8\nK:C\nc4 | c12 | c2 |]\n"),
    ).toEqual([]);
  });

  it("does not count a rest of several measures", () => {
    expect(kindsOf("c8 | Z4 | c8 |]\n")).toEqual([]);
  });

  it("counts every voice on its own", () => {
    const body = "V:1\nc8 | c8 |]\nV:2\nc8 | c4 c4 c4 |]\n";
    const problems = findAbcProblems(HEAD + body);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ kind: "measureLong", line: 8 });
  });

  it("reports what the notation library cannot read", () => {
    const [problem] = findAbcProblems(`${HEAD}c4 # d4 | c8 |]\n`);
    expect(problem).toMatchObject({
      kind: "syntax",
      line: 5,
      column: 4,
      detail: "Unknown character ignored",
    });
    expect((HEAD + "c4 # d4").slice(problem.start, problem.end)).toBe("#");
  });

  it("lists the problems in the order of the text", () => {
    const starts = findAbcProblems(`${HEAD}c4 # d4 d2 | c4 | c8 |]\n`).map(
      (problem) => problem.start,
    );
    expect(starts).toEqual([...starts].sort((one, other) => one - other));
    expect(starts).toHaveLength(3);
  });

  it("tells errors from warnings", () => {
    const severities = findAbcProblems(`${HEAD}c4 # d4 d2 | c8 |]\n`).map(
      (problem) => problem.severity,
    );
    expect(severities).toEqual(["warning", "error"]);
  });

  it("suggests to remove what cannot be read", () => {
    expect(fixed("c4 # d4 | c8 |]\n")).toBe(`${HEAD}c4  d4 | c8 |]\n`);
  });

  it("suggests the rest that fills a short measure", () => {
    expect(fixed("c8 | c4 d | c8 |]\n")).toBe(`${HEAD}c8 | c4 d z3 | c8 |]\n`);
    expect(fixed("c8 | c4 d3 | c8 |]\n")).toBe(`${HEAD}c8 | c4 d3 z | c8 |]\n`);
    expect(fixed("c8 | c4 d3 c/ | c8 |]\n")).toBe(
      `${HEAD}c8 | c4 d3 c/ z1/2 | c8 |]\n`,
    );
  });

  it("writes the rest in the unit note length of its place", () => {
    const abc = "X:1\nM:3/4\nL:1/4\nK:C\nc3 | c | c3 |]\n";
    const [problem] = findAbcProblems(abc);
    expect(problem.fix).toMatchObject({ kind: "fillRest", text: " z2" });
  });

  it("suggests the bar line that splits a long measure", () => {
    expect(fixed("c8 | c4 d4 e4 f4 | c8 |]\n")).toBe(
      `${HEAD}c8 | c4 d4 | e4 f4 | c8 |]\n`,
    );
  });

  it("suggests nothing where no note starts on the bar line", () => {
    const [problem] = findAbcProblems(`${HEAD}c8 | c6 d4 | c8 |]\n`);
    expect(problem.fix).toBeNull();
  });

  it("fixes everything at once", () => {
    const abc = `${HEAD}c8 | c4 d4 e4 f4 | c4 # d2 | c8 |]\n`;
    expect(fixAbcProblems(abc, findAbcProblems(abc))).toBe(
      `${HEAD}c8 | c4 d4 | e4 f4 | c4  d2 z2 | c8 |]\n`,
    );
  });

  it("leaves a sound tune behind after its fixes", () => {
    let abc = `${HEAD}c8 | c4 d4 e4 f4 | c4 # d2 | c8 |]\n`;
    for (let round = 0; round < 5 && findAbcProblems(abc).length; round++) {
      abc = applied(abc);
    }
    expect(findAbcProblems(abc)).toEqual([]);
  });
});
