/**
 * What git says about the ABC files of an open folder: which ones are
 * changed since the last commit and which ones git does not know yet.
 *
 * @remarks
 * Reads the `.git` folder right in the browser, nothing is written and
 * nothing leaves the device. The folder has to be the top of the
 * repository - a `.git` further up cannot be reached from the page.
 *
 * @module
 */
import type { PromiseFsClient } from "isomorphic-git";
import type { FolderFile, FolderHandle } from "./tune-folder";

/** How a file differs from the last commit: modified or untracked. */
export type GitMark = "M" | "U";

/** The state of a repository, as far as the editor shows it. */
export type GitState = {
  /** The id of the commit that is checked out, empty before the first. */
  head: string;
  /** The name of the branch, empty if none is checked out. */
  branch: string;
  /** The ids of the ABC files in that commit, by their path. */
  tree: ReadonlyMap<string, string>;
  /** Whether git ignores a file it does not know, by its path. */
  ignored: Map<string, boolean>;
  /** The files that differ from the commit, by their path. */
  marks: Record<string, GitMark>;
};

/** How Node tells that a file is not there. */
const NOT_FOUND = "ENOENT";
const GIT_FOLDER = ".git";
const LINE_FEED = "\n";
const WINDOWS_LINE_END = "\r\n";

/** The modes git knows for a file and for a folder. */
const FILE_MODE = 0o100644;
const FOLDER_MODE = 0o40000;

const HEX = 16;
const HEX_DIGITS = 2;

/** The ids of the files that were worked out already. */
const knownIds = new WeakMap<FolderFile, Promise<string[]>>();

/**
 * Reads the state of the repository an open folder is the top of.
 *
 * @param folder - the open folder
 * @param files - its ABC files as they are right now
 * @param before - the state read last time, to save reading it all again
 * @returns the state - null if the folder is no repository or it cannot
 *   be read
 */
export async function readGitState(
  folder: FolderHandle,
  files: readonly FolderFile[],
  before: GitState | null,
): Promise<GitState | null> {
  let state: GitState | null = null;
  try {
    await folder.getDirectoryHandle(GIT_FOLDER);
    const git = await import("isomorphic-git");
    const fs = folderFileSystem(folder);
    const dir = "/";
    const head = await git.resolveRef({ fs, dir, ref: "HEAD" }).catch(() => "");
    const branch = (await git.currentBranch({ fs, dir }).catch(() => "")) ?? "";
    let tree = before?.tree;
    if (!tree || before?.head !== head) {
      const found = new Map<string, string>();
      if (head !== "") {
        await git.walk({
          fs,
          dir,
          trees: [git.TREE({ ref: head })],
          map: async (path, [entry]) => {
            if (entry && (await entry.type()) === "blob") {
              found.set(path, await entry.oid());
            }
            return true;
          },
        });
      }
      tree = found;
    }
    const ignored = before?.head === head ? before.ignored : new Map();
    const marks: Record<string, GitMark> = {};
    for (const file of files) {
      const id = tree.get(file.path);
      let mark: GitMark | null = null;
      if (id !== undefined) {
        mark = markOf(id, await blobIds(file));
      } else {
        if (!ignored.has(file.path)) {
          ignored.set(
            file.path,
            await git.isIgnored({ fs, dir, filepath: file.path }),
          );
        }
        mark = ignored.get(file.path) ? null : "U";
      }
      if (mark) {
        marks[file.path] = mark;
      }
    }
    state = { head, branch, tree, ignored, marks };
  } catch {
    // No repository, or one that cannot be read: no marks then.
  }
  return state;
}

/**
 * Whether two states show the same in the file list.
 *
 * @param one - a state, or null for no repository
 * @param other - another one
 * @returns true if branch and marks are the same
 */
export function sameGitState(
  one: GitState | null,
  other: GitState | null,
): boolean {
  return (
    one?.branch === other?.branch &&
    JSON.stringify(one?.marks) === JSON.stringify(other?.marks)
  );
}

