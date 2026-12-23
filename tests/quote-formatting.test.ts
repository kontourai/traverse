import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createQuoteFinder, extract } from "../src/index.js";
import type { ExtractionProvider, TargetFieldSchema } from "../src/index.js";

const schema: TargetFieldSchema[] = [{ path: "title", type: "string" }];
const quoting = (...excerpts: string[]): ExtractionProvider => ({
  name: "quoting-fixture",
  async extract() {
    return {
      raw: { response: "fixture", model: "fixture" },
      proposals: excerpts.map((excerpt) => ({
        fieldPath: "title", candidateValue: excerpt, extractor: "quoting-fixture", provenance: { excerpt, locator: "untrusted" },
      })),
    };
  },
});
const run = (content: string, contentType: "html" | "text", ...excerpts: string[]) =>
  extract({ content, contentType, sourceRef: "fixture", targetSchema: schema, provider: quoting(...excerpts) });

describe("quotes that differ from the prepared text only in formatting", () => {
  const html = "<main><p>Pottery * Weaving * Printmaking</p><p>Meet at <a href=\"https://example.test/hall\">the main hall</a> by <b>nine</b> sharp</p></main>";

  it("cites the prepared slice when preparation escaped the page's characters", async () => {
    const result = await run(html, "html", "Pottery * Weaving * Printmaking");
    assert.equal(result.proposals.length, 1);
    const { excerpt, occurrence } = result.proposals[0]!.provenance;
    assert.equal(excerpt, "Pottery \\* Weaving \\* Printmaking");
    assert.equal(occurrence!.selected.end - occurrence!.selected.start, excerpt.length);
    assert.equal(result.proposals[0]!.provenance.locator, `chars:${occurrence!.selected.start}-${occurrence!.selected.end}`);
    assert.ok(result.warnings?.some((w) => w.startsWith("cited the prepared text for 1 excerpt")));
  });

  it("reads through links and emphasis", async () => {
    const result = await run(html, "html", "Meet at the main hall by nine sharp");
    assert.equal(result.proposals[0]?.provenance.excerpt, "Meet at [the main hall](https://example.test/hall) by **nine** sharp");
  });

  it("still drops changed, reordered, skipped or invented words", async () => {
    const result = await run(html, "html", "Pottery and Weaving", "Weaving * Pottery", "Pottery * Printmaking", "Pottery Weaving", "Glassblowing");
    assert.deepEqual(result.proposals, []);
    assert.equal(result.warnings?.filter((w) => w.includes("excerpt not found")).length, 5);
  });

  it("leaves an exact quote and its warnings alone", async () => {
    const result = await run(html, "html", "Pottery \\* Weaving");
    assert.equal(result.proposals[0]?.provenance.excerpt, "Pottery \\* Weaving");
    assert.ok(!result.warnings?.some((w) => w.includes("differed only")));
  });

  it("cites the shared words when copies differ only in what surrounds them", async () => {
    // A linked card often repeats its heading as the image description.
    const card = "<main><a href=\"/a\"><img alt=\"Pottery * Weaving\" src=\"a.jpg\"><p>Pottery * Weaving</p></a></main>";
    const { proposals } = await run(card, "html", "Pottery * Weaving");
    assert.equal(proposals[0]?.provenance.excerpt, "Pottery \\* Weaving");
    assert.equal(proposals[0]?.provenance.occurrence?.count, 2);
    assert.equal(proposals[0]?.provenance.occurrence?.ambiguous, true);
    const find = createQuoteFinder("**Week one** then _Week one_", { markdown: true });
    assert.equal(find("Week  one"), "Week one");
    // An escape on the first character belongs to the words.
    assert.equal(createQuoteFinder("[\\*Open day](/a) and \\*Open day", { markdown: true })("*Open day"), "\\*Open day");
  });

  it("treats marks in plain text as characters and allows only spacing to differ", async () => {
    assert.equal((await run("Rows 12*15 and\u00a0\n more", "text", "12*15 and more")).proposals[0]?.provenance.excerpt, "12*15 and\u00a0\n more");
    assert.deepEqual((await run("Rows 12*15 and more", "text", "1215 and more")).proposals, []);
  });

  it("refuses copies it cannot tell apart, and very short quotes", () => {
    const find = createQuoteFinder("Week **one** then Week _one_", { markdown: true });
    assert.equal(find("Week one"), undefined);
    assert.equal(createQuoteFinder("a\\*b", { markdown: true })("a*b"), undefined);
    assert.equal(createQuoteFinder("12\\~15 rows", { markdown: true })("1215 rows"), undefined);
  });
});
