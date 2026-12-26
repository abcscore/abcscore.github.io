/**
 * The files to choose from: the user's own folders with their ABC files,
 * the way a file explorer shows them - or, as long as none is open, the
 * examples to fold out.
 *
 * @module
 */
import type { MouseEvent, ReactElement, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  CloseIcon,
  CollapseIcon,
  FileIcon,
  FolderIcon,
  NewFileIcon,
  NewFolderIcon,
  RefreshIcon,
} from "@/components/icons";
import type { ContextMenuState } from "@/components/context-menu";
import { CONTEXT_LINE, ContextMenu } from "@/components/context-menu";
import { readStoredList, writeStorage } from "@/lib/browser-storage";
import type { GitMark } from "@/lib/git-status";
import type { MessageKey, Translate } from "@/lib/i18n/messages";
import { useTranslation } from "@/lib/i18n/use-translation";
import type { Tune, TuneFolderNode } from "@/lib/tune-library";
import { searchTunes, tuneTree } from "@/lib/tune-library";

/** A folder that is open, with what it holds. */
export type OpenFolder = {
  /** Tells the open folders apart. */
  id: string;
  name: string;
  /** Its ABC files, one entry each. */
  tunes: Tune[];
  /** All its sub folders, also the empty ones - paths ending in a slash. */
  folders: string[];
  /** The branch git has checked out - empty if it is no repository. */
  branch: string;
  /** How files differ from the last commit, by their path. */
  marks: Record<string, GitMark>;
};

/** A folder inside an open folder. */
export type FolderPlace = {
  /** Id of the open folder. */
  rootId: string;
  /** Path inside it, ending in a slash - empty for the open folder itself. */
  path: string;
};

type TuneLibraryProps = {
  /** The tunes that come with the page. */
  examples: Tune[];
  /** The user's folders - empty as long as none is open. */
  folders: OpenFolder[];
  /** Whether this browser can open folders at all. */
  canOpenFolders: boolean;
  /** Names of the folders of the last visit that wait to be opened again. */
  remembered: string;
  /** Id of the tune shown right now, null if it is not from the list. */
  selectedId: string | null;
  onSelect: (tune: Tune) => void;
  /** A tune was double clicked: its tab is to stay. */
  onPin: (tune: Tune) => void;
  onPickFolder: () => void;
  onReopenFolders: () => void;
  /** A new file is wanted in a folder. */
  onCreateFile: (place: FolderPlace) => void;
  /** A new sub folder is wanted in a folder. */
  onCreateFolder: (place: FolderPlace) => void;
  /** An open folder is to be read again. */
  onRefresh: (rootId: string) => void;
  /** An open folder is to be taken out of the list. */
  onCloseFolder: (rootId: string) => void;
  onRename: (tune: Tune) => void;
  onDelete: (tune: Tune) => void;
  /** A copy of a file is wanted beside it. */
  onDuplicate: (tune: Tune) => void;
  /** A file is to be saved somewhere else, as a download. */
  onDownload: (tune: Tune) => void;
};

/** How far each level of the folder tree is set in, in pixels. */
const INDENT = 14;

/** What the rows of the folder tree have in common. */
const ROW =
  "hover:bg-desk flex w-full min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-left text-sm";

/** What the browser remembers the folded up folders under. */
const CLOSED_KEY = "abcscore.explorer-closed";

/** Finds the list of files, for keys pressed inside it. */
const EXPLORER = "[data-explorer]";

/** The colours of the git marks, as other editors show them. */
const MARK_STYLE: Record<string, string | undefined> = {
  M: "text-amber-500",
  U: "text-emerald-500",
};

/** What the git marks mean - the keys of the texts. */
const MARK_TITLE: Record<string, MessageKey | undefined> = {
  M: "library.git.modified",
  U: "library.git.untracked",
};

/** What the keys do to the selected file. */
const KEY_ACTIONS: Record<string, "delete" | "rename" | undefined> = {
  Delete: "delete",
  F2: "rename",
};

/** What the buttons of the panel have in common. */
const BUTTON =
  "border-line hover:border-ink-soft flex items-center justify-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors";

