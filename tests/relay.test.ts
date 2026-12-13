import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FakeModelRuntime,
  ModelInvocationError,
  RecordingModelRuntime,
  type ModelRuntime,
} from "@kontourai/relay";
import { buildRelayExtractionSchema, createRelayExtractionProvider } from "../src/relay.js";
import { normalizeProviderFailure } from "../src/provider-conformance.js";

const input = {
  content: "Ada lives in Denver.", contentType: "text" as const,
  targetSchema: [{ path: "person.name", type: "string" as const, required: true }],
};

describe("Relay extraction provider", () => {
  it("builds a strict scalar proposal schema without guessing nested value shapes", () => {
    assert.deepEqual(buildRelayExtractionSchema([
      { path: "amount", type: "number" },
      { path: "label", type: "string" },
      { path: "active", type: "boolean" },
      { path: "date", type: "date" },
      { path: "kind", type: "enum", enumValues: ["a", "b"] }
    ]), {
      type: "object",
      additionalProperties: false,
      properties: {
        proposals: {
          type: "array",
          description: "One proposal per DISTINCT value the content states for a field: two different values for one field are two proposals, so a reviewer sees the conflict; the same value stated more than once is ONE proposal.",
          items: { anyOf: [
            {
              type: "object",
              additionalProperties: false,
              properties: {
                fieldPath: { type: "string", enum: ["amount"], description: "Exact target field path." },
                value: { type: "number" },
                confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
                excerpt: { type: "string", description: "Verbatim source span the value came from." },
                locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
                occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." }
              },
              required: ["fieldPath", "value", "confidence", "excerpt", "locator", "occurrenceHint"]
            },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                fieldPath: { type: "string", enum: ["label"], description: "Exact target field path." },
                value: { type: "string" },
                confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
                excerpt: { type: "string", description: "Verbatim source span the value came from." },
                locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
                occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." }
              },
              required: ["fieldPath", "value", "confidence", "excerpt", "locator", "occurrenceHint"]
            },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                fieldPath: { type: "string", enum: ["active"], description: "Exact target field path." },
                value: { type: "boolean" },
                confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
                excerpt: { type: "string", description: "Verbatim source span the value came from." },
                locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
                occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." }
              },
              required: ["fieldPath", "value", "confidence", "excerpt", "locator", "occurrenceHint"]
            },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                fieldPath: { type: "string", enum: ["date"], description: "Exact target field path." },
                value: { type: "string", description: "ISO 8601 date, e.g. 2026-06-09." },
                confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
                excerpt: { type: "string", description: "Verbatim source span the value came from." },
                locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
                occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." }
              },
              required: ["fieldPath", "value", "confidence", "excerpt", "locator", "occurrenceHint"]
            },
            {
              type: "object",
              additionalProperties: false,
              properties: {
                fieldPath: { type: "string", enum: ["kind"], description: "Exact target field path." },
                value: { type: "string", enum: ["a", "b"] },
                confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
                excerpt: { type: "string", description: "Verbatim source span the value came from." },
                locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
                occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." }
              },
              required: ["fieldPath", "value", "confidence", "excerpt", "locator", "occurrenceHint"]
            },
          ] }
        }
      },
      required: ["proposals"]
    });
    assert.throws(() => buildRelayExtractionSchema([{ path: "items", type: "array" }]), /requires a nested schema/);
    assert.throws(() => buildRelayExtractionSchema([{ path: "record", type: "object" }]), /requires a nested schema/);
  });

  it("translates Relay tool calls into Traverse proposals", async () => {
    const runtime = new FakeModelRuntime([{
      provider: "fixture", model: "fixture-model", outputText: "", latencyMs: 1,
      toolCalls: [{ id: "1", name: "submit_extraction_proposals", input: { proposals: [{ fieldPath: "person.name", value: "Ada", confidence: 0.9, excerpt: "Ada" }] } }],
      usage: { totalTokens: 7 }, stopReason: "tool_use",
    }]);
    const output = await createRelayExtractionProvider({ runtime }).extract(input);
    assert.equal(output.proposals[0]?.candidateValue, "Ada");
    assert.equal(output.proposals[0]?.extractor, `relay-extraction-provider:${runtime.id}`);
    assert.deepEqual(output.raw, { response: JSON.stringify({ proposals: [{ fieldPath: "person.name", value: "Ada", confidence: 0.9, excerpt: "Ada" }] }), model: "fixture-model", tokensUsed: 7 });
  });

  it("preserves Relay retryability in Traverse failure normalization", () => {
    const runtime: ModelRuntime = { id: "failing", capabilities: () => ({ structuredTools: true, streaming: false, abort: true, usage: true }), async invoke() { throw new ModelInvocationError("RATE_LIMITED", "limited", true); } };
    const provider = createRelayExtractionProvider({ runtime });
    const normalized = normalizeProviderFailure(provider, new ModelInvocationError("RATE_LIMITED", "limited", true));
    assert.equal(normalized.kind, "rate-limit");
    assert.equal(normalized.retryable, true);
  });

  it("exposes one physical batch only when the Relay runtime truthfully supports it", async () => {
    const result = (value: string) => ({
      provider: "fixture",
      model: "fixture-model",
      outputText: "",
      latencyMs: 1,
      toolCalls: [{
        id: value,
        name: "submit_extraction_proposals",
        input: {
          proposals: [{
            fieldPath: "person.name",
            value,
            confidence: 0.9,
            excerpt: value,
            locator: null,
            occurrenceHint: null,
          }],
        },
      }],
      usage: { totalTokens: 7 },
      stopReason: "tool_use",
    });
    const runtime = new FakeModelRuntime([
      result("Ada"),
      { code: "RATE_LIMITED", message: "limited item", retryable: true },
      result("Grace"),
    ]);
    const provider = createRelayExtractionProvider({ runtime });
    assert.equal(provider.capabilities?.maxBatchSize, 100);
    const outcomes = await provider.extractBatch!([
      { ...input, content: "Ada" },
      { ...input, content: "limited" },
      { ...input, content: "Grace" },
    ]);
    assert.equal(runtime.physicalInvocationCount, 1);
    assert.deepEqual(outcomes.map((outcome) =>
      outcome.status === "fulfilled"
        ? outcome.value.proposals[0]?.candidateValue
        : normalizeProviderFailure(provider, outcome.reason).kind),
    ["Ada", "rate-limit", "Grace"]);
    const firstSignal = new AbortController();
    const secondSignal = new AbortController();
    await assert.rejects(
      () => provider.extractBatch!([
        { ...input, signal: firstSignal.signal },
        { ...input, signal: secondSignal.signal },
      ]),
      (error: unknown) =>
        error instanceof ModelInvocationError && error.code === "INVALID_REQUEST",
    );
    assert.equal(runtime.physicalInvocationCount, 1);

    const recording = new RecordingModelRuntime(new FakeModelRuntime([result("unused")]));
    const singleOnly = createRelayExtractionProvider({ runtime: recording });
    assert.equal(singleOnly.extractBatch, undefined);
    assert.equal(singleOnly.capabilities?.maxBatchSize, undefined);
  });
});

