/**
 * Types for a part of abcjs it does not describe itself.
 *
 * @module
 */
declare module "abcjs/src/synth/sounds-cache" {
  /** The notes of the instruments that are loaded, or about to be. */
  const soundsCache: Record<
    string,
    Record<
      string,
      Promise<{
        instrument: string;
        name: string;
        status: "loaded";
        audioBuffer: AudioBuffer;
      }>
    >
  >;
  export default soundsCache;
}