/** The open folders with their files, or the way to one and the examples. */
export function TuneLibrary({
  examples,
  folders,
  canOpenFolders,
  remembered,
  selectedId,
  onSelect,
  onPin,
  onPickFolder,
  onReopenFolders,
  onCreateFile,
  onCreateFolder,
  onRefresh,
  onCloseFolder,
  onRename,
  onDelete,
  onDuplicate,
  onDownload,
}: TuneLibraryProps): ReactElement {
  const t = useTranslation();
  return (
    <nav
      aria-label={t("library.nav.label")}
      className="bg-paper flex max-h-80 flex-col overflow-hidden lg:max-h-none lg:min-h-0 lg:flex-1"
    >
      {folders.length > 0 ? (
        <FolderTrees
          folders={folders}
          selectedId={selectedId}
          onSelect={onSelect}
          onPin={onPin}
          onCreateFile={onCreateFile}
          onCreateFolder={onCreateFolder}
          onRefresh={onRefresh}
          onCloseFolder={onCloseFolder}
          onRename={onRename}
          onDelete={onDelete}
          onDuplicate={onDuplicate}
          onDownload={onDownload}
        />
      ) : (
        <>
          <div className="border-line flex flex-col gap-2 border-b p-3">
            <p className="text-sm font-semibold">{t("library.own.heading")}</p>
            {canOpenFolders ? (
              <>
                <p className="text-ink-soft text-xs">
                  {t("library.own.folderHint")}
                </p>
                <button
                  type="button"
                  onClick={onPickFolder}
                  className={`${BUTTON} border-accent bg-accent hover:bg-accent-strong text-white`}
                >
                  <FolderIcon />
                  {t("library.own.openFolder")}
                </button>
                {remembered ? (
                  <button
                    type="button"
                    onClick={onReopenFolders}
                    className={BUTTON}
                  >
                    <span className="truncate">
                      {t("library.own.reopen", { names: remembered })}
                    </span>
                  </button>
                ) : null}
              </>
            ) : (
              <p
                role="note"
                className="border-accent bg-accent/10 rounded-md border-l-4 px-3 py-2 text-sm"
              >
                {t("library.own.noFolderHint")}
              </p>
            )}
          </div>
          {examples.length === 0 ? null : (
            <details className="min-h-0 overflow-y-auto">
              <summary className="hover:bg-desk cursor-pointer px-3 py-2 text-sm font-semibold select-none">
                {t("library.examples.heading")}
                <span className="text-ink-soft ml-2 text-xs font-normal">
                  {t("library.examples.count", { count: examples.length })}
                </span>
              </summary>
              <TuneList
                tunes={examples}
                selectedId={selectedId}
                showFiles={false}
                emptyText={t("library.examples.empty")}
                onSelect={onSelect}
                onPin={onPin}
              />
            </details>
          )}
        </>
      )}
    </nav>
  );
}

type FolderTreesProps = {
  folders: OpenFolder[];
  selectedId: string | null;
  onSelect: (tune: Tune) => void;
  onPin: (tune: Tune) => void;
  onCreateFile: (place: FolderPlace) => void;
  onCreateFolder: (place: FolderPlace) => void;
  onRefresh: (rootId: string) => void;
  onCloseFolder: (rootId: string) => void;
  onRename: (tune: Tune) => void;
  onDelete: (tune: Tune) => void;
  /** A copy of a file is wanted beside it. */
  onDuplicate: (tune: Tune) => void;
  /** A file is to be saved somewhere else, as a download. */
  onDownload: (tune: Tune) => void;
};

