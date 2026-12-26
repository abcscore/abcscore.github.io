import { describe, expect, it } from "vitest";
import { encodeWav } from "./wav";

describe("encodeWav", () => {
  it("writes the header and the samples of all channels in turn", () => {
    const bytes = encodeWav(
      [new Float32Array([0, 1]), new Float32Array([-1, 2])],
      8000,
    );
    const view = new DataView(bytes.buffer);
    const text = new TextDecoder().decode(bytes.slice(0, 44));
    expect(text.slice(0, 4)).toBe("RIFF");
    expect(text.slice(8, 16)).toBe("WAVEfmt ");
    expect(text.slice(36, 40)).toBe("data");
    expect(view.getUint32(4, true)).toBe(bytes.length - 8);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint32(28, true)).toBe(32000);
    expect(view.getUint32(40, true)).toBe(8);
    const samples = [44, 46, 48, 50].map((at) => view.getInt16(at, true));
    // What is too loud is cut off.
    expect(samples).toEqual([0, -32767, 32767, 32767]);
  });
});
