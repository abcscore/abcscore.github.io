/**
 * Runs after the build: writes the names of all files the program consists
 * of into its service worker, so that it starts without the internet.
 *
 * @module
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const OUT = "out";
const WORKER = path.join(OUT, "sw.js");

/**
 * The simulator and the privacy page stand on their own, the sounds are kept by the program once
 * they were heard, the others are never asked for.
 */
const LEFT_OUT =
  /^(?:wbs|datenschutz|sounds|404|_not-found)(?:\/|\.)|^sw\.js$|^sitemap\.xml$|^opengraph-image|\.(?:txt|map)$/;

const files = readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) =>
    path
      .relative(OUT, path.join(entry.parentPath, entry.name))
      .replaceAll(path.sep, "/"),
  )
  .filter((file) => !LEFT_OUT.test(file))
  .sort();

const hash = createHash("sha256");
for (const file of files) {
  hash.update(file).update(readFileSync(path.join(OUT, file)));
}

const addresses = files.map((file) => (file === "index.html" ? "./" : file));
const worker = readFileSync(WORKER, "utf8")
  .replace("const FILES = [];", `const FILES = ${JSON.stringify(addresses)};`)
  .replace('const BUILD = "dev";', `const BUILD = "${hash.digest("hex")}";`);
writeFileSync(WORKER, worker);
console.log(`Service worker: ${files.length} files work offline.`);