/** The open folders as a file explorer shows them - with ABC files only. */
function FolderTrees({
  folders,
  selectedId,
  onSelect,
  onPin,
  onCreateFile,
  onCreateFolder,
  onRefresh,
  onCloseFolder,
  onRename,
  onDelete,
  onDuplicate,
  onDownload,
}: FolderTreesProps): ReactElement {
  const t = useTranslation();
  const [query, setQuery] = useState("");
  /** The folders that are folded up, each as root id and path. */
  const [closed, setClosed] = useState<readonly string[]>(() =>
    readStoredList(CLOSED_KEY),
  );
  /** The folder new files and folders go into: the one clicked last. */
  const [target, setTarget] = useState<FolderPlace | null>(null);
  /** The menu of a right click, while it is open. */
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const searching = query.trim() !== "";
  const allTunes = folders.flatMap((folder) => folder.tunes);

  /** Sets what is folded up, and remembers it for the next visit. */
  function fold(next: readonly string[]): void {
    setClosed(next);
    writeStorage(CLOSED_KEY, JSON.stringify(next));
  }

  function toggle(place: FolderPlace): void {
    const key = placeKey(place);
    setTarget(place);
    fold(
      closed.includes(key)
        ? closed.filter((other) => other !== key)
        : [...closed, key],
    );
  }

  /** Folds up every sub folder of an open folder. */
  function collapse(folder: OpenFolder): void {
    const keys = folder.folders.map((path) =>
      placeKey({ rootId: folder.id, path }),
    );
    fold([...new Set([...closed, ...keys])]);
  }

  /** Where a new file or folder of an open folder goes. */
  function placeIn(rootId: string): FolderPlace {
    return target?.rootId === rootId ? target : { rootId, path: "" };
  }

  function pick(rootId: string, tune: Tune): void {
    const path = tune.fileName.slice(0, tune.fileName.lastIndexOf("/") + 1);
    setTarget({ rootId, path });
    onSelect(tune);
  }

  /** Opens a menu at the pointer, in place of the one of the browser. */
  function openMenu(event: MouseEvent, items: ContextMenuState["items"]): void {
    event.preventDefault();
    setMenu({ x: event.clientX, y: event.clientY, items });
  }

  /** A right click on a file: what can be done with it. */
  function fileMenu(event: MouseEvent, folder: string, tune: Tune): void {
    openMenu(event, [
      { label: t("library.menu.open"), onSelect: () => onPin(tune) },
      CONTEXT_LINE,
      { label: t("library.menu.duplicate"), onSelect: () => onDuplicate(tune) },
      { label: t("library.menu.download"), onSelect: () => onDownload(tune) },
      {
        label: t("library.menu.copyPath"),
        onSelect: () => copyText(`${folder}/${tune.fileName}`),
      },
      CONTEXT_LINE,
      {
        label: t("library.menu.rename"),
        shortcut: t("library.menu.renameShortcut"),
        onSelect: () => onRename(tune),
      },
      {
        label: t("library.menu.delete"),
        shortcut: t("library.menu.deleteShortcut"),
        onSelect: () => onDelete(tune),
      },
    ]);
  }

  /** A right click on a folder: what can be put into it. */
  function folderMenu(
    event: MouseEvent,
    folder: OpenFolder,
    place: FolderPlace,
  ): void {
    setTarget(place);
    openMenu(event, [
      { label: t("library.menu.newFile"), onSelect: () => onCreateFile(place) },
      {
        label: t("library.menu.newFolder"),
        onSelect: () => onCreateFolder(place),
      },
      CONTEXT_LINE,
      {
        label: t("library.menu.copyPath"),
        onSelect: () =>
          copyText(`${folder.name}/${place.path}`.replace(/\/$/, "")),
      },
      ...(place.path === ""
        ? [
            CONTEXT_LINE,
            {
              label: t("library.action.refresh"),
              onSelect: () => onRefresh(folder.id),
            },
            {
              label: t("library.action.collapseAll"),
              onSelect: () => collapse(folder),
            },
            {
              label: t("library.action.closeFolder"),
              onSelect: () => onCloseFolder(folder.id),
            },
          ]
        : []),
    ]);
  }

  /** Delete and F2 act on the selected file, as in a file explorer. */
  function pressKey(event: KeyboardEvent): void {
    const selected = allTunes.find((tune) => tune.id === selectedId);
    const action = selected ? KEY_ACTIONS[event.key] : undefined;
    // Not while the focus is elsewhere, e.g. in the text of the file.
    const here =
      event.target === document.body ||
      (event.target instanceof Element &&
        event.target.closest(EXPLORER) !== null);
    if (selected && action && here) {
      event.preventDefault();
      (action === "delete" ? onDelete : onRename)(selected);
    }
  }

  const pressKeyRef = useRef(pressKey);
  useEffect(() => {
    pressKeyRef.current = pressKey;
  });
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      pressKeyRef.current(event);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /** The rows of a folder: its sub folders first, then its files. */
  function rows(
    root: OpenFolder,
    folder: TuneFolderNode,
    depth: number,
  ): ReactElement[] {
    const rootId = root.id;
    const inset = { paddingLeft: depth * INDENT };
    return [
      ...folder.folders.flatMap((sub) => {
        const place = { rootId, path: sub.path };
        // A search shows everything it finds, folded up or not.
        const shut = !searching && closed.includes(placeKey(place));
        const aimed = target?.rootId === rootId && target.path === sub.path;
        const within = markWithin(root.marks, sub.path);
        return [
          <li key={`${rootId}:${sub.path}`} style={inset}>
            <button
              type="button"
              onClick={() => toggle(place)}
              onContextMenu={(event) => folderMenu(event, root, place)}
              aria-expanded={!shut}
              className={`${ROW} font-medium ${aimed ? "bg-desk" : ""}`}
            >
              <span className="text-ink-soft w-3 shrink-0 text-xs">
                {shut ? "▸" : "▾"}
              </span>
              <FolderIcon />
              <span className={`truncate ${MARK_STYLE[within] ?? ""}`}>
                {sub.name}
              </span>
              {within ? (
                <span
                  title={markTitle(t, within)}
                  className={`ml-auto pr-1 text-[0.5rem] ${MARK_STYLE[within]}`}
                >
                  ●
                </span>
              ) : null}
            </button>
          </li>,
          ...(shut ? [] : rows(root, sub, depth + 1)),
        ];
      }),
      ...folder.files.flatMap((file) =>
        file.tunes.map((tune) => (
          <li key={tune.id} style={inset}>
            <button
              type="button"
              onClick={() => pick(rootId, tune)}
              onDoubleClick={() => onPin(tune)}
              onContextMenu={(event) => {
                pick(rootId, tune);
                fileMenu(event, root.name, tune);
              }}
              aria-current={tune.id === selectedId ? "true" : undefined}
              title={tune.title}
              className={`${ROW} aria-[current]:bg-accent/10 aria-[current]:font-medium`}
            >
              <span className="w-3 shrink-0" />
              <FileIcon />
              <span
                className={`truncate ${
                  MARK_STYLE[root.marks[tune.fileName] ?? ""] ?? ""
                }`}
              >
                {file.name}
              </span>
              {root.marks[tune.fileName] ? (
                <span
                  title={markTitle(t, root.marks[tune.fileName])}
                  className={`ml-auto pr-1 text-xs font-medium ${
                    MARK_STYLE[root.marks[tune.fileName]]
                  }`}
                >
                  {root.marks[tune.fileName]}
                </span>
              ) : null}
            </button>
          </li>
        )),
      ),
    ];
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line border-b p-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("library.search.filePlaceholder")}
          aria-label={t("library.search.fileLabel")}
          className="border-line focus:border-accent bg-paper w-full rounded-md border px-2 py-1.5 text-sm outline-none"
        />
      </div>
      <ul data-explorer className="min-h-0 flex-1 overflow-y-auto p-1">
        {folders.map((folder) => {
          const root = { rootId: folder.id, path: "" };
          const shut = !searching && closed.includes(placeKey(root));
          const found = searchTunes(folder.tunes, query);
          const tree = tuneTree(found, searching ? [] : folder.folders);
          return [
            <li key={folder.id} className="flex items-center">
              <button
                type="button"
                onClick={() => toggle(root)}
                onContextMenu={(event) => folderMenu(event, folder, root)}
                aria-expanded={!shut}
                title={folder.name}
                className="hover:bg-desk flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs font-bold tracking-wide uppercase"
              >
                <span className="text-ink-soft w-3 shrink-0">
                  {shut ? "▸" : "▾"}
                </span>
                <span className="truncate">{folder.name}</span>
                {folder.branch ? (
                  <span
                    title={t("library.git.branch", { branch: folder.branch })}
                    className="text-ink-soft truncate font-normal tracking-normal normal-case"
                  >
                    {folder.branch}
                  </span>
                ) : null}
              </button>
              <RootButton
                title={t("library.action.newFile")}
                onClick={() => onCreateFile(placeIn(folder.id))}
              >
                <NewFileIcon />
              </RootButton>
              <RootButton
                title={t("library.action.newFolder")}
                onClick={() => onCreateFolder(placeIn(folder.id))}
              >
                <NewFolderIcon />
              </RootButton>
              <RootButton
                title={t("library.action.refresh")}
                onClick={() => onRefresh(folder.id)}
              >
                <RefreshIcon />
              </RootButton>
              <RootButton
                title={t("library.action.collapseAll")}
                onClick={() => collapse(folder)}
              >
                <CollapseIcon />
              </RootButton>
              <RootButton
                title={t("library.action.closeFolder")}
                onClick={() => onCloseFolder(folder.id)}
              >
                <CloseIcon />
              </RootButton>
            </li>,
            ...(shut ? [] : rows(folder, tree, 1)),
            !shut && found.length === 0 && tree.folders.length === 0 ? (
              <li
                key={`${folder.id}:empty`}
                className="text-ink-soft px-6 py-1 text-xs"
              >
                {folder.tunes.length === 0
                  ? t("library.folder.noFiles")
                  : t("library.folder.nothingFound")}
              </li>
            ) : null,
          ];
        })}
      </ul>
      {menu ? <ContextMenu menu={menu} onClose={() => setMenu(null)} /> : null}
    </div>
  );
}

