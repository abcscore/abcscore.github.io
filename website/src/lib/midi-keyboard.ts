/**
 * Listening to a MIDI keyboard that is connected to the computer.
 *
 * @module
 */

/** The upper half of the first byte of a message says what happened. */
const KIND = 0xf0;
const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;

/** Told about a pressed key: its pitch, and whether others are held. */
export type KeyListener = (pitch: number, chord: boolean) => void;

/**
 * Starts to listen to all connected keyboards, also those that are plugged
 * in later.
 *
 * @param onKey - told about every pressed key
 * @returns a function that ends the listening
 * @throws if the user or the browser does not allow it
 */
export async function listenToMidi(onKey: KeyListener): Promise<() => void> {
  const access = await navigator.requestMIDIAccess();
  const read = keyReader(onKey);
  const listen = (event: MIDIMessageEvent): void => read(event.data);
  const connect = (): void =>
    access.inputs.forEach((input) => {
      input.onmidimessage = listen;
    });
  connect();
  access.onstatechange = connect;
  return () => {
    access.onstatechange = null;
    access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
  };
}

/**
 * Makes sense of the messages of a keyboard.
 *
 * @param onKey - told about every pressed key
 * @returns takes the bytes of one message
 */
export function keyReader(
  onKey: KeyListener,
): (message: Uint8Array | null) => void {
  const held = new Set<number>();
  return (message) => {
    const [status = 0, pitch = 0, velocity = 0] = message ?? [];
    const kind = status & KIND;
    if (kind === NOTE_ON && velocity > 0) {
      const chord = held.size > 0;
      held.add(pitch);
      onKey(pitch, chord);
    } else if (kind === NOTE_ON || kind === NOTE_OFF) {
      // Many keyboards let a key go with a note that has no velocity.
      held.delete(pitch);
    }
  };
}
