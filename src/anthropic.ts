/**
 * Anthropic production adapter for Traverse's ExtractionProvider interface.
 *
 * Proposals-only compliance (docs/adr/0001-proposals-only.md §4): this adapter
 * is a PROPOSER only. Every output is an ExtractionProposal carrying provenance
 * (excerpt + locator) that flows through the caller's own review path before it
 * counts. Nothing here resolves a value.
 *
 * `provenance.locator` returned here is PROVISIONAL: `extract()`'s
 * normalization step is the sole owner of the final `locator` value — it
 * verifies `excerpt` against the prepared content and derives/overwrites
 * `locator` with the `"chars:<start>-<end>"` scheme (see src/types.ts,
 * src/extract.ts). This adapter's own synthesized `"<contentType>:field:
 * <fieldPath>"` fallback exists only so `ProviderExtractionOutput.proposals`
 * satisfies the `ExtractionProposal` shape before normalization runs.
 *
 * Subpath export: import from "@kontourai/traverse/anthropic" — this module is
 * NOT re-exported from the main index.ts, so consumers without @anthropic-ai/sdk
 * pay nothing.
 *
 * Injected client: the factory accepts an optional pre-built client so tests can
 * inject a fake without hitting the network. If none is provided, one is built
 * from opts.apiKey (falling back to process.env.ANTHROPIC_API_KEY) via a dynamic
 * import of the optional peer dep.
 *
 * Nothing is dropped or noticed silently: every malformed tool-output item this
 * adapter drops, a response truncated at `maxTokens`, and a response with no
 * tool call at all, is reported via
 * `ProviderExtractionOutput.warnings` — `extract()` merges these into
 * `ExtractionResult.warnings` alongside its own normalization notes.
 */

import type {
  ContentType,
  ExtractionProposal,
  ExtractionProvider,
  ProviderExtractionInput,
  ProviderExtractionOutput,
  TargetFieldSchema,
} from "./types.js";
import { ENUM_VALUES_UNRESTRICTED_WARNING, EXTRACTION_CONFORMANCE_CAPABILITIES } from "./provider-conformance.js";

// ---------------------------------------------------------------------------
// Minimal client interface — mirrors @anthropic-ai/sdk Message API surface.
// Traverse does not import @anthropic-ai/sdk types directly: consumers without
// the SDK installed pay nothing. Any compatible client or test double works.
// ---------------------------------------------------------------------------

export interface AnthropicToolUseBlock {
  type: "tool_use";
  id: string;
  name: string;
  input: unknown;
}

export type AnthropicContentBlock =
  | { type: "text"; text: string }
  | AnthropicToolUseBlock;

export interface AnthropicMessage {
  id: string;
  type: "message";
  role: "assistant";
  content: AnthropicContentBlock[];
  model: string;
  stop_reason: string | null;
  usage: { input_tokens: number; output_tokens: number };
}