/** One of the small buttons behind the name of an open folder. */
function RootButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: ReactNode;
}): ReactElement {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      className="text-ink-soft hover:bg-desk hover:text-ink shrink-0 scale-90 rounded p-0.5"
    >
      {children}
    </button>
  );
}

/**
 * The mark a folder shows for the files in it.
 *
 * @param marks - the marks of the files, by their path
 * @param folder - the path of the folder, ending in a slash
 * @returns "M" if a file in it is changed, else "U" if one is new to git,
 *   else an empty text
 */
function markWithin(
  marks: Record<string, GitMark>,
  folder: string,
): GitMark | "" {
  const inside = Object.entries(marks)
    .filter(([path]) => path.startsWith(folder))
    .map(([, mark]) => mark);
  return inside.find((mark) => mark === "M") ?? inside[0] ?? "";
}

/**
 * What a git mark means, in words.
 *
 * @param t - gives the texts of the language spoken
 * @param mark - the mark of a file or folder
 * @returns the text - undefined for a mark without a meaning
 */
function markTitle(t: Translate, mark: string): string | undefined {
  const key = MARK_TITLE[mark];
  return key ? t(key) : undefined;
}

/** Puts a text where the user can paste it from. */
function copyText(text: string): void {
  void navigator.clipboard.writeText(text);
}

