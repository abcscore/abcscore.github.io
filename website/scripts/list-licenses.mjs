/**
 * Writes the licenses of all software from others that ABCScore ships into
 * `public/third-party-licenses.txt`: first the packages of the web program,
 * then the crates of the Windows program. Needs the Rust tools.
 *
 * With `--check` it writes nothing and fails if the first part is outdated.
 * To be run again after packages were added or updated.
 *
 * @module
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const NOTICES = "public/third-party-licenses.txt";
const MANIFEST = "src-tauri/Cargo.toml";
const TARGET = "x86_64-pc-windows-msvc";
/** Room for what cargo tells about all crates, in bytes. */
const CARGO_OUTPUT = 100_000_000;

/** These need more to build than what ends up in the program. */
const SHIPPED_OF_NEXT = ["@swc/helpers", "client-only", "styled-jsx"];

/** Packages of others that Next.js brings along inside its own. */
const INSIDE_NEXT = ["buffer", "process"];

const LICENSE_FILE = /^(?:licen[sc]e|copying|copyright|notice|unlicense)/i;
const SOURCE_FILE = /\.(?:[cm]?js|ts|rs|html)$/i;

const RULE = "=".repeat("Software from others in ABCScore".length);

const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

const HEAD = `Software from others in ABCScore
${RULE}

ABCScore itself is licensed under the GNU General Public License, version 3.
It contains the software listed here, which keeps its own licenses. The
instrument sounds have theirs in sounds/LICENSE.txt.
`;

const web = [HEAD, section("Web program", [...webPackages(), font()])].join(
  "\n",
);

if (process.argv.includes("--check")) {
  const kept = existsSync(NOTICES) ? readFileSync(NOTICES, "utf8") : "";
  if (!plain(kept).startsWith(plain(web))) {
    console.error(`${NOTICES} is outdated: npm run licenses`);
    process.exitCode = 1;
  }
} else {
  const crates = section("Windows program", [...windowsCrates(), rust()]);
  writeFileSync(NOTICES, `${web}\n${crates}`);
  console.log(`${NOTICES} written.`);
}

/** The packages the web program is made of, with what they need themselves. */
function webPackages() {
  const { packages } = readJson("package-lock.json");
  const found = new Map();

  function add(name, from) {
    const folder = folderOf(name, from, packages);
    const wanted =
      folder !== null && !name.startsWith("@types/") && !found.has(folder);
    if (wanted) {
      const entry = packages[folder];
      found.set(folder, describe(folder, entry.license));
      const needs =
        name === "next"
          ? SHIPPED_OF_NEXT
          : Object.keys({
              ...entry.dependencies,
              ...entry.optionalDependencies,
            });
      needs.forEach((need) => add(need, folder));
    }
  }

  Object.keys(packages[""].dependencies).forEach((name) => add(name, ""));
  const inside = INSIDE_NEXT.map((name) => {
    const folder = `node_modules/next/dist/compiled/${name}`;
    return describe(folder, readJson(`${folder}/package.json`).license);
  });
  return [...found.values(), ...inside];
}

/** Where a package lies that another one asks for - null if nowhere. */
function folderOf(name, from, packages) {
  let place = from;
  let folder = `${place ? `${place}/` : ""}node_modules/${name}`;
  while (!packages[folder] && place) {
    place = place.slice(0, Math.max(0, place.lastIndexOf("/node_modules/")));
    folder = `${place ? `${place}/` : ""}node_modules/${name}`;
  }
  return packages[folder] ? folder : null;
}

/** What has to be told about a package of the web program. */
function describe(folder, license) {
  const { name, author, repository } = readJson(`${folder}/package.json`);
  return {
    name,
    license,
    source: repository?.url ?? repository ?? "",
    authors: author?.name ?? author ?? "",
    texts: textsIn(folder, license),
  };
}

/** The font of the simulator, which comes from Google Fonts. */
function font() {
  return {
    name: "Mountains of Christmas (font)",
    license: "Apache-2.0",
    source: "https://github.com/googlefonts/mountainsofchristmas",
    authors:
      "Copyright (c) 2010 2011, Font Diner, Inc DBA Tart Workshop (diner@fontdiner.com)",
    texts: [],
  };
}

/** The crates the Windows program is made of. */
function windowsCrates() {
  const { packages, resolve } = JSON.parse(
    execFileSync(
      "cargo",
      [
        "metadata",
        "--locked",
        "--format-version=1",
        `--manifest-path=${MANIFEST}`,
        `--filter-platform=${TARGET}`,
      ],
      { encoding: "utf8", maxBuffer: CARGO_OUTPUT },
    ),
  );
  const nodes = new Map(resolve.nodes.map((node) => [node.id, node]));
  const found = new Set();

  function add(id) {
    if (!found.has(id)) {
      found.add(id);
      nodes
        .get(id)
        .deps.filter((need) => need.dep_kinds.some(({ kind }) => !kind))
        .forEach((need) => add(need.pkg));
    }
  }

  add(resolve.root);
  return packages
    .filter(({ id }) => found.has(id) && id !== resolve.root)
    .map((crate) => ({
      name: crate.name,
      license: crate.license,
      source: crate.repository ?? "",
      authors: crate.authors.join(", "),
      texts: textsIn(path.dirname(crate.manifest_path), crate.license),
    }));
}

/** The standard library of Rust, a part of every program written in it. */
function rust() {
  return {
    name: "Rust standard library",
    license: "MIT OR Apache-2.0",
    source: "https://github.com/rust-lang/rust",
    authors: "Copyright (c) The Rust Project Contributors",
    texts: [],
  };
}

/**
 * The license texts a package comes with. Where it may be used under the MIT
 * license among others, that one is enough.
 */
function textsIn(folder, license) {
  const files = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .filter((name) => LICENSE_FILE.test(name) && !SOURCE_FILE.test(name))
    .sort();
  const mit = isMitEnough(license)
    ? files.filter((name) => /mit/i.test(name))
    : [];
  return (mit.length > 0 ? mit : files).map((name) =>
    plain(readFileSync(path.join(folder, name), "utf8")).trim(),
  );
}

function isMitEnough(license) {
  return /\bMIT\b(?!-)/.test(license) && !/\bAND\b/.test(license);
}

/** A part of the list: every text once, below all that are licensed so. */
function section(title, entries) {
  const users = new Map();
  for (const entry of entries) {
    const text = (
      entry.texts.length > 0 ? entry.texts : [standardText(entry, entries)]
    ).join("\n\n");
    users.set(text, [...(users.get(text) ?? []), entry]);
  }
  const blocks = [...users].map(([text, those]) => {
    const names = [...new Set(those.map(headline))].sort();
    return `${names.join("\n")}\n\n${text}\n`;
  });
  return [`${title}\n`, ...blocks.sort()].join(`\n${RULE}\n\n`);
}

function headline({ name, license, source }) {
  const address = source.replace(/^git\+/, "").replace(/^git:/, "https:");
  return `${name} - ${license}${address ? ` - ${address}` : ""}`;
}

/** The text of a license for what comes without one, below its authors. */
function standardText({ name, license, authors }, entries) {
  let text = MIT;
  if (!isMitEnough(license)) {
    text = entries.find(
      (other) => other.license === license && other.texts.length > 0,
    )?.texts[0];
  }
  if (!text) {
    throw new Error(`No license text for ${name} (${license})`);
  }
  return authors ? `${authors}\n\n${text}` : text;
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** A text with the same line ends on every computer. */
function plain(text) {
  return text.replaceAll("\r\n", "\n").replace(/[ \t]+$/gm, "");
}