export interface AnthropicTool {
  name: string;
  description: string;
  input_schema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface AnthropicMessageCreateParams {
  model: string;
  max_tokens: number;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  tools: AnthropicTool[];
  tool_choice: { type: "tool"; name: string };
}

/**
 * Minimal interface matching @anthropic-ai/sdk Anthropic.messages.create.
 * Accept the real SDK client or a test double.
 */
export interface AnthropicMessagesClient {
  create(params: AnthropicMessageCreateParams): Promise<AnthropicMessage>;
}

// ---------------------------------------------------------------------------
// Factory options
// ---------------------------------------------------------------------------

export interface AnthropicAdapterOptions {
  /** Injected client (real or mock). If absent, one is built from apiKey. */
  client?: AnthropicMessagesClient;
  /** API key. Falls back to ANTHROPIC_API_KEY env var. */
  apiKey?: string;
  /** Model to use. Defaults to "claude-sonnet-4-6". */
  model?: string;
  /** Max tokens for the extraction response. Defaults to 2048. */
  maxTokens?: number;
  /**
   * Base URL for Anthropic-compatible endpoints (e.g. Z.AI's Anthropic-compatible
   * API, or a proxy). Passed through as the SDK's `baseURL` constructor option
   * when set. When unset, this adapter does NOT read any env var itself — the
   * `@anthropic-ai/sdk` constructor already falls back to `ANTHROPIC_BASE_URL`
   * on its own, so that fallback is preserved without duplicating it here.
   */
  baseUrl?: string;
  /**
   * SDK-level retries for a client this adapter builds. Defaults to 0, so one
   * counted call is exactly one provider request and `maxProviderCalls`,
   * `maxTotalTokens`, and any router's receipts describe what was sent. Set it
   * to opt into the SDK's own retries (the SDK default is 2). Ignored for an
   * injected `client`, whose configuration is left untouched.
   */
  maxRetries?: number;
}

const DEFAULT_MODEL = "claude-sonnet-4-6";
const DEFAULT_MAX_TOKENS = 2048;
const TOOL_NAME = "submit_extraction_proposals";

/**
 * Resolve the `{ apiKey, baseURL?, maxRetries }` object passed to the
 * `@anthropic-ai/sdk` constructor. Pulled out as a pure, exported function so
 * the pass-through of `opts.baseUrl` -> constructor `baseURL` is unit-testable
 * without a network call or a real SDK instance (see tests/anthropic.test.ts).
 * `maxRetries` is always passed (default 0) so the SDK never retries silently.
 *
 * `baseURL` is only included in the returned object when `opts.baseUrl` is
 * set — when omitted, the SDK constructor's own `ANTHROPIC_BASE_URL` env
 * fallback applies (its default parameter triggers on an absent OR
 * `undefined` key alike), so this adapter never reads that env var itself.
 */
export function resolveSdkClientOptions(
  opts: AnthropicAdapterOptions,
): { apiKey: string; baseURL?: string; maxRetries: number } {
  const apiKey = opts.apiKey ?? process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) {
    throw new Error(
      "AnthropicExtractionProvider: no API key. Provide opts.apiKey, set ANTHROPIC_API_KEY, or inject opts.client.",
    );
  }
  const maxRetries = resolveSdkMaxRetries(opts.maxRetries, "AnthropicExtractionProvider");
  return opts.baseUrl ? { apiKey, baseURL: opts.baseUrl, maxRetries } : { apiKey, maxRetries };
}

/**
 * SDK retry count for a client an adapter builds: 0 unless the caller opts in.
 * A negative or fractional value is refused rather than rounded.
 */
export function resolveSdkMaxRetries(maxRetries: number | undefined, adapter: string): number {
  if (maxRetries === undefined) return 0;
  if (!Number.isSafeInteger(maxRetries) || maxRetries < 0) {
    throw new Error(`${adapter}: maxRetries must be a non-negative integer.`);
  }
  return maxRetries;
}

/**
 * Build or return a messages client from options.
 * Dynamic-imports @anthropic-ai/sdk only when no client is injected, keeping the
 * optional peer dep out of the eager module graph.
 */
async function resolveClient(opts: AnthropicAdapterOptions): Promise<AnthropicMessagesClient> {
  if (opts.client) return opts.client;

  // Dynamically load the SDK — only reachable when no client is injected.
  // Uses a variable module specifier so TypeScript does not try to resolve the
  // optional peer dep at compile time. At runtime the SDK must be installed.
  const sdkModule = "@anthropic-ai/sdk";
  const sdkImport = await (Function("m", "return import(m)")(sdkModule) as Promise<unknown>);
  const { default: Anthropic } = sdkImport as {
    default: new (opts: { apiKey: string; baseURL?: string; maxRetries: number }) => { messages: AnthropicMessagesClient };
  };

  const sdk = new Anthropic(resolveSdkClientOptions(opts));
  return sdk.messages;
}

// ---------------------------------------------------------------------------
// Dynamic tool schema — built from the caller's TargetFieldSchema[]
// ---------------------------------------------------------------------------

