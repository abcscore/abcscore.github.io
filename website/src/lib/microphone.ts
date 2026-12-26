/**
 * Listening to the microphone for the note that is played.
 *
 * @module
 */
import { detectPitch } from "./pitch-detection";

/** How much sound is looked at, in samples - enough for a tuba. */
const WINDOW = 4096;

/** How often it is looked at, in milliseconds. */
const PERIOD = 50;

/**
 * Listens until told to stop. The sound stays in the program.
 *
 * @param onPitch - told the pitch in hertz many times a second, null while
 *   there is none
 * @returns ends the listening
 * @throws if there is no microphone or the user does not allow it
 */
export async function listenToPitch(
  onPitch: (frequency: number | null) => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      // Made for speech, they would bend and cut the tones.
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  const samples = new Float32Array(WINDOW);
  analyser.fftSize = WINDOW;
  context.createMediaStreamSource(stream).connect(analyser);
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    onPitch(detectPitch(samples, context.sampleRate));
  }, PERIOD);
  return () => {
    window.clearInterval(timer);
    stream.getTracks().forEach((track) => track.stop());
    void context.close();
  };
}
