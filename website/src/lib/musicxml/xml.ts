/**
 * Reading XML into a tree - just enough for MusicXML files. It runs the
 * same in the browser, in the Windows program and in the tests.
 *
 * @module
 */

/** One element of an XML text. */
export type XmlNode = {
  name: string;
  attributes: Readonly<Record<string, string>>;
  children: XmlNode[];
  /** The text directly in the element, without that of its children. */
  text: string;
};

/**
 * The pieces of an XML text: comments, instructions and the document type
 * (all skipped), character data, closing tags, opening tags and text.
 */
const PIECE =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?\s*>|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s>/]+)((?:\s+[^\s=>/]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;

/** One attribute inside an opening tag. */
const ATTRIBUTE = /([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** A character written by name or number, as in `&amp;` or `&#228;`. */
const ENTITY = /&(#x[0-9a-fA-F]+|#\d+|\w+);/g;

/** The characters XML knows by name. */
const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

/** The bases numbers of characters are written in. */
const HEXADECIMAL = 16;
const DECIMAL = 10;

/**
 * Reads an XML text.
 *
 * @param source - the text of the file
 * @returns the outermost element, null if the text has none
 */
export function parseXml(source: string): XmlNode | null {
  const top: XmlNode = { name: "", attributes: {}, children: [], text: "" };
  const open: XmlNode[] = [top];
  for (const piece of source.matchAll(PIECE)) {
    const [, data, closed, opened, attributes, empty, text] = piece;
    const parent = open[open.length - 1];
    if (opened !== undefined) {
      const node: XmlNode = {
        name: opened,
        attributes: readAttributes(attributes ?? ""),
        children: [],
        text: "",
      };
      parent.children.push(node);
      if (!empty) {
        open.push(node);
      }
    } else if (closed !== undefined) {
      if (open.length > 1) {
        open.pop();
      }
    } else {
      parent.text += data ?? decode(text ?? "");
    }
  }
  return top.children[0] ?? null;
}

/**
 * Finds the first child of an element with a name.
 *
 * @param node - the element, may be missing
 * @param name - the name of the child
 * @returns the child, undefined without one
 */
export function child(
  node: XmlNode | undefined,
  name: string,
): XmlNode | undefined {
  return node?.children.find((other) => other.name === name);
}

/**
 * Finds all children of an element with a name.
 *
 * @param node - the element, may be missing
 * @param name - the name of the children
 * @returns the children in their order
 */
export function childrenOf(node: XmlNode | undefined, name: string): XmlNode[] {
  return node?.children.filter((other) => other.name === name) ?? [];
}

/**
 * Reads the text of a child of an element.
 *
 * @param node - the element, may be missing
 * @param name - the name of the child
 * @returns its text without blanks around it, empty without the child
 */
export function textOf(node: XmlNode | undefined, name: string): string {
  return child(node, name)?.text.trim() ?? "";
}

/**
 * Reads the number in a child of an element.
 *
 * @param node - the element, may be missing
 * @param name - the name of the child
 * @param fallback - what to take without the child or without a number
 * @returns the number
 */
export function numberOf(
  node: XmlNode | undefined,
  name: string,
  fallback: number,
): number {
  const value = Number(textOf(node, name) || NaN);
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Reads the attributes of an opening tag.
 *
 * @param text - what stands behind the name of the tag
 * @returns the attributes by their name
 */
function readAttributes(text: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const [, name, double, single] of text.matchAll(ATTRIBUTE)) {
    attributes[name] = decode(double ?? single ?? "");
  }
  return attributes;
}

/**
 * Puts the characters written by name or number back into a text.
 *
 * @param text - a text as it stands in the file
 * @returns the text as it is meant
 */
function decode(text: string): string {
  return text.replace(ENTITY, (whole, code: string) => {
    let character = NAMED[code] ?? whole;
    if (code.startsWith("#x")) {
      character = String.fromCodePoint(parseInt(code.slice(2), HEXADECIMAL));
    } else if (code.startsWith("#")) {
      character = String.fromCodePoint(parseInt(code.slice(1), DECIMAL));
    }
    return character;
  });
}
