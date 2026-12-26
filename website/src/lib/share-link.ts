/**
 * Links that carry a whole tune: it is packed into the part behind the `#`,
 * which browsers never send to a server.
 *
 * @module
 */

/** A file as it travels in a link. */
export type SharedTune = { name: string; text: string };

/** What the part of the link with the tune starts with. */
const MARK = "#tune=";

/** How the text is packed. */
const PACKING = "deflate-raw";

/** The most a tune may take up unpacked, in bytes - no tune is that long. */
const MOST_BYTES = 4_000_000;

/** How many bytes are turned into letters at once. */
const CHUNK = 4096;

/** The letters of base64 that a link cannot have, and what stands for them. */
const PLUS = /\+/g;
const SLASH = /\//g;
const PADDING = /=+$/;
const DASH = /-/g;
const UNDERSCORE = /_/g;

/**
 * Makes a link that opens a tune.
 *
 * @param page - the address of the program
 * @param tune - the file to share
 * @returns the link with the packed tune in it
 */
export async function shareLink(
  page: string,
  { name, text }: SharedTune,
): Promise<string> {
  const packed = await throughStream(
    new TextEncoder().encode(JSON.stringify([name, text])),
    new CompressionStream(PACKING),
  );
  let letters = "";
  for (let at = 0; at < packed.length; at += CHUNK) {
    letters += String.fromCharCode(...packed.subarray(at, at + CHUNK));
  }
  return (
    page +
    MARK +
    btoa(letters).replace(PLUS, "-").replace(SLASH, "_").replace(PADDING, "")
  );
}

/** Whether the part of an address behind the `#` holds a tune. */
export function isShareHash(hash: string): boolean {
  return hash.startsWith(MARK);
}

/**
 * Unpacks the tune of a link.
 *
 * @param hash - the part of the address from the `#` on
 * @returns the file - null if the link is damaged or no tune is in it
 */
export async function readShareHash(hash: string): Promise<SharedTune | null> {
  let tune: SharedTune | null = null;
  try {
    const letters = atob(
      hash.slice(MARK.length).replace(DASH, "+").replace(UNDERSCORE, "/"),
    );
    const bytes = await throughStream(
      Uint8Array.from(letters, (letter) => letter.charCodeAt(0)),
      new DecompressionStream(PACKING),
    );
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (Array.isArray(data)) {
      const [name, text] = data as unknown[];
      tune =
        typeof name === "string" && typeof text === "string"
          ? { name, text }
          : null;
    }
  } catch {
    // Cut off or typed by hand - there is no tune to open.
  }
  return tune;
}

/** Sends bytes through a stream, up to the most a tune may have. */
async function throughStream(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  let next = await reader.read();
  while (!next.done) {
    parts.push(next.value);
    size += next.value.length;
    if (size > MOST_BYTES) {
      await reader.cancel();
      throw new Error("The tune of the link is too long.");
    }
    next = await reader.read();
  }
  const whole = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}
