# Reference

The public surface of `@kontourai/traverse`: its package entry points, the
`extract()` options and result, the provider contract, the bundled adapters,
and the fetch subpath. Traverse is a library; it ships no CLI. For behavior in
depth, follow the links into the [README](../README.md) and the
[decision records](decisions/index.md).

## Package entry points

Each subpath is a separate import. The package root never re-exports an
adapter or the fetch surface, so you pay only for what you import.

| Import | Contents | Extra install |
| --- | --- | --- |
| `@kontourai/traverse` | `extract()`, content preparation, chunking, prepared artifacts, the portable envelope, task specs, and all core types | none |
| `@kontourai/traverse/anthropic` | `createAnthropicExtractionProvider()` | `@anthropic-ai/sdk` |
| `@kontourai/traverse/openai` | `createOpenAIExtractionProvider()` | `openai` |
| `@kontourai/traverse/gemini` | `createGeminiExtractionProvider()` | `@google/genai` |
| `@kontourai/traverse/relay` | `createRelayExtractionProvider()` | `@kontourai/relay` |
| `@kontourai/traverse/fetch` | `fetchSource()`, snapshot stores, `replaySource()`, `fetchAndExtract()`, `crawlSource()`, `crawlAndExtract()`, `fetchYouTube()`, robots helpers | none (`yt-dlp` on `PATH` for `fetchYouTube()`) |

The package needs Node.js 22 or newer.

## extract()

```ts
extract(input: ExtractInput): Promise<ExtractionResult>
```

`extract()` prepares the content, chunks it, calls the provider for each chunk,
and normalizes the proposals. It does not throw for provider, parse, or
content-preparation failures; it sets `result.error` instead.

Required input:

