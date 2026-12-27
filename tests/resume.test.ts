import assert from "node:assert/strict";
import { test } from "node:test";
import { createExtractionSession, serializePortableExtractionResult } from "../src/index.js";
import type { ExtractionProvider } from "../src/index.js";

const input = {
  content: ["A", "B", "C"].map(letter => letter.repeat(12000)).join(""), contentType: "text" as const,
  sourceRef: "fixture", targetSchema: [{ path: "name", type: "string" as const }],
  chunkSize: 12000, chunkOverlap: 0,
};
const answer = (text: string) => ({
  proposals: [{ fieldPath: "name", candidateValue: text, extractor: "fixture", provenance: { excerpt: text, locator: "" } }],
  raw: { response: "", model: "fixture", tokensUsed: 4 },
});

test("retry one gap in place, retain offsets, and never rebill successful siblings", async () => {
  const calls: number[] = [];
  const provider: ExtractionProvider = { name: "fixture", async extract(request) {
    calls.push(request.chunkIndex!);
    if (calls.length === 2) throw new Error("temporary");
    return answer(request.content);
  } };
  const session = createExtractionSession({ ...input, provider, concurrency: 2 });
  const first = await session.run({ maxProviderCalls: 3 });
  assert.equal(first.partial?.reason, "provider-failure");
  assert.equal(first.totalTokensUsed, 8);
  first.raw.model = "changed";
  first.proposals.length = 0;
  const second = await session.run({ maxProviderCalls: 1 });
  assert.deepEqual(calls, [0, 1, 2, 1]);
  assert.equal(second.partial, undefined);
  assert.equal(second.providerCalls, 1);
  assert.equal(second.totalTokensUsed, 4);
  assert.equal(second.raw.model, "fixture");
  assert.deepEqual(second.proposals.map(p => p.provenance.locator), ["chars:0-12000", "chars:12000-24000", "chars:24000-36000"]);
  assert.doesNotThrow(() => serializePortableExtractionResult(second));
  assert.equal((await session.run({ maxProviderCalls: 1 })).providerCalls, 0);
});

test("explicit resume respects batch budgets, cancellation, and incomplete answers", async () => {
  const calls: number[] = [];
  const provider: ExtractionProvider = { name: "fixture", async extract(request) {
    calls.push(request.chunkIndex!);
    return { ...answer(request.content), truncated: calls.length === 3 };
  }, async extractBatch(requests) {
    return Promise.all(requests.map(async request => ({ status: "fulfilled" as const, value: await this.extract(request) })));
  }};
  const session = createExtractionSession({ ...input, provider, batchSize: 2 });
  await assert.rejects(session.run({ maxProviderCalls: 0 }));
  const first = session.run({ maxProviderCalls: 1 });
  await assert.rejects(session.run({ maxProviderCalls: 1 }), /in progress/);
  assert.equal((await first).partial?.remainingChunks, 1);
  assert.equal((await session.run({ maxProviderCalls: 1, signal: AbortSignal.abort() })).partial?.completedChunks, 2);
  assert.equal((await session.run({ maxProviderCalls: 1 })).coverage?.at(-1)?.status, "output-truncated");
  assert.equal((await session.run({ maxProviderCalls: 1 })).partial, undefined);
  assert.deepEqual(calls, [0, 1, 2, 2]);
});
