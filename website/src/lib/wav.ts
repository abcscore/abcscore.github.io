/**
 * Writing sound as a WAV file.
 *
 * @module
 */

/** What a WAV file is made of: 16 bits a sample, uncompressed. */
const BITS = 16;
const PCM = 1;
const BYTES_PER_SAMPLE = 2;

/** The largest sample there is. */
const PEAK = 0x7fff;

/** The parts of the header, by where they start and how long they are. */
const HEADER_SIZE = 44;
const FORMAT_SIZE = 16;
const RIFF_REST = 36;

/**
 * Writes channels of sound as a WAV file.
 *
 * @param channels - the samples of each channel from -1 to 1, equally many
 * @param sampleRate - samples a second
 * @returns the bytes of the file
 */
export function encodeWav(
  channels: readonly Float32Array[],
  sampleRate: number,
): Uint8Array<ArrayBuffer> {
  const length = channels[0]?.length ?? 0;
  const frame = channels.length * BYTES_PER_SAMPLE;
  const size = length * frame;
  const bytes = new Uint8Array(HEADER_SIZE + size);
  const view = new DataView(bytes.buffer);
  let at = 0;
  const text = (value: string): void => {
    for (const letter of value) {
      view.setUint8(at++, letter.charCodeAt(0));
    }
  };
  const short = (value: number): void => {
    view.setInt16(at, value, true);
    at += Int16Array.BYTES_PER_ELEMENT;
  };
  const long = (value: number): void => {
    view.setUint32(at, value, true);
    at += Uint32Array.BYTES_PER_ELEMENT;
  };
  text("RIFF");
  long(RIFF_REST + size);
  text("WAVEfmt ");
  long(FORMAT_SIZE);
  short(PCM);
  short(channels.length);
  long(sampleRate);
  long(sampleRate * frame);
  short(frame);
  short(BITS);
  text("data");
  long(size);
  for (let index = 0; index < length; index++) {
    for (const channel of channels) {
      short(Math.round(Math.max(-1, Math.min(1, channel[index])) * PEAK));
    }
  }
  return bytes;
}
