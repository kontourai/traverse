import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { locatePdfWidget, readPdfField } from "@kontourai/traverse/pdf-fields";
import { locatePdfWidget as root } from "@kontourai/traverse";

const target = { name: "seats[0]", x: 30, y: 20 };
const item = { fieldName: "page.section.seats[0]", fieldValue: "", rect: [30,20,50,32] };
test("browser entry preserves blank widget identity with no runtime dependencies", async () => {
  const source = await readFile(new URL(import.meta.resolve("@kontourai/traverse/pdf-fields")), "utf8");
  const standalone = await import("data:text/javascript," + encodeURIComponent(source));
  assert.equal(root, locatePdfWidget);
  assert.equal(typeof readPdfField, "function");
  assert.equal(standalone.locatePdfWidget([item], target), item);
  const near = { ...item, fieldName: target.name, rect: [29,21,50,32] };
  assert.equal(locatePdfWidget([near], target), undefined);
  assert.equal(locatePdfWidget([near], { ...target, tolerance: 1 }), near);
  assert.equal(locatePdfWidget([item,near], target), undefined);
  assert.equal(locatePdfWidget([{ ...item, fieldName: "noseats[0]" }], target), undefined);
});

test("refuses invalid widget origins, ranges and target geometry", () => {
  for (const rect of [undefined, [], [30,20], [30,20,30,25], [30,20,35,19],
    [NaN,20,35,25], [30,20,35,Infinity], [30,,35,25]]) {
    assert.equal(locatePdfWidget([{ ...item, rect }], target), undefined);
  }
  for (const patch of [{ name: " " }, { name: "a.b" }, { x: NaN }, { y: Infinity }, { tolerance: -1 }]) {
    assert.throws(() => locatePdfWidget([], { ...target, ...patch }), RangeError);
  }
});