| Field | Type | Meaning |
| --- | --- | --- |
| `content` | `string \| Uint8Array` | The source. Bytes are required for `pdf`, `png`, and `jpeg`. |
| `contentType` | `"html" \| "text" \| "transcript" \| "pdf" \| "png" \| "jpeg"` | How to prepare `content`. `transcript` is WebVTT. |
| `sourceRef` | `string` | Your stable identifier for the source, carried onto the result. |
| `targetSchema` | `TargetFieldSchema[]` | The fields to propose. See [below](#targetfieldschema). |
| `provider` | `ExtractionProvider` | The backend that proposes values. |

Optional input:

| Field | Default | Meaning |
| --- | --- | --- |
| `prep` | `"markdown"` for HTML | `"text"` selects the legacy flat-text strip. |
| `chunkSize` | `12_000` | Target maximum characters per chunk. An HTML page whose prepared text fits is sent as one chunk. |
| `chunkOverlap` | `200` | Overlap between character-window chunks. |
| `maxChunks` | `40` | Chunks beyond this are dropped with a warning. |
| `maxContentChars` | `32_000` | Per-chunk content budget; each chunk is cut to it. |
| `concurrency` | `1` | Provider calls in flight, capped by the provider's declared limit. |
| `batchSize` | `1` | Chunks per `extractBatch()` call, when the provider has one. |
| `signal` | none | An `AbortSignal` that stops new waves from dispatching. |
| `maxProviderCalls` | unbounded | Stop issuing provider calls after this many. |
| `maxTotalTokens` | unbounded | Stop issuing provider calls once reported tokens reach this. |
| `fieldHints` | none | Per-field hint strings passed to the provider. |
| `taskSpec` | none | A validated `ExtractionTaskSpec` from `createExtractionTaskSpec()`. |
| `preparedArtifact` | none | `{ store?, sourceSnapshotRef?, preparationVersion? }` to retain and identify the prepared text. |
| `pdfTextExtractor` | none | Your PDF parser, required for `contentType: "pdf"`. |
| `imageTextExtractor` | none | Your OCR, required for `png` and `jpeg`. |

## TargetFieldSchema

| Field | Meaning |
| --- | --- |
| `path` | Dot and bracket path such as `pricing[].amount`. Its meaning is yours. |
| `type` | `"string" \| "number" \| "boolean" \| "date" \| "enum" \| "array" \| "object"` |
| `enumValues` | Allowed values for an `enum` field. |
| `description` | Field guidance for the provider prompt. |
| `required` | Marks a field the source is expected to contain. |
| `inferenceType` | `"explicit"` when the value should appear verbatim, `"inferred"` when it is derived. |

## ExtractionResult

| Field | Meaning |
| --- | --- |
| `proposals` | Normalized `ExtractionProposal[]`. |
| `provider`, `runId`, `sourceRef` | Provider identity, an opaque per-run id, and your source id. |
| `raw` | The provider's raw response, for audit. In a multi-chunk run, the last successful chunk's. |
| `extractedAt` | Timestamp of the run. |
| `error` | Set when a stage failed. |
| `warnings` | Normalization notes plus provider warnings. |
| `providerCalls`, `totalTokensUsed` | Spend for this run. Always present. |
| `partial`, `coverage` | Present when some prepared text was not read or not fully answered. |
| `providerFailures` | Normalized failures with `kind`, `retryable`, and the native error. |
| `taskDigest`, `exampleDigests` | Present when a `taskSpec` was used. |
| `preparedArtifact` | Identity of the prepared text behind every locator. |
| `embedded` | JSON-LD, `__NEXT_DATA__`, and hydration state harvested from HTML. |
| `pdfPageOffsets`, `pdfLayout` | PDF sidecars from your extractor. |
| `ocrDerived` | `true` when the prepared text came from OCR. |

## ExtractionProposal

| Field | Meaning |
| --- | --- |
| `fieldPath` | A path declared in `targetSchema`. |
| `candidateValue` | The proposed value. |
| `provenance.excerpt` | Verbatim quote from the prepared text. |
| `provenance.locator` | `chars:<start>-<end>`, 0-based UTF-16 offsets into the prepared text, derived by `extract()`. |
| `provenance.occurrence` | How the excerpt's exact occurrence was chosen, and whether it was ambiguous. A quote that differs from the page only in Markdown syntax, escapes or spacing is replaced by the page's exact text. When copies differ only in what surrounds them, such as a heading and an image description, the excerpt is just their shared words. |
| `extractor` | The provider identity, for example `anthropic-extraction-provider:claude-sonnet-4-6`. |
| `confidence` | Optional provider self-report, clamped to `0..1`. Not calibrated. |
| `pathIndices` | Zero-based array positions, outermost first. Strict tools and custom providers can use the declared path and send one non-negative safe integer per `[]` in a separate array. For example, `items[].rows[].title` with `[2, 0]` identifies the same row as `items[2].rows[0].title`. Invalid or conflicting positions drop the proposal with a warning before citation allocation. Inline paths can leave trailing levels unnumbered, as in `items[2].rows[].title`. An inline index after an unnumbered level is ambiguous and gets dropped. Older answers without positions still read as unindexed. |
| `inferenceType`, `valueType`, `enumValues` | Copied from the matching schema field. |
| `evidenceMatch` | Deterministic `schema`, `valueInExcerpt`, and `tokenBoundary` checks. |
| `producedBy` | The model that served this proposal's own provider call. |
| `valueNormalization` | `{ kind, from }`, present only when `extract()` rewrote the provider's value losslessly: `string-to-number` (`"2.1"` to `2.1`) or `date-to-iso` (`"21 March 2013"` to `"2013-03-21"`). `from` is the original string. The portable envelope does not carry it. |
| `occurrenceHint` | Input only. A provider may return a 1-based hint for which exact match its excerpt means. It is used only when it is an integer within the matches in the provider's chunk, and `extract()` never copies it to its output; read `provenance.occurrence` for the selection made. |

The rules that decide which proposals survive are in
[Normalization semantics](../README.md#normalization-semantics).

## Embedded images in HTML

Markdown preparation keeps the alternate text of an `<img>` with a `data:` source
and omits the embedded bytes before measuring chunks. A missing or empty label
leaves a space between neighboring words. Ordinary image URLs and enclosing links
survive. The original snapshot is unchanged. Preparation version 4 records this
change so consumers can distinguish older citation offsets.

## HTML body modules

Starting with preparation version 5, the Markdown paths in `prepareContent`
and `prepareAndChunk` recover body text from empty `vue-website-component-*`
mounts marked `data-component-type="content_module"` and `data-column-id="body"`.
They parse the `data-options` attribute as JSON and read its `content` HTML
string once before pruning and chunking. Existing markup takes precedence.
They skip mounts inside `template`, `noscript`, `[hidden]` or `[aria-hidden="true"]`,
other columns, invalid JSON and nested payloads. The text path is unchanged.
Citations point to the resulting Markdown. The source snapshot retains
the original attributes.

## Web Forms pages

Preparation version 6 recovers the main content of a page wrapped in an
ASP.NET Web Forms postback. Markdown preparation looks for a POST form
directly under `body` with a hidden `__VIEWSTATE` input and exactly one
`main` or `role="main"` descendant. It moves that landmark outside the form
before normal pruning. A landmark inside hidden or navigation markup, or
one containing form controls or editable content, stays inside the discarded
form. Both whole-page and structural preparation use the recovered content.
The source snapshot and the plain text path are unchanged.

From version 7, an OpenCities feedback panel can share the main landmark
with a public article. Before checking for controls, Markdown preparation
removes each `div.se-form-container > div.sc-feedback-form` containing a
control and substitutes a generic omission notice in the discarded form.
Feedback answers stay out of the prepared text and the pruning warning.
A control elsewhere in the landmark still prevents recovery.

Version 8 also recognizes a single DNN content pane when the Web Forms
wrapper has no main landmark. The pane must be directly inside a logged-out
skin under the form and contain a DNN module. Hidden or editable markup
and form fields prevent recovery. A non-submitting collapse button can
supply a heading when its target and ARIA controls both identify the
following panel. Preparation reads the existing markup without activating
controls or fetching additional content.

## Page title block

From preparation version 9, Markdown preparation keeps a `header` inside
`main` or `role="main"` that contains an `h1`. That block is the page's own
title, and sites often place the summary, dates or price beside the heading.
A `header` in `main` without an `h1` and every `header` outside `main` are
still removed and quoted in the `markdown prep pruned …` warning. A `nav`
inside the kept block is still removed. `footer`, `aside` and the plain text
path are unchanged. Prepared text changes for a page with such a block, so a
cache keyed on `preparationVersionFor("markdown")` re-reads it.

## Core helpers

All from `@kontourai/traverse`:

| Function | Purpose |
| --- | --- |
| `prepareContent(content, contentType, maxChars?, prep?)` | Prepare content the way `extract()` does. Returns `{ text?, error?, embedded?, warnings? }`. |
| `htmlToMarkdown()`, `htmlToText()`, `vttToText()` | The individual preparation steps. |
| `preparePdfText()`, `prepareImageText()` | Run a PDF or OCR extractor standalone. |
| `prepareAndChunk()` | Prepare and split content into chunks. |
| `DEFAULT_CHUNK_SIZE`, `DEFAULT_CHUNK_OVERLAP`, `DEFAULT_MAX_CHUNKS` | The chunking defaults: `12_000`, `200`, and `40`. |
| `resolvePdfPage(pdfPageOffsets, offset)` | Map a locator offset to a 1-based PDF page. |
| `resolvePdfLayoutSpan(pdfLayout, locator)` | Find the PDF layout elements and table cells a locator overlaps. |
| `harvestEmbeddedState()`, `detectJsShell()`, `inspectHtml()` | Embedded-state harvest and shell detection. |
| `createInMemoryPreparedArtifactStore()` | An in-memory `PreparedArtifactStore` to pass as `preparedArtifact.store`. |
| `resolvePreparedArtifact(artifact, store)` | Validate an artifact and fetch its text. Returns a typed status: `available`, `unavailable`, `storage-error`, `invalid-artifact`, `identity-mismatch`, or `digest-mismatch`. |
| `createPreparedArtifact(text, options)` | Build an artifact identity for prepared text. Throws on ill-formed Unicode or an invalid preparation mode. |
| `validatePreparedArtifact(input)`, `parsePreparedArtifactRef(ref)` | Check an artifact's fields, and parse a `traverse-prepared-artifact:v1:sha256:<hex>` reference. |
| `preparationVersionFor(mode)` | The preparation version `extract()` would record for a mode, for keying a cache. |
| `isWellFormedUnicode(text)` | The Unicode check artifacts apply. |
| `serializePortableExtractionResult()`, `deserializePortableExtractionResult()`, `validatePortableExtractionResultEnvelope()` | The versioned JSON envelope for moving a result between processes. |
| `createExtractionTaskSpec()`, `validateExtractionTaskSpec()` | Versioned guidance and few-shot examples. |
| `enumerateExactOccurrences()`, `sameResolvedOccurrence()` | Exact-occurrence lookup and comparison. |
| `normalizeProviderFailure(provider, error)` | Classify a thrown provider error into an `ExtractionProviderFailure` (`kind`, `retryable`, optional `code`) and keep the native error. |
| `unsupportedProviderCapability(input)` | The first required capability the input's provider does not declare, or `undefined`. A provider without a `capabilities` declaration is not checked. |
| `EXTRACTION_CONFORMANCE_CAPABILITIES` | The capability declaration the bundled adapters use. |

For pages with very little prepared text relative to the HTML, `detectJsShell()`
also checks for a single `<app-root>` with an external script. An empty mount
or one containing only empty loader elements can trigger a render warning,
even when hidden error text appears elsewhere. Text or media inside that
mount rules out this signal. Usable embedded state still produces the separate
embedded-state warning, which skips the automatic browser retry.

## Provider contract

A provider is any object with this shape:

```ts
interface ExtractionProvider {
  name: string;
  capabilities?: ExtractionProviderCapabilities;
  extract(input: ProviderExtractionInput): Promise<ProviderExtractionOutput>;
  extractBatch?(inputs: ProviderExtractionInput[]): Promise<ProviderExtractionBatchOutcome[]>;
}
```

`extract()` hands each call one chunk of prepared text, the target schema, and
any field hints or task spec. The provider returns `{ proposals, raw }` and may
add `warnings`. It can flag lost output with `truncated`, `missingToolCall`, or
`unusable`. A `locator` the provider sets is provisional; `extract()` replaces
it.

`capabilities.supported` lists any of `structured-output`, `exact-excerpts`,
`task-specifications`, `usage`, and `warnings`. `maxConcurrency` and
`maxBatchSize` cap `concurrency` and `batchSize`. An unsupported capability
that the run needs fails before any provider call: `structured-output` and `exact-excerpts` always, and `task-specifications` when a `taskSpec` is given. See the
[provider conformance decision](decisions/provider-conformance.md).

### Reading by rules

`createRulesProvider({ name, rows })` returns a provider for pages that need no model, such as a table with known columns
or event data in the page. You supply records in page order, each a list of `{ fieldPath, value, quote }`. The provider
finds the page's own text for each quote and the right copy of a repeated one, and `extract()` then checks it as usual.
A quote that is not on the page drops that fact with a warning.

```ts
const provider = createRulesProvider({
  name: "venue-calendar",
  rows: shows.map((s) => [
    { fieldPath: "events[].title", value: s.title, quote: s.title },
    { fieldPath: "events[].date", value: s.isoDate, quote: s.dateAsShown },
  ]),
});
```

For forms with printed row numbers, use `readLineFields(content, fieldPath, pattern)` on prepared text that preserves line breaks.
Include the label and row marker in the match, and put only the proposed text in the named group `value`.

```ts
const seats = /Seats available[. ]+12b\s+(?<value>\d+)$/i;
const rows = readLineFields(content, "shows[].seats", seats).map(field => [field]);
```

Each result is a `RuleFact` with the full match as its quote. `quoteStart`, `valueStart` and exclusive `valueEnd`
are UTF-16 offsets into the original string. The reader scans each line independently, including across form feeds,
ignores sticky mode and the caller's cursor, and retains every nonblank capture in order. Matches without a named
group or with a capture outside the quote throw. Use trusted patterns. The caller decides how to interpret duplicates,
conflicts and units. A blank row followed by another row's number yields no candidate.

Browser clients can import `readCsvRecords` and the `CsvRecord` type directly
from `@kontourai/traverse/csv`. This entry point has no dependencies and
does not load the Node.js extraction pipeline.

For comma-separated text, `readCsvRecords(content, maxRecords = 10000, maxColumns = 128)`
returns ordered `{ start, end, values }` records. Use `content.slice(start, end)` as the verbatim
quote for a rule. Half-open UTF-16 offsets exclude the initial BOM and record separators.
Quoted commas, doubled quotes and embedded line breaks are decoded in the string values.
Blank physical lines are skipped. Quoted empty fields and trailing columns are preserved.
Malformed quoting or exceeded bounds throw before any results are returned. Limit bytes before
decoding and check headers and row widths against your schema before mapping values.

For interactive forms, import `locatePdfWidget` and `readPdfField` from
`@kontourai/traverse/pdf-fields` in a browser without loading the extraction pipeline.
Pass annotations from **one page** to `locatePdfWidget(widgets, { name: "seats[0]", x: 30, y: 20, tolerance: 1 })`.
Exactly one field name must equal the terminal name or end in a dot followed by that name.
Its rectangle must be finite with positive area, and the lower corner must be within the
inclusive tolerance on each axis (default zero). Ambiguous, absent and misplaced fields
return `undefined`. The original annotation retains its value and provenance. An invalid
target throws. Check page identity, orientation, labels, field types and values separately.

For fixed-layout PDFs, `readPdfField(points, region)` can check printed labels before collecting nearby text
and form widgets. Supply one point per text or widget origin, with `pageNumber`, `x`, `y` and `text`.
Use one coordinate system for origins and regions. The reader does no rotation or unit conversion.

```ts
const field = readPdfField(points, {
  pageNumber: 1,
  anchors: [
    { text: "7", bounds: { x: 10, y: 40, width: 10, height: 5 } },
    { text: "Seats", bounds: { x: 30, y: 40, width: 45, height: 5 } },
  ],
  values: { x: 30, y: 20, width: 50, height: 12 },
});
```

Each anchor needs a distinct, unique match after trimming surrounding whitespace. Missing or ambiguous anchors
return `undefined`. A matched blank field returns an empty `values` array. Rectangles include the lower x and y
bounds and exclude the upper bounds. Pages start at one. Empty anchor specifications and invalid regions throw
`RangeError`. Matched `anchors` retain specification order. Nonblank `values` retain input order, including
duplicates and conflicting readings. Both arrays reference the original objects so the caller can inspect source
ranges and widget IDs, apply its own interpretation and preserve evidence for review.

The first fact of a record is its anchor. The others are looked for between it and the next record's anchor, then between
the previous one and it, then closest to it. `rows` can also be a function of the prepared text.

No tokens are used. `producedBy.model` is `rules:` and the name, and `isReadByRules(proposal)` tells such a value from a
model's, so a product never has to call rule-read data "AI".

## Provider adapters

| Factory | Default model | Key fallback | Options |
| --- | --- | --- | --- |
| `createAnthropicExtractionProvider()` | `claude-sonnet-4-6` | `ANTHROPIC_API_KEY` | `client`, `apiKey`, `model`, `maxTokens` (2048), `baseUrl`, `maxRetries` (0) |
| `createOpenAIExtractionProvider()` | `gpt-4.1-mini` | `OPENAI_API_KEY` | `client`, `apiKey`, `model`, `maxTokens` (2048), `baseUrl`, `maxRetries` (0) |
| `createGeminiExtractionProvider()` | `gemini-2.5-flash` | `GEMINI_API_KEY` | `client`, `apiKey`, `model`, `maxTokens` (2048) |
| `createRelayExtractionProvider()` | from the runtime | none | `runtime` (required), `maxTokens` (2048), `name` |

Every bundled adapter builds the extraction tool from your `targetSchema`, asks
for a verbatim excerpt per field, and passes the shared conformance suite.
`maxRetries` defaults to 0 so one counted call is one request. Details:
[Anthropic adapter](../README.md#anthropic-adapter) and
[additional adapters](../README.md#provider-conformance-and-additional-adapters).

## Fetch subpath

All from `@kontourai/traverse/fetch`. None of these throws for an operational
failure; errors come back as a typed `FetchError` with a `kind`.

| Function | Purpose |
| --- | --- |
| `fetchSource(config, opts?)` | Fetch one URL with robots, politeness, timeout, and retries. Robots rules come from forage: `*` and `$` are supported, and rules are cached per origin and product token for 24 hours. By default a failed refresh uses earlier rules. Set `opts.deferOnRobotsFailure` to require a resolved check before each plain hop or initial browser navigation. Returns a `Snapshot` or an error. |
| `createFilesystemSnapshotStore({ root })`, `createInMemorySnapshotStore()` | Snapshot stores. |
| `replaySource(store, sourceId)` | Return the latest stored snapshot in the same shape as a live fetch. |
| `fetchAndExtract(config, opts)` | Fetch (`live`, `replay`, or `live-with-capture`) and extract, with a snapshot-anchored `sourceRef`. |
| `buildSnapshotSourceRef(snapshot)` | Build the `traverse-snapshot:<id>?url=…&sha256=…&fetchedAt=…` reference that `fetchAndExtract()` uses. |
| `parseSnapshotSourceRef(ref)` | Parse a `traverse-snapshot:` reference back into `{ sourceId, url, bodyHash, fetchedAt }`. |
| `isSameSnapshotRef(a, b)`, `parseAnySnapshotSourceRef(ref)` | Compare or parse references in either the `traverse-snapshot:` or Forage scheme. Use `isSameSnapshotRef` instead of `===`, because the same capture can be named in both schemes. It still returns false when the two digests were taken on different hash bases (raw bytes versus decoded text) and the body is not BOM-free valid UTF-8. A reference does not record its basis; `snapshotHashBasis` reads it from the stored snapshot. |
| `resolveContentType(hint, header)` | The `ContentType` for a response. The hint wins; otherwise HTML, PDF, PNG, and JPEG are detected from the `Content-Type` header, and anything else is `text`. |
| `snapshotHashBasis(snapshot)` | Whether a snapshot's `bodyHash` covers raw `bytes` or `decoded-utf8` text. |
| `toForageSourceConfig(config, policy)`, `toForageFetchOptions(options)` | Translate a Traverse source config and fetch options into Forage's shapes. |
| `crawlSource(seed, opts?)` | Bounded same-host breadth-first crawl. `maxPages` defaults to 20 (at most 500); `maxDepth` to 2 (at most 10). |
| `crawlAndExtract(seed, opts)` | Crawl with Forage and extract every page. |
| `fetchYouTube(config, opts?)` | Captions and metadata through `yt-dlp`, as a `transcript` snapshot. |
| `parseYouTubeUrl(input)` | Parse a YouTube URL into `{ videoId, canonicalUrl }` and an optional `timestampSeconds`, or `undefined`. Tracking parameters are dropped. |
| `parseRobots(text, userAgent)`, `isPathAllowed(rules, target)` | The robots.txt matcher `fetchSource()` uses, re-exported from forage. |

For plain HTTP fetches, a custom transport must return each redirect to
`fetchSource()` for policy checks. A reported automatic redirect or different
response URL yields `invalid-config`. Transports without response metadata
must enforce manual redirects themselves. The snapshot records the final URL
and the preceding URLs in order. Redirects cannot downgrade HTTPS, introduce
credentials or leave HTTP(S). After an origin change only `Accept`,
`Accept-Language` and the bot identity carry over. Stored validators remain
specific to the exact resource.

For both direct and rendered fetches, `fetchSource()` treats HTTP 202, 204,
205 and 206 as incomplete documents. It returns an `http-error` with the
original status and saves no snapshot from that response, even if the body
looks like a complete HTML page. If automatic rendering fails, the successful
direct response is still available unless the caller requires confirmed
rules and the new check defers or disallows the read. During revalidation, `fetchSource()`
ignores validators from older snapshots with these statuses so a 304 cannot
reuse an incomplete document.

With `deferOnRobotsFailure: true`, a timestamped cache entry less than 24 hours
old, a readable HTTP 200 or an explicit HTTP 404/410 resolves the lookup.
Undated and future-dated entries trigger a refresh. Other outcomes return a
`network` error with `robotsUnavailable: true` before requesting the page.
A blocked path still returns `robots-denied`. Combining deferral with
`respectRobots: false` is invalid. Pass this option in `fetchOptions` for
`crawlSource` and `fetchAndExtract`. Replay uses only stored observations.

`fetchSource()` defaults: 1,000 ms minimum delay per host, 15,000 ms timeout,
2 retries (at most 5), at most 5 redirects, and robots.txt respected. Error
kinds are `timeout`, `network`, `http-error`, `robots-denied`,
`too-many-redirects`, `invalid-url`, `invalid-config`, `no-snapshot`,
`dependency-missing`, and `adapter-error`. See
[Fetching & snapshots](../README.md#fetching--snapshots-kontouraitraversefetch).

## Integration with other Kontour products

- **Survey.** Traverse's proposals map onto Survey's `Extraction` and
  `RawSource` shapes; `sourceRef` maps to `RawSource.sourceRef` and the excerpt
  to `Extraction.excerpt`. Traverse has no runtime dependency on Survey. A
  compile-time fixture, `tests/type-fixtures/survey-shape-compat.ts`, checks
  the mapping.
- **Forage.** The fetch subpath sends its requests through Forage's
  SSRF-guarded egress by default, and `crawlAndExtract()` uses Forage's crawl
  frontier. Only `crawlAndExtract()` produces Forage snapshot references
  (`forage-snapshot:`); `fetchAndExtract()` produces `traverse-snapshot:`
  references. `isSameSnapshotRef()` compares the two.
- **Relay.** `@kontourai/traverse/relay` accepts any Relay `ModelRuntime`.
  Routing, budgets, fallbacks, and receipts belong to the runtime; Traverse
  keeps the prompt, tool schema, parsing, and provenance rules.

## Isolating sections and sizing responses

Call `uniqueSection(fullText, title)` on prepared text to locate a single ATX
heading. It matches the full title ignoring case and whitespace. A repeated
label, including a plain line with the same text, makes the result undefined.
The returned text starts at the heading and stops before the next heading of
any depth. The half-open offsets index the original JavaScript string. Check
the contents and the source identity separately before extracting fields.

`recommendResponseLimit(limits, history)` returns a suggestion in an ascending
list of allowed output token ceilings. Supply newest-first observations for
one source, model and schema. A provider cutoff suggests the next step. Three
complete readings with peaks at most 40% of the same ceiling suggest one step
down. Mark overrides with `manual` to resume from a successful measured peak.
An empty history starts at the lowest limit. Calling this function never
changes runtime settings, repeats a request or alters extraction results.

## Resume a fixed capture

Use `createExtractionSession({ content, contentType, sourceRef, targetSchema, provider, ...options })` for one HTML, text or transcript capture. Call `await session.run({ maxProviderCalls: 2, maxTotalTokens, signal })` each time an operator or scheduler authorizes another bounded attempt. Wait for the first run to finish. A session rejects overlapping runs and requires a positive integer call limit. There is no timer. Respect rate limits and classify failures before resuming.

Each attempt returns the whole result in original chunk order with fresh run metadata. Complete answers are retained in process and normalized again against their original offsets. Failed, missing and truncated answers remain eligible. Calls and tokens count only new work in that attempt. Sum them across attempts. Keep the capture time separate from the latest attempt time. A cap on input characters or chunk count requires a new session with revised limits.

Keep provider settings stable and discard the session when the source, policy, provider or schema changes. It holds text and raw responses in memory. Never share a session across principals. Nothing is persisted by the session itself.
