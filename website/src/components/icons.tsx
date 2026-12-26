/**
 * The icons of the player, drawn as inline SVG.
 *
 * @module
 */
import type { ReactElement, ReactNode } from "react";

/** Start playing. */
export function PlayIcon(): ReactElement {
  return (
    <Icon>
      <path d="M8 5.5v13a.5.5 0 0 0 .77.42l10-6.5a.5.5 0 0 0 0-.84l-10-6.5A.5.5 0 0 0 8 5.5Z" />
    </Icon>
  );
}

/** Hold the playback. */
export function PauseIcon(): ReactElement {
  return (
    <Icon>
      <rect x="6.5" y="5" width="4" height="14" rx="1" />
      <rect x="13.5" y="5" width="4" height="14" rx="1" />
    </Icon>
  );
}

/** Back to the beginning. */
export function StopIcon(): ReactElement {
  return (
    <Icon>
      <rect x="6" y="6" width="12" height="12" rx="1.5" />
    </Icon>
  );
}

/** Open a file. */
export function FolderIcon(): ReactElement {
  return (
    <Icon>
      <path d="M3 7a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.4.6L12 7h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
    </Icon>
  );
}

/** Only this voice sounds. */
export function SoloIcon(): ReactElement {
  return (
    <Icon>
      <path
        d="M4.5 15v-2.5a7.5 7.5 0 0 1 15 0V15"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="3.5" y="13.5" width="4" height="6.5" rx="1.5" />
      <rect x="16.5" y="13.5" width="4" height="6.5" rx="1.5" />
    </Icon>
  );
}

/** The voice sounds. */
export function SoundOnIcon(): ReactElement {
  return (
    <Icon>
      <path d="M4 9.5v5a.5.5 0 0 0 .5.5H8l4.2 3.6a.5.5 0 0 0 .8-.4V5.8a.5.5 0 0 0-.8-.4L8 9H4.5a.5.5 0 0 0-.5.5Z" />
      <path
        d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Icon>
  );
}

/** The voice is muted. */
export function SoundOffIcon(): ReactElement {
  return (
    <Icon>
      <path d="M4 9.5v5a.5.5 0 0 0 .5.5H8l4.2 3.6a.5.5 0 0 0 .8-.4V5.8a.5.5 0 0 0-.8-.4L8 9H4.5a.5.5 0 0 0-.5.5Z" />
      <path
        d="m16 9.5 5 5m0-5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </Icon>
  );
}

/** A single file. */
export function FileIcon(): ReactElement {
  return (
    <Icon>
      <path d="M6 3h8l5 5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm7 1.5V9h4.5L13 4.5Z" />
    </Icon>
  );
}

/** A new file. */
export function NewFileIcon(): ReactElement {
  return (
    <Icon>
      <path d="M6 3h7l5 5v4h-2V9h-4V5H6v14h6v2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm11 11h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3Z" />
    </Icon>
  );
}

/** A new folder. */
export function NewFolderIcon(): ReactElement {
  return (
    <Icon>
      <path d="M3 7a2 2 0 0 1 2-2h4.2a2 2 0 0 1 1.4.6L12 7h7a2 2 0 0 1 2 2v3h-2V9H5v8h8v2H5a2 2 0 0 1-2-2V7Zm14 7h2v3h3v2h-3v3h-2v-3h-3v-2h3v-3Z" />
    </Icon>
  );
}

/** Read again. */
export function RefreshIcon(): ReactElement {
  return (
    <Icon>
      <path d="M12 5a7 7 0 0 1 6.3 4H15v2h6V5h-2v2.3A9 9 0 1 0 21 13h-2a7 7 0 1 1-7-8Z" />
    </Icon>
  );
}

/** Fold everything up. */
export function CollapseIcon(): ReactElement {
  return (
    <Icon>
      <path d="M8 4h12v12h-2V6H8V4ZM4 8h12v12H4V8Zm2 2v8h8v-8H6Zm1.5 3h5v2h-5v-2Z" />
    </Icon>
  );
}

/** Close, take away. */
export function CloseIcon(): ReactElement {
  return (
    <Icon>
      <path d="m6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5Z" />
    </Icon>
  );
}

/** Father Christmas, for the way to the brass simulator. */
export function SantaIcon(): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
      <path
        d="M5 11c0-5 3-8 7-8 5 0 8 4 8.500 9l-3 .5C17 9 15 7.500 12 8l-7 3Z"
        fill="#c8321f"
      />
      <circle
        cx="20.500"
        cy="13.500"
        r="2"
        fill="#fff"
        stroke="#b9b2a6"
        strokeWidth=".6"
      />
      <rect
        x="4"
        y="9.500"
        width="13"
        height="3.200"
        rx="1.600"
        fill="#fff"
        stroke="#b9b2a6"
        strokeWidth=".6"
      />
      <path
        d="M6 12.700h9v3.500a4.500 4.500 0 0 1-9 0v-3.500Z"
        fill="#f3c9a5"
      />
      <path
        d="M5.500 14.500c0 5 2.300 7.500 5 7.500s5-2.500 5-7.500c-1 1.200-2.300 1.800-3.300 1.200-.8-.5-1.200-.5-1.700-.5s-.9 0-1.700.5c-1 .6-2.300 0-3.300-1.200Z"
        fill="#fff"
        stroke="#b9b2a6"
        strokeWidth=".6"
      />
      <circle cx="8.700" cy="14" r=".7" fill="#2a2520" />
      <circle cx="12.300" cy="14" r=".7" fill="#2a2520" />
      <circle cx="10.500" cy="15.600" r=".9" fill="#e58f7a" />
    </svg>
  );
}

/** Add something new. */
export function PlusIcon(): ReactElement {
  return (
    <Icon>
      <path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z" />
    </Icon>
  );
}

