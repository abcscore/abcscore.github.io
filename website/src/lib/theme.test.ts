/**
 * Tests for the colour scheme.
 *
 * @module
 */
import { describe, expect, it } from "vitest";
import { otherTheme, serverTheme } from "./theme";

describe("the colour scheme", () => {
  it("is light where there is no browser to ask", () => {
    expect(serverTheme()).toBe("light");
  });

  it("switches between light and dark", () => {
    expect(otherTheme("light")).toBe("dark");
    expect(otherTheme("dark")).toBe("light");
  });
});