/**
 * How a file that git knows differs from its commit.
 *
 * @param committed - the id of the file in the commit
 * @param current - the ids the file has now, one per way to end its lines
 * @returns "M" if none of them is the committed one, else null
 */
export function markOf(
  committed: string,
  current: readonly string[],
): GitMark | null {
  return current.includes(committed) ? null : "M";
}

/**
 * The id git gives to a text file.
 *
 * @param text - the content of the file
 * @returns the SHA-1 of the content as git stores it, in hex
 */
export async function blobId(text: string): Promise<string> {
  const content = new TextEncoder().encode(text);
  const header = new TextEncoder().encode(`blob ${content.length}\0`);
  const whole = new Uint8Array(header.length + content.length);
  whole.set(header);
  whole.set(content, header.length);
  const hash = await crypto.subtle.digest("SHA-1", whole);
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(HEX).padStart(HEX_DIGITS, "0"),
  ).join("");
}

/**
 * The ids a file can have in git: git may store other line ends than the
 * file has on a Windows computer, so both count as unchanged.
 */
function blobIds(file: FolderFile): Promise<string[]> {
  let ids = knownIds.get(file);
  if (!ids) {
    const unix = file.text.replaceAll(WINDOWS_LINE_END, LINE_FEED);
    ids = Promise.all([
      blobId(file.text),
      blobId(unix),
      blobId(unix.replaceAll(LINE_FEED, WINDOWS_LINE_END)),
    ]);
    knownIds.set(file, ids);
  }
  return ids;
}

/** An error the way Node reports a missing file. */
function notFound(path: string): Error {
  return Object.assign(new Error(`${NOT_FOUND}: ${path}`), {
    code: NOT_FOUND,
  });
}

/** A file system that only reads, on top of a folder of the browser. */
function folderFileSystem(root: FolderHandle): PromiseFsClient {
  const parts = (path: string): string[] =>
    path.split("/").filter((part) => part !== "" && part !== ".");

  async function folderAt(names: readonly string[]): Promise<FolderHandle> {
    let folder = root;
    for (const name of names) {
      folder = await folder.getDirectoryHandle(name);
    }
    return folder;
  }

  async function fileAt(path: string): Promise<File> {
    const names = parts(path);
    const name = names.pop() ?? "";
    const folder = await folderAt(names);
    return (await folder.getFileHandle(name)).getFile();
  }

  function entry(folder: boolean, size: number, modified: number): object {
    return {
      type: folder ? "dir" : "file",
      mode: folder ? FOLDER_MODE : FILE_MODE,
      size,
      ino: 0,
      mtimeMs: modified,
      ctimeMs: modified,
      uid: 1,
      gid: 1,
      dev: 1,
      isFile: () => !folder,
      isDirectory: () => folder,
      isSymbolicLink: () => false,
    };
  }

  async function stat(path: string): Promise<object> {
    let found: object;
    try {
      const file = await fileAt(path);
      found = entry(false, file.size, file.lastModified);
    } catch {
      found = await folderAt(parts(path)).then(
        () => entry(true, 0, 0),
        () => Promise.reject(notFound(path)),
      );
    }
    return found;
  }

  async function readFile(
    path: string,
    options?: string | { encoding?: string },
  ): Promise<string | Uint8Array> {
    const encoding = typeof options === "string" ? options : options?.encoding;
    const file = await fileAt(path).catch(() => Promise.reject(notFound(path)));
    return encoding ? file.text() : new Uint8Array(await file.arrayBuffer());
  }

  async function readdir(path: string): Promise<string[]> {
    const folder = await folderAt(parts(path)).catch(() =>
      Promise.reject(notFound(path)),
    );
    const names: string[] = [];
    for await (const child of folder.values()) {
      names.push(child.name);
    }
    return names;
  }

  function readOnly(): Promise<never> {
    return Promise.reject(new Error("EROFS: the folder is only read"));
  }

  return {
    promises: {
      readFile,
      readdir,
      stat,
      lstat: stat,
      readlink: readOnly,
      writeFile: readOnly,
      unlink: readOnly,
      mkdir: readOnly,
      rmdir: readOnly,
      symlink: readOnly,
    },
  };
}