/**
 * Build the forced tool-use schema dynamically from the caller's field list.
 * Unlike a fixed tool, Traverse's field lists vary per app, so the tool's
 * description enumerates the exact target fields (with types, enum values, and
 * required flags) and demands a verbatim `excerpt` per proposal — that verbatim
 * excerpt is how provenance gets populated.
 */
export function buildExtractionTool(targetSchema: TargetFieldSchema[], strict = false): AnthropicTool {
  const fieldLines = targetSchema.map((f) => {
    const parts = [`- "${f.path}" (${f.type}`, f.required ? ", required" : "", ")"].join("");
    const enumPart = f.enumValues?.length ? ` one of: [${f.enumValues.join(", ")}].` : "";
    const descPart = f.description ? ` ${f.description}` : "";
    const inferenceTypePart =
      f.inferenceType === "explicit"
        ? f.type === "date"
          // A verbatim date and an ISO date cannot both be asked for; the
          // excerpt carries the wording, the value carries the ISO form.
          ? " Take this date directly from the source text and write it as ISO 8601 (YYYY-MM-DD) — do not otherwise alter it."
          : " Copy this value verbatim from the source text — do not paraphrase, reformat, or normalize it."
        : f.inferenceType === "inferred"
          ? " This value may be derived, normalized, or classified from the source text — it still needs a grounding excerpt, but the value itself need not match verbatim."
          : "";
    return `${parts}${enumPart}${descPart}${inferenceTypePart}`;
  });

  return {
    name: TOOL_NAME,
    description: [
      "Submit an array of extraction proposals for the requested target fields.",
      "You are PROPOSING for review — every proposal is a reviewable record, not a resolved value.",
      ...(strict && targetSchema.some(field => field.path.includes("[]"))
        ? [proposalRule(targetSchema), "Use pathIndices for array rows. Each proposal has:"]
        : [
            "For EACH field you can find in the content, return one proposal per DISTINCT value the content states for it:",
            "two different values for one field are two proposals, so a reviewer sees the conflict;",
            "the same value stated more than once is ONE proposal. Each proposal has:",
          ]),
      "  - fieldPath: the exact target field path from the list below,",
      "  - value: the extracted value in the field's JSON type (a number field is a JSON number, never a string; a date field is an ISO 8601 date such as 2026-06-09),",
      "  - confidence: optional self-reported 0.0-1.0,",
      "  - excerpt: the VERBATIM span of source text the value was drawn from (required — no excerpt, no proposal).",
      "  - occurrenceHint: optional 1-based occurrence of that exact excerpt when it repeats; omit it when uncertain.",
      "Only propose fields you can ground in a verbatim excerpt. Omit fields you cannot find.",
      "",
      "Target fields:",
      ...fieldLines,
    ].join("\n"),
    input_schema: {
      type: "object",
      properties: { proposals: { type: "array", description: DISTINCT_VALUES_RULE, items: proposalItemSchema(targetSchema, false) } },
      required: ["proposals"],
    },
  };
}

type JsonSchemaObject = Record<string, unknown>;

/**
 * Stated in the schema and the message as well as the tool description: a
 * runtime that projects the tool as a structured-output schema (a CLI runtime
 * behind Relay) never shows the model the tool description.
 */
const DISTINCT_VALUES_RULE =
  "One proposal per DISTINCT value the content states for a field: two different values for one field are two proposals, so a reviewer sees the conflict; the same value stated more than once is ONE proposal.";

function proposalRule(schema: TargetFieldSchema[]): string {
  return schema.some(field => field.path.includes("[]"))
    ? "Return one proposal per distinct field value within each array row. Preserve the same value when it belongs to different rows. Keep fields for the same row together."
    : DISTINCT_VALUES_RULE;
}

/**
 * Most distinct enum value sets given their own item variant. Each one repeats
 * the whole item schema (about 0.75 KB), so a schema with hundreds of enum
 * fields would otherwise grow past what a provider accepts. Enum fields past
 * the cap are typed as a plain string; their values stay in the tool
 * description, `evidenceMatch.schema` still checks them, and the adapter
 * warns that the schema did not restrict them.
 */
