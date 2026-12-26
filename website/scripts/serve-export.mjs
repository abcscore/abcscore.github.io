/**
 * Serves the exported site (`out/`) for the browser tests, as GitHub Pages
 * does: a folder stands for the index.html in it.
 *
 * Usage: node scripts/serve-export.mjs <port>
 */
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../out", import.meta.url));
const [port] = process.argv.slice(2).map(Number);

const TYPES = {
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".mp3": "audio/mpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};
const OK = 200;
const NOT_FOUND = 404;

/** The file an address stands for - null if there is none. */
function fileOf(url) {
  const { pathname } = new URL(url, "http://localhost");
  const path = normalize(join(ROOT, decodeURIComponent(pathname)));
  const inside = path === ROOT || path.startsWith(ROOT + sep);
  const candidates = inside ? [path, join(path, "index.html")] : [];
  return (
    candidates.find((file) =>
      statSync(file, { throwIfNoEntry: false })?.isFile(),
    ) ?? null
  );
}

createServer((request, response) => {
  const file = fileOf(request.url ?? "/");
  response.writeHead(file ? OK : NOT_FOUND, {
    "Content-Type": TYPES[extname(file ?? "")] ?? "application/octet-stream",
  });
  if (file) {
    createReadStream(file).pipe(response);
  } else {
    response.end();
  }
}).listen(port, "127.0.0.1");
