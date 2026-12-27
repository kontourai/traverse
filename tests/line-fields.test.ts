import assert from "node:assert/strict";
import { it } from "node:test";
import { createRulesProvider, extract, readLineFields } from "../src/index.js";

const seats = /Seats available[. ]+12b\s+(?<value>\d+)$/i;

it("keeps row numbers, blank values and page breaks out of the candidate", () => {
  const text = "Seats available ... 12b\n13\nSeats available ... 12b\f8\rSeats available ... 12a 9";
  assert.deepEqual(readLineFields(text, "seats", seats), []);
  assert.deepEqual(readLineFields("Seat:\nSeat:   ", "seats", /Seat:(?<value>.*)/), []);
});

it("preserves duplicates, conflicts, zero and original offsets, including surrogate pairs", () => {
  const text = "🎭 Seats available ... 12b 7\r\nSeats available ... 12b 7\u2028Seats available ... 12b 0";
  const fields = readLineFields(text, "seats", seats);
  assert.deepEqual(fields.map(f => f.value), ["7", "7", "0"]);
  assert.equal(fields[0]?.quoteStart, 3);
  for (const field of fields) {
    assert.equal(text.slice(field.quoteStart, field.quoteStart + field.quote.length), field.quote);
    assert.equal(text.slice(field.valueStart, field.valueEnd), field.value);
    assert.equal(field.valueEnd, field.quoteStart + field.quote.length);
  }
});

it("reads multiple fields without consuming the caller's regular expression", () => {
  const reader = /row (\d+) (?<value>\d+)?/gy;
  reader.lastIndex = 15;
  const fields = readLineFields("row 1 1 row 2  row 3 6", "count", reader);
  assert.deepEqual(fields.map(f => [f.value, f.valueStart]), [["1", 6], ["6", 21]]);
  assert.equal(reader.lastIndex, 15);
});

it("rejects matches without named evidence or with evidence outside the quote", () => {
  assert.throws(() => readLineFields("A 7", "count", /A (\d)/), /named group/);
  assert.throws(() => readLineFields("A 7", "count", /A (?=(?<value>\d))/), /inside/);
});

it("feeds verbatim candidates into rules extraction with repeated evidence", async () => {
  const content = "Seats available ... 12b 7\nSeats available ... 12b 7";
  const provider = createRulesProvider({
    name: "seating",
    rows: ({ content }) => readLineFields(content, "shows[].seats", seats).map(field => [field]),
  });
  const result = await extract({
    content, contentType: "text", sourceRef: "fixture", provider,
    targetSchema: [{ path: "shows[].seats", type: "string" }],
  });
  assert.deepEqual(result.proposals.map(p => p.provenance.occurrence?.selected.index), [0, 1]);
  assert.ok(result.proposals.every(p => p.provenance.excerpt === "Seats available ... 12b 7"));
});