/** What a folder is remembered under, e.g. as folded up. */
function placeKey(place: FolderPlace): string {
  return `${place.rootId}:${place.path}`;
}

type TuneListProps = {
  tunes: Tune[];
  selectedId: string | null;
  /** Whether each tune shows the file it lives in. */
  showFiles: boolean;
  /** What to say if there are no tunes at all. */
  emptyText: string;
  onSelect: (tune: Tune) => void;
  onPin: (tune: Tune) => void;
};

/** Search field and the tunes it finds; a click opens a tune. */
function TuneList({
  tunes,
  selectedId,
  showFiles,
  emptyText,
  onSelect,
  onPin,
}: TuneListProps): ReactElement {
  const t = useTranslation();
  const [query, setQuery] = useState("");
  const found = searchTunes(tunes, query);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-line border-b p-3">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("library.search.tunePlaceholder")}
          aria-label={t("library.search.tuneLabel")}
          className="border-line focus:border-accent bg-paper w-full rounded-md border px-3 py-2 text-sm outline-none"
        />
        <p className="text-ink-soft mt-2 text-xs" aria-live="polite">
          {query.trim()
            ? t("library.list.foundOf", {
                found: found.length,
                total: tunes.length,
              })
            : t("library.list.count", { count: tunes.length })}
        </p>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-1">
        {found.map((tune) => (
          <li key={tune.id} className="group/tune flex items-center">
            <button
              type="button"
              onClick={() => onSelect(tune)}
              onDoubleClick={() => onPin(tune)}
              aria-current={tune.id === selectedId ? "true" : undefined}
              className="hover:bg-desk aria-[current]:bg-accent/10 min-w-0 flex-1 rounded-md px-3 py-2 text-left"
            >
              <span className="block truncate text-sm font-medium">
                {tune.title}
              </span>
              <span className="text-ink-soft block truncate text-xs">
                {[tune.composer, showFiles ? tune.fileName : ""]
                  .filter(Boolean)
                  .join(" - ")}
              </span>
            </button>
          </li>
        ))}
        {found.length === 0 ? (
          <li className="text-ink-soft px-3 py-4 text-sm">
            {tunes.length === 0 ? emptyText : t("library.list.noTuneFound")}
          </li>
        ) : null}
      </ul>
    </div>
  );
}
