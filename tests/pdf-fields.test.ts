import test from "node:test";
import assert from "node:assert/strict";
import { readPdfField, type PdfFieldRegion } from "../src/index.js";

const marker = { pageNumber: 1, x: 10, y: 40, text: " 7 " };
const label = { pageNumber: 1, x: 30, y: 40, text: "Seats" };
const region: PdfFieldRegion = {
  pageNumber: 1,
  anchors: [
    { text: "7", bounds: { x: 10, y: 40, width: 10, height: 5 } },
    { text: "Seats", bounds: { x: 30, y: 40, width: 45, height: 5 } },
  ],
  values: { x: 30, y: 20, width: 50, height: 12 },
};

test("keeps competing widget and printed evidence, excluding other columns, rows and pages", () => {
  const value = { pageNumber: 1, x: 30, y: 20, text: " 12 ", start: 99 };
  const widget = { ...value, text: "13", widgetId: "choice" };
  const result = readPdfField([
    marker, label, value, { ...value, x: 80 }, { ...value, y: 32 },
    { ...value, pageNumber: 2 }, { ...value, text: " " }, widget,
  ], region);
  assert.deepEqual(result, { anchors: [marker, label], values: [value, widget] });
  assert.equal(result?.values[0], value);
  assert.equal(result?.values[1], widget);
});

test("a blank field is distinguishable from missing or ambiguous anchors", () => {
  assert.deepEqual(readPdfField([label, marker], region)?.values, []);
  for (const other of [{ ...label, text: "seats" }, { ...label, pageNumber: 2 }, { ...label, x: 75 }]) {
    assert.equal(readPdfField([marker, other], region), undefined);
  }
  assert.equal(readPdfField([label, marker, { ...marker }], region), undefined);
  assert.equal(readPdfField([label, marker], { ...region, anchors: [region.anchors[0], region.anchors[0]] }), undefined);
  assert.deepEqual(readPdfField([label, marker], { ...region, values: region.anchors[0].bounds })?.values, []);
});

test("rejects unsafe page numbers, empty anchors and malformed geometry", () => {
  for (const invalid of [{ pageNumber: 0 }, { pageNumber: 1.1 }, { anchors: [] },
    { anchors: [{ text: " ", bounds: region.values }] }, { values: { ...region.values, y: NaN } },
    { values: { ...region.values, width: -1 } }, { values: { ...region.values, height: Infinity } }]) {
    assert.throws(() => readPdfField([], { ...region, ...invalid }), RangeError);
  }
});