export const MAX_ENUM_VALUE_VARIANTS = 8;

/** JSON Schema for one field's `value`: the field's declared type, and its values for an enum when `restrictEnum`. */
function fieldValueSchema(field: TargetFieldSchema, restrictEnum: boolean): JsonSchemaObject {
  switch (field.type) {
    case "number": return { type: "number" };
    case "boolean": return { type: "boolean" };
    case "enum": return restrictEnum && field.enumValues?.length ? { type: "string", enum: [...new Set(field.enumValues)] } : { type: "string" };
    case "date": return { type: "string", description: "ISO 8601 date, e.g. 2026-06-09." };
    case "array": return { type: "array", items: {} };
    case "object": return { type: "object" };
    default: return { type: "string" };
  }
}

/**
 * One proposal item schema per distinct value type, each naming the field
 * paths that take it, so a proposal's `value` is constrained by its own
 * field's type rather than by the union of every field's. `strict` is the
 * structured-output dialect: every key required, optional ones nullable, no
 * additional properties.
 */
function proposalItemSchema(targetSchema: TargetFieldSchema[], strict: boolean): JsonSchemaObject {
  const groups = new Map<string, { paths: string[]; value: JsonSchemaObject }>();
  const unrestricted = new Set(enumFieldsLeftUnrestricted(targetSchema));
  for (const field of targetSchema) {
    const value = fieldValueSchema(field, !unrestricted.has(field.path));
    const key = JSON.stringify([value, strict && field.path.includes("[]")]);
    const group = groups.get(key) ?? { paths: [], value };
    groups.set(key, group);
    if (!group.paths.includes(field.path)) group.paths.push(field.path);
  }
  const indexed = (paths?: string[]) => strict && paths?.some((path) => path.includes("[]"));
  const variant = (paths: string[] | undefined, value: JsonSchemaObject): JsonSchemaObject => ({
    type: "object",
    ...(strict ? { additionalProperties: false } : {}),
    properties: {
      // Outside strict mode an indexed path ("schedules[0].startDate") is a
      // supported answer for a declared "schedules[].startDate", so a group
      // holding an array path does not pin the path to an enum.
      fieldPath: paths && (strict || !paths.some((path) => path.includes("[]")))
        ? { type: "string", enum: paths, description: "Exact target field path." }
        : { type: "string", description: "Exact target field path." },
      ...(indexed(paths) ? {
        pathIndices: {
          type: "array",
          items: { type: "integer", minimum: 0 },
          description: "One zero-based index for each [] in fieldPath, outermost first. Use the same indices for fields in the same row.",
        },
      } : {}),
      value,
      ...(strict
        ? {
          confidence: { type: ["number", "null"], description: "Optional self-reported confidence 0.0-1.0; null when not reported." },
          excerpt: { type: "string", description: "Verbatim source span the value came from." },
          locator: { type: ["string", "null"], description: "Optional source locator; null when absent." },
          occurrenceHint: { type: ["integer", "null"], minimum: 1, description: "Optional 1-based exact-excerpt occurrence; null when absent." },
        }
        : {
          confidence: { type: "number", description: "Optional self-reported confidence 0.0-1.0." },
          excerpt: { type: "string", description: "Verbatim source span the value came from." },
          locator: { type: "string", description: "Optional locator; defaults to \"field:<fieldPath>\" if omitted." },
          occurrenceHint: { type: "integer", minimum: 1, description: "Optional 1-based occurrence of the exact repeated excerpt." },
        }),
    },
    required: strict
      ? ["fieldPath", ...(indexed(paths) ? ["pathIndices"] : []), "value", "confidence", "excerpt", "locator", "occurrenceHint"]
      : ["fieldPath", "value", "excerpt"],
  });
  const variants = [...groups.values()].map((group) => variant(group.paths, group.value));
  if (variants.length === 0) return variant(undefined, { description: "The extracted value." });
  return variants.length === 1 ? variants[0] : { anyOf: variants };
}

