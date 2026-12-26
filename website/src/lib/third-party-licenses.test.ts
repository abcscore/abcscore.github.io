/**
 * Tests for the list of licenses of the software from others.
 *
 * @module
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import packageInfo from "../../package.json";

const NOTICES = readFileSync("public/third-party-licenses.txt", "utf8");

describe("third-party-licenses.txt", () => {
  it("is up to date with the installed packages (npm run licenses)", () => {
    expect(() =>
      execFileSync(process.execPath, ["scripts/list-licenses.mjs", "--check"]),
    ).not.toThrow();
  });

  it.each([...Object.keys(packageInfo.dependencies), "tauri"])(
    "names %s",
    (name) => {
      expect(NOTICES).toContain(`\n${name} - `);
    },
  );
});
