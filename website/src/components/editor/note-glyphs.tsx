/**
 * Small drawings of notes and signs for the buttons of the note editor.
 *
 * @module
 */
import type { ReactElement, ReactNode } from "react";

/** What a drawing can show. */
export type GlyphKind =
  | "whole"
  | "half"
  | "quarter"
  | "eighth"
  | "sixteenth"
  | "dotted"
  | "rest"
  | "tie"
  | "beam"
  | "louder"
  | "softer"
  | "slur"
  | "tuplet"
  | "staccato"
  | "accent"
  | "tenuto"
  | "fermata"
  | "trill";

const STEM = <path d="M13.4 24.5V5" strokeWidth="1.4" stroke="currentColor" />;

const FLAG = (
  <path
    d="M13.4 5c.8 4.6 6.6 5.6 4.6 12"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
  />
);

const FULL_HEAD = (
  <ellipse cx="9" cy="25" rx="4.8" ry="3.4" transform="rotate(-20 9 25)" />
);

const OPEN_HEAD = (
  <ellipse
    cx="9"
    cy="25"
    rx="4.2"
    ry="2.9"
    transform="rotate(-20 9 25)"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
  />
);

/** How a thin line is drawn. */
const LINE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** The parts of every drawing, on a field 24 wide and 32 high. */
const GLYPHS: Record<GlyphKind, ReactNode> = {
  whole: (
    <ellipse
      cx="12"
      cy="20"
      rx="5.4"
      ry="3.4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    />
  ),
  half: (
    <>
      {OPEN_HEAD}
      {STEM}
    </>
  ),
  quarter: (
    <>
      {FULL_HEAD}
      {STEM}
    </>
  ),
  eighth: (
    <>
      {FULL_HEAD}
      {STEM}
      {FLAG}
    </>
  ),
  sixteenth: (
    <>
      {FULL_HEAD}
      {STEM}
      {FLAG}
      <g transform="translate(0 5)">{FLAG}</g>
    </>
  ),
  dotted: (
    <>
      {FULL_HEAD}
      {STEM}
      <circle cx="18.5" cy="25" r="1.7" />
    </>
  ),
  rest: (
    <path
      d="m9.5 6 5.5 6.5-4 5 5 6.5c-4-1.8-7.5 0.5-4 4.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  tie: (
    <>
      <ellipse cx="6" cy="15" rx="3.6" ry="2.6" transform="rotate(-20 6 15)" />
      <ellipse
        cx="18"
        cy="15"
        rx="3.6"
        ry="2.6"
        transform="rotate(-20 18 15)"
      />
      <path
        d="M5 21q7 6 14 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
  beam: (
    <>
      <ellipse cx="6" cy="25" rx="3.6" ry="2.6" transform="rotate(-20 6 25)" />
      <ellipse
        cx="17"
        cy="23"
        rx="3.6"
        ry="2.6"
        transform="rotate(-20 17 23)"
      />
      <path
        d="M9.3 24.5V8M20.3 22.5V6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <path d="M9.3 8l11-2" stroke="currentColor" strokeWidth="3.2" />
    </>
  ),
  louder: <path d="M21 10 3 16l18 6" {...LINE} />,
  softer: <path d="m3 10 18 6-18 6" {...LINE} />,
  slur: (
    <>
      <ellipse cx="6" cy="22" rx="3.6" ry="2.6" transform="rotate(-20 6 22)" />
      <ellipse
        cx="18"
        cy="18"
        rx="3.6"
        ry="2.6"
        transform="rotate(-20 18 18)"
      />
      <path d="M4 15q7-9 15-4" {...LINE} />
    </>
  ),
  tuplet: (
    <>
      <path d="M2 20v-7h5M22 20v-7h-5" {...LINE} />
      <text x="12" y="18" fontSize="13" fontStyle="italic" textAnchor="middle">
        3
      </text>
    </>
  ),
  staccato: noteBelow(<circle cx="12" cy="10" r="2.2" />),
  accent: noteBelow(<path d="m6 5 12 5-12 5" {...LINE} />),
  tenuto: noteBelow(<path d="M6 10h12" {...LINE} />),
  fermata: noteBelow(
    <>
      <path d="M4 14a8 8 0 0 1 16 0" {...LINE} />
      <circle cx="12" cy="13" r="1.7" />
    </>,
  ),
  trill: noteBelow(
    <text x="12" y="14" fontSize="15" fontStyle="italic" textAnchor="middle">
      tr
    </text>,
  ),
};

/** A note or a sign, drawn in the colour of the text around it. */
export function NoteGlyph({ kind }: { kind: GlyphKind }): ReactElement {
  return (
    <svg
      viewBox="0 0 24 32"
      className="h-7 w-5"
      fill="currentColor"
      aria-hidden="true"
    >
      {GLYPHS[kind]}
    </svg>
  );
}

/** A sign above the head of a note. */
function noteBelow(sign: ReactNode): ReactElement {
  return (
    <>
      <ellipse
        cx="12"
        cy="24"
        rx="4.8"
        ry="3.4"
        transform="rotate(-20 12 24)"
      />
      {sign}
    </>
  );
}
