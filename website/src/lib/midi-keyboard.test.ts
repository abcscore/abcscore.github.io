import { describe, expect, it } from "vitest";
import { keyReader } from "./midi-keyboard";

describe("keyReader", () => {
  it("tells single keys and those pressed while others are held", () => {
    const keys: [number, boolean][] = [];
    const read = keyReader((pitch, chord) => keys.push([pitch, chord]));
    const send = (...bytes: number[]): void => read(new Uint8Array(bytes));
    send(0x90, 60, 80);
    send(0x90, 64, 80);
    send(0x80, 60, 0);
    // Let go with a velocity of 0, on another channel.
    send(0x93, 64, 0);
    send(0x93, 67, 1);
    send(0xf8);
    read(null);
    expect(keys).toEqual([
      [60, false],
      [64, true],
      [67, false],
    ]);
  });
});
