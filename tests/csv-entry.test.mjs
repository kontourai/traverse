import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { readCsvRecords } from "@kontourai/traverse/csv";

test("the public CSV entry works as a standalone browser module", async () => {
  const source = await readFile(new URL(import.meta.resolve("@kontourai/traverse/csv")), "utf8");
  const standalone = await import("data:text/javascript," + encodeURIComponent(source));
  const input = 'a,"b,c"';
  assert.deepEqual(standalone.readCsvRecords(input), readCsvRecords(input));
  assert.deepEqual(Object.keys(standalone), ["readCsvRecords"]);
});
