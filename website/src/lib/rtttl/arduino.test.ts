import { describe, expect, it } from "vitest";
import { exportArduino } from "./arduino";

const ABC = "X:1\nT:Lied\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nA c3/2 z/ ^c |]\n";

describe("exportArduino", () => {
  it("writes frequencies and durations", () => {
    const sketch = exportArduino(ABC, "1", "x") ?? "";
    expect(sketch).toContain("// Lied\n");
    expect(sketch).toContain(
      "{440, 500}, {523, 750}, {0, 250}, {554, 500}\n};",
    );
    expect(sketch).toContain("tone(BUZZER_PIN, frequency,");
  });

  it("knows voices without notes", () => {
    expect(exportArduino("X:1\nK:C\nz4 |]\n", "1", "x")).toBeNull();
  });
});
