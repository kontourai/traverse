import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRulesProvider, extract, isReadByRules } from "../src/index.js";
import type { ExtractionProvider, RuleRow, TargetFieldSchema } from "../src/index.js";

const targetSchema: TargetFieldSchema[] = [
  { path: "events[].title", type: "string" },
  { path: "events[].date", type: "date" },
  { path: "venue", type: "string" },
];
const show = (title: string, date: string, quote: string): RuleRow => [
  { fieldPath: "events[].title", value: title, quote: title },
  { fieldPath: "events[].date", value: date, quote },
];
const run = (content: string, rows: Parameters<typeof createRulesProvider>[0]["rows"], contentType: "html" | "text" = "html") =>
  extract({ content, contentType, sourceRef: "fixture", targetSchema, provider: createRulesProvider({ name: "calendar", rows }) });

describe("rules provider", () => {
  const page = "<main><p>Pottery * Weaving</p><p>May 3</p><p>Open studio</p><p>May 10</p><p>Open studio</p><p>May 17</p></main>";
  const rows = [show("Pottery * Weaving", "2027-05-03", "May 3"), show("Open studio", "2027-05-10", "May 10"), show("Open studio", "2027-05-17", "May 17")];

  it("proves each value from the page and points at the right copy of a repeated title", async () => {
    const result = await run(page, rows);
    assert.equal(result.proposals.length, 6);
    const titles = result.proposals.filter((p) => p.fieldPath === "events[].title");
    assert.deepEqual(titles.map((p) => [p.candidateValue, p.pathIndices]), [["Pottery * Weaving", [0]], ["Open studio", [1]], ["Open studio", [2]]]);
    assert.equal(titles[0]!.provenance.excerpt, "Pottery \\* Weaving");
    assert.deepEqual(titles.slice(1).map((p) => p.provenance.occurrence?.selected.index), [0, 1]);
    assert.ok(titles[1]!.provenance.occurrence!.selected.start < titles[2]!.provenance.occurrence!.selected.start);
  });

  it("is told apart from a model, and costs nothing", async () => {
    const result = await run(page, rows);
    assert.ok(result.proposals.every(isReadByRules));
    assert.equal(result.proposals[0]!.producedBy?.model, "rules:calendar");
    assert.equal(result.totalTokensUsed, 0);
    const model: ExtractionProvider = {
      name: "model-fixture",
      extract: async () => ({ raw: { response: "", model: "some-model", modelSource: "provider-reported" }, proposals: [{ fieldPath: "venue", candidateValue: "x", extractor: "model-fixture", provenance: { excerpt: "Open studio", locator: "" } }] }),
    };
    const other = await extract({ content: page, contentType: "html", sourceRef: "fixture", targetSchema, provider: model });
    assert.equal(isReadByRules(other.proposals[0]!), false);
  });

  it("drops a fact whose words are not on the page, and keeps the rest of its row", async () => {
    const result = await run(page, [show("Open studio", "2027-06-01", "June 1")]);
    assert.deepEqual(result.proposals.map((p) => p.fieldPath), ["events[].title"]);
    assert.ok(result.warnings?.some((w) => w.includes("excerpt not found")));
  });

  it("looks for a row's other facts within its own record", async () => {
    const text = "Doors 6 pm\nFirst show 7 pm\nSecond show 7 pm";
    const time: TargetFieldSchema[] = [{ path: "events[].title", type: "string" }, { path: "events[].time", type: "string" }];
    const row = (title: string): RuleRow => [{ fieldPath: "events[].title", value: title, quote: title }, { fieldPath: "events[].time", value: "19:00", quote: "7 pm" }];
    const result = await extract({ content: text, contentType: "text", sourceRef: "fixture", targetSchema: time, provider: createRulesProvider({ name: "t", rows: [row("First show"), row("Second show")] }) });
    assert.deepEqual(result.proposals.filter((p) => p.fieldPath === "events[].time").map((p) => p.provenance.occurrence?.selected.index), [0, 1]);
    // A page can also put the time above the title.
    const above = await extract({ content: "7 pm\nFirst show\n7 pm\nSecond show", contentType: "text", sourceRef: "fixture", targetSchema: time, provider: createRulesProvider({ name: "t", rows: [[row("Second show")[0]!, row("Second show")[1]!]] }) });
    assert.deepEqual(above.proposals.map((p) => p.provenance.occurrence?.selected.index), [0, 1]);
  });

  it("can read from the prepared text, and leaves plain fields without a position", async () => {
    const result = await run("Venue: The Hall", ({ content }) => [[{ fieldPath: "venue", value: content.slice(7), quote: content.slice(7) }]], "text");
    assert.equal(result.proposals[0]?.candidateValue, "The Hall");
    assert.equal(result.proposals[0]?.pathIndices, undefined);
  });

  it("refuses a name that could not serve as an identity", () => {
    for (const name of ["", "has space", "https://x.test/key=secret", "-x"]) assert.throws(() => createRulesProvider({ name, rows: [] }), TypeError, name);
  });
});