describe("strict tool array rows", () => {
  const path = "groups[].rows[].amount";
  const targetSchema = [{ path, type: "number" as const }, { path: "total", type: "number" as const }];
  const response = (indices: unknown[]) => new FakeModelRuntime([{
    provider: "fixture", model: "fixture-model", outputText: "", latencyMs: 1,
    toolCalls: [{ id: "1", name: "submit_extraction_proposals", input: {
      proposals: indices.map(pathIndices => ({ fieldPath: path, pathIndices, value: 25, excerpt: "25", confidence: null, locator: null, occurrenceHint: null })),
    } }],
    usage: { totalTokens: 7 }, stopReason: "tool_use",
  }]);

  it("keeps the field enum and carries independent positions through deduplication", async () => {
    const { extract } = await import("../src/extract.js");
    const schema = buildRelayExtractionSchema(targetSchema) as { properties: { proposals: { items: {
      anyOf: { required: string[]; properties: { fieldPath: { enum: string[] } } }[];
    } } } };
    const [indexed, scalar] = schema.properties.proposals.items.anyOf;
    assert.deepEqual(indexed.properties.fieldPath.enum, [path]);
    assert.ok(indexed.required.includes("pathIndices"));
    assert.ok(!scalar.required.includes("pathIndices"));
    const runtime = response([[0, 0], [0, 1], [1, 0]]);
    const result = await extract({ ...input, content: "25", sourceRef: "fixture", targetSchema, provider: createRelayExtractionProvider({ runtime }) });
    assert.deepEqual(result.proposals.map(p => [p.fieldPath, p.pathIndices, p.provenance.locator]),
      [[0, 0], [0, 1], [1, 0]].map(indices => [path, indices, "chars:0-2"]));
  });

  it("rejects invalid positions without silently assigning them to row zero", async () => {
    const runtime = response([[], [0], [0, 0, 1], [-1, 1], [0, 1.5], ["0", 1], [0, 2 ** 53], null]);
    const output = await createRelayExtractionProvider({ runtime }).extract({ ...input, targetSchema });
    assert.deepEqual(output.proposals, []);
    assert.equal(output.unusable, true);
    assert.equal(output.malformedToolItems?.dropped, 8);
  });
});
