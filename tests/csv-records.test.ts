import assert from "node:assert/strict";
import { it } from "node:test";
import { readCsvRecords } from "../src/index.js";

it("locates repeated multiline records without losing printed quotes, zeros or empty columns", () => {
  const raw = '"🎭, ""stage""\r\nB",0,,';
  const input = "\uFEFFVenue,Seats,A,B\r\n\n" + raw + "\r" + raw + "\n";
  const rows = readCsvRecords(input);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].start, 1);
  for (const row of rows.slice(1)) {
    assert.equal(input.slice(row.start, row.end), raw);
    assert.deepEqual(row.values, ['🎭, "stage"\r\nB', "0", "", ""]);
  }
  assert.equal(rows[2].start, rows[1].end + 1);
  assert.deepEqual(readCsvRecords('""\n,\n a ').map(r => r.values), [[""], ["", ""], [" a "]]);
});

it("fails on ambiguous quoting and rejects invalid or exceeded bounds", () => {
  for (const bad of ['a"b', '"a" x', 'a\nb,"c', '"""']) assert.throws(() => readCsvRecords(bad), SyntaxError);
  for (const n of [0, -1, 1.2, Infinity, NaN]) assert.throws(() => readCsvRecords("", n), RangeError);
  assert.deepEqual(readCsvRecords("\uFEFF\n"), []);
  assert.equal(readCsvRecords("x,\n", 1, 2).length, 1);
  assert.throws(() => readCsvRecords("x,", 1, 1), RangeError);
  assert.throws(() => readCsvRecords("x\ny", 1), RangeError);
});
