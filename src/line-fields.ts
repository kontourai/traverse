import type { RuleFact } from "./rules.js";

/** A verbatim candidate and its half-open UTF-16 offsets in the prepared text. */
export interface LineFieldMatch extends RuleFact {
  value: string;
  quoteStart: number;
  valueStart: number;
  valueEnd: number;
}

/**
 * Read every match of a caller-owned pattern, one physical line at a time.
 * The whole match is the quote. Only the named group "value" is a candidate.
 * This preserves printed markers and labels as evidence without interpreting them.
 */
export function readLineFields(content: string, fieldPath: string, pattern: RegExp): LineFieldMatch[] {
  const flags = pattern.flags.replace(/[dgy]/g, "") + "dg";
  const reader = new RegExp(pattern.source, flags);
  const fields: LineFieldMatch[] = [];
  for (const line of content.matchAll(/[^\r\n\f\u2028\u2029]+/g)) {
    for (const match of line[0].matchAll(reader)) {
      if (!match.groups || !Object.hasOwn(match.groups, "value")) {
        throw new TypeError("A line field pattern must capture a named group <value>");
      }
      const value = match.groups.value;
      const span = match.indices!.groups!.value;
      if (!value?.trim() || !span) continue;
      const [start, end] = span;
      if (start < match.index! || end > match.index! + match[0].length) {
        throw new TypeError("The captured value must be inside the matched quote");
      }
      fields.push({
        fieldPath, value, quote: match[0], quoteStart: line.index! + match.index!,
        valueStart: line.index! + start, valueEnd: line.index! + end,
      });
    }
  }
  return fields;
}