/**
 * Paths of the enum fields whose values the tool schema does not restrict:
 * those whose value set is not among the first `MAX_ENUM_VALUE_VARIANTS`
 * distinct sets in schema order.
 */
export function enumFieldsLeftUnrestricted(targetSchema: TargetFieldSchema[]): string[] {
  const kept = new Set<string>();
  const paths: string[] = [];
  for (const field of targetSchema) {
    if (field.type !== "enum" || !field.enumValues?.length) continue;
    const key = JSON.stringify([...new Set(field.enumValues)]);
    if (kept.has(key)) continue;
    if (kept.size < MAX_ENUM_VALUE_VARIANTS) kept.add(key);
    else if (!paths.includes(field.path)) paths.push(field.path);
  }
  return paths;
}

/** The warning an adapter returns when `enumFieldsLeftUnrestricted` is not empty. */
export function enumValuesUnrestrictedWarnings(targetSchema: TargetFieldSchema[]): string[] {
  const paths = enumFieldsLeftUnrestricted(targetSchema);
  if (paths.length === 0) return [];
  return [`${ENUM_VALUES_UNRESTRICTED_WARNING} ${paths.length} field(s) (more than ${MAX_ENUM_VALUE_VARIANTS} distinct enums): ${paths.map((path) => JSON.stringify(path)).join(", ")}`];
}

/**
 * The tool input schema in the strict structured-output dialect, or
 * `undefined` when it cannot be expressed: no target field, or an
 * `array`/`object` target, whose nested shape `TargetFieldSchema` does not
 * declare.
 */
export function buildStrictExtractionSchema(targetSchema: TargetFieldSchema[]): JsonSchemaObject | undefined {
  if (targetSchema.length === 0 || targetSchema.some((field) => field.type === "array" || field.type === "object")) return undefined;
  return {
    type: "object",
    additionalProperties: false,
    properties: { proposals: { type: "array", description: proposalRule(targetSchema), items: proposalItemSchema(targetSchema, true) } },
    required: ["proposals"],
  };
}

// ---------------------------------------------------------------------------
// Strict parse-and-drop helpers (mirrors Survey's adapter discipline)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value);
}

function stringOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function finiteNumber(value: unknown): number | undefined {
  return typeof value === "number" && isFinite(value) ? value : undefined;
}

/**
 * The extraction tool call's input: `undefined` only when there is no such
 * call. A call present with no input yields `null`, so parseProposals reports
 * it as an unusable answer rather than a missing call.
 */
function extractToolUseInput(message: AnthropicMessage, toolName: string): unknown {
  for (const block of message.content) {
    if (block.type === "tool_use" && block.name === toolName) {
      return block.input ?? null;
    }
  }
  return undefined;
}

// Strict tools enumerate declared paths, so they cannot spell [0] in fieldPath.
// Reuse core normalization, including occurrence resolution and row-aware dedup.
function indexedToolPath(path: string, indices: unknown): string | undefined {
  if (indices === undefined) return path;
  const depth = path.split("[]").length - 1;
  if (!depth || /\[\d+\]/.test(path) || !Array.isArray(indices) || indices.length !== depth) return undefined;
  for (const index of indices) {
    if (!Number.isSafeInteger(index) || index < 0) return undefined;
  }
  let cursor = 0;
  return path.replace(/\[\]/g, () => `[${indices[cursor++]}]`);
}

interface RawProposalItem {
  pathIndices?: unknown;
  fieldPath?: unknown;
  value?: unknown;
  confidence?: unknown;
  excerpt?: unknown;
  locator?: unknown;
  occurrenceHint?: unknown;
}

