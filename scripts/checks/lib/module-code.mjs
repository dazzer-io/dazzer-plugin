/**
 * @purpose Reads a hooks module's code the one way every check reads it: comments, strings,
 * templates and regular expressions blanked, every offset and newline kept, and brackets matched on
 * what is left. check-module-shape.mjs and check-readme-discloses.mjs each kept a copy until the
 * review of the 1.1.0 release found the two had drifted, so one read a regular expression the
 * other took for code.
 */

const IDENT = /[\w$]/;

/**
 * The source with comments, strings, templates and regular expressions blanked, newlines kept.
 * `note`, when given, is told each template and each regular expression with its offsets, so a check
 * can read what a template holds between its ${ and }, which is code and is blanked here with it.
 */
export function blank(src, note) {
  const blanked = (text) => text.replace(/[^\n]/g, " ");
  let out = "";
  let i = 0;
  /** The last character of code written, and the word it ends, to tell a regex from a division. */
  const before = () => {
    const code = out.trimEnd();
    return { char: code.at(-1) ?? "", word: code.match(/[\w$]+$/)?.[0] ?? "" };
  };
  while (i < src.length) {
    const c = src[i];
    const d = src[i + 1];
    if (c === "/" && d === "/") {
      const end = src.indexOf("\n", i);
      const j = end < 0 ? src.length : end;
      out += blanked(src.slice(i, j));
      i = j;
    } else if (c === "/" && d === "*") {
      const end = src.indexOf("*/", i + 2);
      const j = end < 0 ? src.length : end + 2;
      out += blanked(src.slice(i, j));
      i = j;
    } else if (c === "'" || c === '"') {
      // A quote string ends at its line: an apostrophe in JSX text blanks that line's end, no more.
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== "\n") j += src[j] === "\\" ? 2 : 1;
      const closed = src[j] === c;
      out += c + blanked(src.slice(i + 1, j)) + (closed ? c : "");
      i = closed ? j + 1 : j;
    } else if (c === "`") {
      let j = i + 1;
      let depth = 0;
      while (j < src.length && !(depth === 0 && src[j] === "`")) {
        if (src[j] === "\\") j += 1;
        else if (src[j] === "$" && src[j + 1] === "{") (depth += 1), (j += 1);
        else if (depth > 0 && src[j] === "{") depth += 1;
        else if (depth > 0 && src[j] === "}") depth -= 1;
        j += 1;
      }
      out += "`" + blanked(src.slice(i + 1, j)) + "`";
      note?.("template", i, j + 1);
      i = j + 1;
    } else if (c === "/" && (/^$|[(,=:[!&|?{};+\-*%~^]/.test(before().char) || ["return", "typeof", "case"].includes(before().word))) {
      let j = i + 1;
      let inClass = false;
      while (j < src.length && src[j] !== "\n" && !(src[j] === "/" && !inClass)) {
        if (src[j] === "\\") j += 1;
        else if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        j += 1;
      }
      while (IDENT.test(src[j + 1] ?? "")) j += 1;
      out += "/" + blanked(src.slice(i + 1, j + 1));
      note?.("regex", i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

/** Each ${...} of the templates in `src`, one inside another included: where its code starts, that code blanked, and whether it holds a regular expression. */
export function holesIn(src) {
  const templates = [];
  blank(src, (kind, start, end) => kind === "template" && templates.push([start, end]));
  const holes = [];
  for (const [start, end] of templates) {
    for (let i = start + 1; i < end - 1; i++) {
      if (src[i] === "\\") i += 1;
      else if (src[i] === "$" && src[i + 1] === "{") {
        let depth = 1;
        let j = i + 2;
        while (j < end - 1 && depth > 0) {
          if (src[j] === "\\") j += 1;
          else if (src[j] === "{") depth += 1;
          else if (src[j] === "}") depth -= 1;
          j += 1;
        }
        const at = i + 2;
        const text = src.slice(at, j - 1);
        let hasRegex = false;
        const code = blank(text, (kind) => void (hasRegex ||= kind === "regex"));
        holes.push({ at, code, hasRegex }, ...holesIn(text).map((hole) => ({ ...hole, at: hole.at + at })));
        i = j - 1;
      }
    }
  }
  return holes;
}

export const OPEN = { "(": ")", "[": "]", "{": "}" };
export const CLOSE = { ")": "(", "]": "[", "}": "{" };

/** The index of the bracket closing the one at `at`; the text's end when it never closes. */
export function closing(code, at) {
  let depth = 0;
  for (let i = at; i < code.length; i++) {
    if (OPEN[code[i]]) depth += 1;
    else if (CLOSE[code[i]] && --depth === 0) return i;
  }
  return code.length;
}