/** Change a name or the notes. */
export function PencilIcon(): ReactElement {
  return (
    <Icon>
      <path d="m15.6 4.6 3.8 3.8L8.3 19.5 4 20l.5-4.3L15.6 4.6Zm1.4-1.4 1-1a1.5 1.5 0 0 1 2.1 0l1.7 1.7a1.5 1.5 0 0 1 0 2.1l-1 1L17 3.2Z" />
    </Icon>
  );
}

/** Delete for good. */
export function CheckIcon(): ReactElement {
  return (
    <Icon>
      <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z" />
    </Icon>
  );
}

export function TrashIcon(): ReactElement {
  return (
    <Icon>
      <path d="M9 3h6l1 2h4v2H4V5h4l1-2ZM6 9h12l-1 11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 9Zm4 2v8h1.5v-8H10Zm2.5 0v8H14v-8h-1.5Z" />
    </Icon>
  );
}

/** Write to the disk. */
export function SaveIcon(): ReactElement {
  return (
    <Icon>
      <path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm2 2v5h8V5H7Zm5 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z" />
    </Icon>
  );
}

/** Fetch a copy to keep. */
export function DownloadIcon(): ReactElement {
  return (
    <Icon>
      <path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3ZM4 18h16v2H4v-2Z" />
    </Icon>
  );
}

const UNDO_ARROW =
  "M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62A7.9 7.9 0 0 1 12.5 10.5c3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8Z";

/** Take back the last change. */
export function UndoIcon(): ReactElement {
  return (
    <Icon>
      <path d={UNDO_ARROW} />
    </Icon>
  );
}

/** Make a change taken back again - the undo arrow, mirrored. */
export function RedoIcon(): ReactElement {
  return (
    <Icon>
      <path d={UNDO_ARROW} transform="matrix(-1 0 0 1 24 0)" />
    </Icon>
  );
}

/** A file of another program comes in. */
export function ImportIcon(): ReactElement {
  return (
    <LineIcon path="M10 4h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-8M3 12h11M10 8l4 4-4 4" />
  );
}

/** The tune goes out as another kind of file. */
export function ExportIcon(): ReactElement {
  return (
    <LineIcon path="M14 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8M10 12h11M17 8l4 4-4 4" />
  );
}

/** Hand the tune on as a link. */
export function ShareIcon(): ReactElement {
  return (
    <LineIcon path="M9.5 14.5l5-5M11 7l2-2a4.2 4.2 0 0 1 6 6l-2 2M13 17l-2 2a4.2 4.2 0 0 1-6-6l2-2" />
  );
}

/** Set up the program: a cogwheel. */
export function SettingsIcon(): ReactElement {
  return (
    <LineIcon path="M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M5.5 12a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M18.5 12L21.5 12M16.6 16.6L18.7 18.7M12 18.5L12 21.5M7.4 16.6L5.3 18.7M5.5 12L2.5 12M7.4 7.4L5.3 5.3M12 5.5L12 2.5M16.6 7.4L18.7 5.3" />
  );
}

/** Fill the whole screen. */
export function FullScreenIcon(): ReactElement {
  return <LineIcon path="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />;
}

/** The notes large, as on a music stand. */
export function MusicStandIcon(): ReactElement {
  return <LineIcon path="M5 4h14l2 9H3l2-9ZM12 13v7M7.5 20h9" />;
}

/** The line between two measures. */
export function BarLineIcon(): ReactElement {
  return <LineIcon path="M3 7h18M3 12h18M3 17h18M12 7v10" />;
}

/** One more line of notes. */
export function AddVoiceIcon(): ReactElement {
  return <LineIcon path="M3 5h18M3 9h18M3 13h7M3 17h7M17 12v8M13 16h8" />;
}

/** A pointer over a scale. */
export function TunerIcon(): ReactElement {
  return (
    <LineIcon path="M3 17a9 9 0 0 1 18 0M12 17l4-6M12 8v1.5M3 17h2.5M18.5 17H21" />
  );
}

/** The keys of the computer. */
export function KeyboardIcon(): ReactElement {
  return (
    <LineIcon path="M4 6h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 6ZM6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M8 14h8" />
  );
}

/** The program comes onto this computer. */
export function InstallIcon(): ReactElement {
  return (
    <LineIcon path="M13 4H4.5A1.5 1.5 0 0 0 3 5.5v9A1.5 1.5 0 0 0 4.5 16h15a1.5 1.5 0 0 0 1.5-1.5V12M8 20h8M12 16v4M18 3v6M15 6.5L18 9.5l3-3" />
  );
}

/** The program for Windows: a window of four panes. */
export function WindowsIcon(): ReactElement {
  return <LineIcon path="M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z" />;
}

/** Something does not work. */
export function BugIcon(): ReactElement {
  return (
    <LineIcon path="M8 11a4 4 0 0 1 8 0v4a4 4 0 0 1-8 0ZM9 7.5a3 3 0 0 1 6 0M12 11v8M3.5 13H8M16 13h4.5M5 7.5L8.5 10M19 7.5L15.5 10M5 19l3.5-2.5M19 19l-3.5-2.5" />
  );
}

/** What happens to the data of the user. */
export function ShieldIcon(): ReactElement {
  return (
    <LineIcon path="M12 3.5l7 2.5v5.5c0 4.5-3 7.5-7 9c-4-1.5-7-4.5-7-9V6ZM9 12l2.2 2.2L15.2 10" />
  );
}

/** An icon of thin lines instead of filled shapes. */
function LineIcon({ path }: { path: string }): ReactElement {
  return (
    <Icon>
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Icon>
  );
}

function Icon({ children }: { children: ReactNode }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      fill="currentColor"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
