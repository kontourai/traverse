/**
 * Find the page's own text for a quote that differs only in formatting.
 *
 * Preparation escapes characters and adds Markdown syntax, so `A * B` on the page
 * becomes `A \\* B` in the text a provider reads. A provider that quotes what the
 * page says, rather than how preparation wrote it, is still quoting the page. This
 * module finds those words and returns the exact prepared slice, which then goes
 * through exact occurrence resolution like any other excerpt.
 *
 * This is not fuzzy matching. Every letter, digit and other mark must match, in
 * order, with nothing between. Only Markdown syntax, escapes and spacing may differ.
 */

const SPACE = /[\s\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/;
const HIDDEN = /[\u200b-\u200d\u2060\ufeff\u00ad]/;
const ESCAPABLE = /[\\`*_{}[\]()#+\-.!>|~&]/;
const WORD = /[\p{L}\p{N}]/u;
const LINK = /!?\[([^\]\n]*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+"[^"\n]*")?\)/g;
const MAX_QUOTE = 2000;
const MIN_WORD_CHARACTERS = 3;

type Words = { plain: string; at: number[]; kept: Uint8Array };

// A text's words without odd spacing and, when `markdown` is set, without Markdown
// syntax. An escaped mark (`\*`) is a character on the page, so it is kept; an
// unescaped `*` is emphasis preparation added. `at[i]` is where the i-th character
// of `plain` sits in `text`, and `kept` marks those places.
function wordsOnly(text: string, markdown: boolean): Words {
  const syntax = new Uint8Array(text.length);
  if (markdown) {
    for (const link of text.matchAll(LINK)) {
      const open = link.index + (link[0].startsWith("!") ? 1 : 0);
      const close = open + 1 + link[1]!.length;
      syntax.fill(1, link.index, open + 1);
      syntax.fill(1, close, link.index + link[0].length);
    }
    for (const marker of text.matchAll(/^[ \t]*(?:#{1,6}|[-*+]|\d{1,3}[.)])[ \t]+/gm)) {
      syntax.fill(1, marker.index, marker.index + marker[0].length);
    }
  }
  let plain = "";
  const at: number[] = [];
  const kept = new Uint8Array(text.length);
  const keep = (char: string, i: number) => { plain += char; at.push(i); kept[i] = 1; };
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (syntax[i] || HIDDEN.test(char)) continue;
    if (SPACE.test(char)) {
      if (plain && !plain.endsWith(" ")) keep(" ", i);
      continue;
    }
    if (markdown) {
      if (char === "\\" && ESCAPABLE.test(text[i + 1] ?? "")) {
        i++;
        keep(text[i]!, i);
        continue;
      }
      if (char === "*" || char === "`") continue;
      // An underscore is emphasis at the edge of a word, and part of a name inside one.
      if (char === "_" && !(WORD.test(text[i - 1] ?? "") && WORD.test(text[i + 1] ?? ""))) continue;
    }
    keep(char, i);
  }
  return { plain, at, kept };
}

function locate(page: string, words: Words, wanted: string): string | undefined {
  if (wanted.length > MAX_QUOTE || wanted.replace(/[^\p{L}\p{N}]/gu, "").length < MIN_WORD_CHARACTERS) return undefined;
  const found = new Set<string>();
  const cores = new Set<string>();
  for (let from = words.plain.indexOf(wanted); from !== -1; from = words.plain.indexOf(wanted, from + 1)) {
    let start = words.at[from]!;
    let end = words.at[from + wanted.length - 1]! + 1;
    // The words alone, with the escape that belongs to the first of them.
    const escaped = start > 0 && page[start - 1] === "\\" && !words.kept[start - 1];
    cores.add(page.slice(escaped ? start - 1 : start, end));
    // Take the formatting that touches the words: `**`, `[` and `](…)`, an escape.
    const wraps = (i: number) => !words.kept[i] && !SPACE.test(page[i]!) && !HIDDEN.test(page[i]!);
    while (start > 0 && wraps(start - 1)) start--;
    while (end < page.length && wraps(end)) end++;
    found.add(page.slice(start, end));
    if (cores.size > 1) return undefined;
  }
  // Copies that differ only in what surrounds them, such as a heading and the image
  // description above it, say the same thing. Cite the words they share, and leave the
  // choice of copy to exact occurrence resolution, which reports it.
  if (found.size > 1) return cores.values().next().value;
  return found.values().next().value;
}

/**
 * A finder for one prepared text. It returns the exact prepared slice for a quote that
 * matches it word for word but not in formatting or spacing, and undefined when the
 * words are not there or appear in copies whose own words are formatted differently.
 * Copies that differ only in what surrounds them share one slice, without the surroundings. Set `markdown` when preparation wrote the text as Markdown; otherwise only
 * spacing may differ. The text is indexed once, on first use.
 */
export function createQuoteFinder(page: string, options: { markdown: boolean }): (quote: string) => string | undefined {
  let words: Words | undefined;
  return (quote) => {
    words ??= wordsOnly(page, options.markdown);
    // Read the quote as plain words first, then as Markdown the provider rewrote.
    return locate(page, words, wordsOnly(quote, false).plain.trim())
      ?? (options.markdown ? locate(page, words, wordsOnly(quote, true).plain.trim()) : undefined);
  };
}