/**
 * Parse the tool output into ExtractionProposal[]. Malformed items — missing
 * fieldPath, missing/blank excerpt (no provenance), or missing `value` — are
 * dropped, never silently accepted; each drop is reported in `warnings`.
 * Confidence is an optional self-report and never drops an item: missing or
 * `null` is omitted silently, a non-numeric value is omitted with a warning,
 * and a finite out-of-range value is passed through unchanged for `extract()`
 * to clamp into `0..1` with a warning. A missing locator is
 * synthesized deterministically as "<contentType>:field:<fieldPath>" — a
 * provisional value only; `extract()`'s normalization overwrites it once the
 * excerpt is verified against the prepared content (see src/extract.ts).
 */
export function parseProposals(
  rawToolInput: unknown,
  extractorName: string,
  contentType: ContentType,
): { proposals: ExtractionProposal[]; warnings: string[]; unusable: boolean; malformedItems: number; totalItems: number } {
  const warnings: string[] = [];

  // A missing tool call (undefined) is the caller's missingToolCall signal;
  // a tool call whose input holds no proposals array is an unusable answer.
  if (rawToolInput === undefined) return { proposals: [], warnings, unusable: false, malformedItems: 0, totalItems: 0 };
  const rawProposals = isRecord(rawToolInput) ? rawToolInput["proposals"] : undefined;
  if (!isArray(rawProposals)) {
    warnings.push("provider tool call had no usable proposals array");
    return { proposals: [], warnings, unusable: true, malformedItems: 0, totalItems: 0 };
  }

  const results: ExtractionProposal[] = [];
  rawProposals.forEach((item, index) => {
    if (!isRecord(item)) {
      warnings.push(`dropped malformed tool item at index ${index}: not an object`);
      return;
    }
    const raw = item as RawProposalItem;

    const declared = stringOrUndefined(raw.fieldPath);
    const fieldPath = declared && indexedToolPath(declared, raw.pathIndices);
    const excerpt = stringOrUndefined(raw.excerpt);
    const confidence = finiteNumber(raw.confidence);
    const hasValue = "value" in raw;

    if (!fieldPath || !excerpt || !hasValue) {
      const reasons: string[] = [];
      if (!fieldPath) reasons.push(declared ? "invalid pathIndices" : "missing fieldPath");
      if (!excerpt) reasons.push("missing/blank excerpt");
      if (!hasValue) reasons.push("missing value");
      warnings.push(
        `dropped malformed tool item at index ${index}${fieldPath ? ` (fieldPath "${fieldPath}")` : ""}: ${reasons.join(", ")}`,
      );
      return;
    }

    if (confidence === undefined && raw.confidence !== undefined && raw.confidence !== null) {
      warnings.push(`omitted non-numeric confidence on tool item at index ${index} (fieldPath "${fieldPath}")`);
    }

    const locator = stringOrUndefined(raw.locator) ?? `${contentType}:field:${fieldPath}`;
    const occurrenceHint = typeof raw.occurrenceHint === "number" && Number.isInteger(raw.occurrenceHint)
      ? raw.occurrenceHint
      : undefined;

    results.push({
      fieldPath,
      candidateValue: raw.value,
      ...(confidence === undefined ? {} : { confidence }),
      provenance: { excerpt, locator },
      extractor: extractorName,
      ...(occurrenceHint === undefined ? {} : { occurrenceHint }),
    });
  });
  // Every item malformed leaves nothing answered; some malformed is a
  // per-proposal drop, reported like any other normalization drop.
  return {
    proposals: results, warnings,
    unusable: rawProposals.length > 0 && results.length === 0,
    malformedItems: rawProposals.length - results.length,
    totalItems: rawProposals.length,
  };
}

