/**
 * Facts read by rules, held to the same evidence checks as facts read by a model.
 *
 * Many pages need no model: a table with known columns, event data in the page, a
 * calendar file. The code that reads them still has to prove each value from the page,
 * point at the right copy of a repeated name, and be told apart from a model later.
 * This provider does that part. The caller supplies the reading.
 */
import { createQuoteFinder } from "./quote-formatting.js";
import type {
  ExtractionProposal,
  ExtractionProvider,
  ProviderExtractionInput,
  ProviderExtractionOutput,
} from "./types.js";

/** One value and the words on the page that state it. */
export interface RuleFact {
  /** A path from the target schema, such as `events[].title`. */
  fieldPath: string;
  value: unknown;
  /** The page's words, copied as shown. Markdown preparation may have changed their formatting. */
  quote: string;
}

/**
 * The facts of one record. The first is its anchor. The others are looked for between it and
 * the next record's anchor, then between the previous one and it, then closest to it.
 */
export type RuleRow = readonly RuleFact[];

export interface RulesProviderOptions {
  /** Names the reader, for example `venue-calendar`. Letters, digits, `.`, `_` and `-`. */
  name: string;
  /** Records in page order, or a function that reads them from the prepared text. */
  rows: readonly RuleRow[] | ((input: Pick<ProviderExtractionInput, "content" | "contentType">) => readonly RuleRow[] | Promise<readonly RuleRow[]>);
}

const PREFIX = "rules:";
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

/**
 * An extraction provider that reads by rules and calls no model.
 *
 * `extract()` treats its output like any other: a quote that is not on the page drops
 * the fact, with a warning. Each proposal's `producedBy.model` is `rules:` and the name,
 * so `isReadByRules()` can tell it from a model's.
 */
export function createRulesProvider(options: RulesProviderOptions): ExtractionProvider {
  if (!NAME.test(options.name)) {
    throw new TypeError(`rules provider name must be a short identifier: ${JSON.stringify(options.name)}`);
  }
  const identity = PREFIX + options.name;
  return {
    name: identity,
    async extract(input): Promise<ProviderExtractionOutput> {
      const { content, contentType } = input;
      const rows = typeof options.rows === "function" ? await options.rows({ content, contentType }) : options.rows;
      const cite = citer(content, contentType === "html");
      const proposals: ExtractionProposal[] = [];
      let from = 0;
      const anchors = rows.map((row) => {
        const hit = row[0] && cite.after(row[0].quote, from);
        if (hit) from = hit.at + hit.text.length;
        return hit;
      });
      let before = -1;
      rows.forEach((row, index) => {
        const anchor = anchors[index];
        const next = anchors.slice(index + 1).find((a) => a !== undefined)?.at ?? Infinity;
        row.forEach((fact, i) => {
          const hit = i === 0 ? anchor : cite.within(fact.quote, anchor?.at ?? 0, before, next);
          proposals.push({
            fieldPath: fact.fieldPath,
            candidateValue: fact.value,
            // Words that are not there go through as given, so extract() reports the drop.
            provenance: { excerpt: hit?.text ?? fact.quote, locator: "" },
            ...(hit ? { occurrenceHint: hit.copy } : {}),
            ...(fact.fieldPath.includes("[]") ? { pathIndices: [index] } : {}),
            extractor: identity,
          });
        });
        if (anchor) before = anchor.at;
      });
      return { proposals, raw: { response: "", model: identity, modelSource: "configured", tokensUsed: 0 } };
    },
  };
}

/** Whether a value came from a rules provider and not from a model. */
export function isReadByRules(proposal: Pick<ExtractionProposal, "producedBy" | "extractor">): boolean {
  return (proposal.producedBy?.model ?? proposal.extractor).startsWith(PREFIX);
}

interface Citation { text: string; at: number; copy: number }

/** Finds the page's own text for some words, and which copy of it is meant. */
function citer(content: string, markdown: boolean) {
  const reformatted = createQuoteFinder(content, { markdown });
  const known = new Map<string, { text: string; places: number[] }>();
  const find = (quote: string) => {
    let entry = known.get(quote);
    if (!entry) {
      const text = quote && content.includes(quote) ? quote : (quote && reformatted(quote)) || "";
      const places: number[] = [];
      if (text) for (let at = content.indexOf(text); at >= 0; at = content.indexOf(text, at + 1)) places.push(at);
      known.set(quote, (entry = { text, places }));
    }
    return entry;
  };
  const choose = (quote: string, pick: (places: readonly number[]) => number): Citation | undefined => {
    const { text, places } = find(quote);
    if (!places.length) return undefined;
    const i = pick(places);
    return { text, at: places[i]!, copy: i + 1 };
  };
  return {
    /** The first copy at or after a point, or the first of all when none follows. */
    after: (quote: string, from: number) => choose(quote, (places) => Math.max(0, places.findIndex((at) => at >= from))),
    /** The copy that belongs to the record at `anchor`, whose neighbours are at `before` and `next`. */
    within: (quote: string, anchor: number, before: number, next: number) => choose(quote, (places) => {
      const following = places.findIndex((at) => at >= anchor && at < next);
      if (following >= 0) return following;
      const preceding = places.filter((at) => at < anchor).length - 1;
      if (preceding >= 0 && places[preceding]! > before) return preceding;
      return places.reduce((best, at, i) => Math.abs(at - anchor) < Math.abs(places[best]! - anchor) ? i : best, 0);
    }),
  };
}