/** Build the domain-owned prompt shared by direct-SDK and Relay adapters. */
export function buildExtractionMessages(input: ProviderExtractionInput): { systemPrompt: string; userMessage: string } {
  const hintLines = input.fieldHints
    ? Object.entries(input.fieldHints).map(([field, hint]) => `  - ${field}: ${hint}`)
    : [];
  const taskLines = input.taskSpec
    ? [
        input.taskSpec.guidance ? `\nTask guidance:\n${input.taskSpec.guidance}` : "",
        ...(input.taskSpec.examples ?? []).map((example, index) =>
          `\nValidated example ${index + 1}:\nContent:\n${example.content}\nExpected proposals:\n${JSON.stringify(example.proposals)}`
        ),
      ]
    : [];
  const systemPrompt = [
    "You are a schema-directed content extractor.",
    "Extract the requested target fields from the provided content.",
    "You are PROPOSING for review — never invent values, and only propose a field",
    "when you can ground it in a verbatim excerpt from the content.",
    "Omit fields you cannot find.",
    proposalRule(input.targetSchema),
    hintLines.length ? "\nPer-field hints:" : "",
    ...hintLines,
    ...taskLines,
  ].filter(Boolean).join("\n");
  return { systemPrompt, userMessage: `Content (${input.contentType}):\n\n${input.content}` };
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

/**
 * Derive a `"@<host>"` suffix for `provider.name` when a custom `baseUrl` is
 * set, so parity reports show which backend (e.g. `api.z.ai` vs Anthropic's
 * default) produced a given set of proposals. Returns "" for the default
 * (unset) case — `provider.name` is unchanged from before this option existed.
 * An unparseable `baseUrl` falls back to the raw string rather than throwing,
 * since a malformed value should still surface in the name, not blow up
 * provider construction.
 */
function hostSuffix(baseUrl: string | undefined): string {
  if (!baseUrl) return "";
  try {
    return `@${new URL(baseUrl).host}`;
  } catch {
    return `@${baseUrl}`;
  }
}

/**
 * Create an ExtractionProvider backed by Anthropic's API using forced tool-use.
 *
 * Proposals-only (ADR 0001 §4): returns PROPOSALS only — each carries provenance
 * and flows through the caller's review path before counting. Tool output is
 * validated strictly; malformed items are dropped (with a warning — see
 * `parseProposals`), and a `stop_reason === "max_tokens"` response is flagged
 * with a warning so a truncated proposal set is never silently mistaken for a
 * complete one.
 */
export function createAnthropicExtractionProvider(
  opts: AnthropicAdapterOptions = {},
): ExtractionProvider {
  const model = opts.model ?? DEFAULT_MODEL;
  const maxTokens = opts.maxTokens ?? DEFAULT_MAX_TOKENS;
  const name = `anthropic-extraction-provider:${model}${hostSuffix(opts.baseUrl)}`;

  return {
    name,
    capabilities: EXTRACTION_CONFORMANCE_CAPABILITIES,

    async extract(input): Promise<ProviderExtractionOutput> {
      const client = await resolveClient(opts);
      const tool = buildExtractionTool(input.targetSchema);

      const { systemPrompt, userMessage } = buildExtractionMessages(input);

      const message = await client.create({
        model,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: `${systemPrompt}\n\n${userMessage}` }],
        tools: [tool],
        tool_choice: { type: "tool", name: TOOL_NAME },
      });

      const toolInput = extractToolUseInput(message, TOOL_NAME);
      const { proposals, warnings, unusable, malformedItems, totalItems } = parseProposals(toolInput, name, input.contentType);
      if (toolInput === undefined) warnings.push("provider returned no extraction tool call");
      warnings.push(...enumValuesUnrestrictedWarnings(input.targetSchema));

      if (message.stop_reason === "max_tokens") {
        warnings.push("response truncated at maxTokens; proposals may be incomplete");
      }

      return {
        proposals,
        raw: {
          response: toolInput === undefined ? "" : JSON.stringify(toolInput),
          model: message.model || model,
          modelSource: message.model ? "provider-reported" : "configured",
          tokensUsed: message.usage.input_tokens + message.usage.output_tokens,
        },
        ...(warnings.length > 0 ? { warnings } : {}),
        truncated: message.stop_reason === "max_tokens",
        missingToolCall: toolInput === undefined,
        unusable,
        ...(malformedItems > 0 ? { malformedToolItems: { dropped: malformedItems, total: totalItems } } : {}),
      };
    },
  };
}
