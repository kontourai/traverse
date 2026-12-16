/**
 * `fetchSource` — configurable, polite, replay-capturable single-page fetch.
 *
 * NEVER THROWS for an operational outcome: timeouts, retry exhaustion,
 * robots denial, HTTP errors, redirect loops and bad config all surface as a
 * typed `FetchError` on the returned `FetchResult` (mirroring `extract()`'s
 * discipline — see docs/adr/0001 §4, docs/adr/0002). Only a programmer error
 * outside the fetch contract could throw, and even that is caught and mapped to
 * a `network` error rather than propagated.
 *
 * All I/O and time seams are injectable (see `FetchSourceOptions`) so the whole
 * module is exercised in tests with no network and no real timers.
 */

import { createHash } from "node:crypto";
import type {
  FetchError,
  FetchLike,
  FetchLikeResponse,
  FetchResult,
  RenderPolicy,
  RenderResult,
  RobotsRules,
  Snapshot,
  SourceConfig,
  FetchSourceOptions,
} from "./types.js";
import {
  DEFAULT_MIN_DELAY_MS,
  DEFAULT_RETRIES,
  DEFAULT_TIMEOUT_MS,
  DEFAULT_USER_AGENT,
  MAX_REDIRECTS,
  MAX_RETRIES,
} from "./types.js";
import { isPathAllowed, parseRobots } from "./robots.js";
import type { ContentType } from "../types.js";
import { prepareContent } from "../content-prep.js";
import { isPureJsShellWarning } from "../embedded.js";
import { createGuardedFetch } from "@kontourai/forage/egress";
import { decodeTextBody, parseDeclaredCharset } from "@kontourai/forage/fetch";
import { describeThrown } from "./describe-thrown.js";

/**
 * The default egress transport: forage's SSRF-pinned guarded fetch. It resolves
 * DNS, denies private / link-local / loopback / cloud-metadata targets, and pins
 * the vetted IP through connect — so extracting from an untrusted URL cannot be
 * redirected at the network layer to an internal service. Callers that need a
 * different transport (tests, a browser-pinned crawler) still inject `opts.fetch`,
 * which bypasses this default entirely. Created lazily and cached so we don't
 * re-instantiate the guard per fetch.
 */
let cachedGuardedFetch: FetchLike | undefined;
function defaultGuardedFetch(): FetchLike {
  cachedGuardedFetch ??= createGuardedFetch() as unknown as FetchLike;
  return cachedGuardedFetch;
}

/** Process-wide politeness ledger (per host), used when none is injected. */
const GLOBAL_POLITENESS = new Map<string, number>();
/** Process-wide robots cache (per origin), used when none is injected. */
const GLOBAL_ROBOTS = new Map<string, RobotsRules>();

/**
 * sha256 hex of the UTF-8 encoding of a string body. The `bodyHash` of a text
 * snapshot that carries no raw bytes (see `snapshotHashBasis`).
 */
export function sha256Hex(body: string): string {
  return createHash("sha256").update(body, "utf8").digest("hex");
}

/** sha256 hex of RAW bytes — the `bodyHash` of every snapshot whose response bytes were read. */
export function sha256Bytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Which input a snapshot's `bodyHash` is taken over, read from which fields
 * the snapshot carries.
 *
 * - `"bytes"`: the snapshot carries response bytes (`bodyBytes` for binary,
 *   `bytes` for text) and its hash is meant to cover them.
 * - `"decoded-utf8"`: it carries neither, and its hash is meant to cover the
 *   UTF-8 encoding of `body`. Text captures stored before text was hashed by
 *   its bytes, rendered pages, transcripts, and a `fetchImpl` that has no
 *   `arrayBuffer()`.
 *
 * This is a label, not a check: it looks at field presence and does not hash
 * anything, so it does not show that `bodyHash` matches the bytes or the body.
 * The bundled stores do check every record's content against `bodyHash` when
 * they read it; a snapshot from anywhere else is as trustworthy as its source.
 *
 * Two digests on different bases are not comparable: a difference between them
 * does not show that the page changed.
 */
export function snapshotHashBasis(snapshot: Pick<Snapshot, "bodyBytes" | "bytes">): "bytes" | "decoded-utf8" {
  return snapshot.bodyBytes !== undefined || snapshot.bytes !== undefined ? "bytes" : "decoded-utf8";
}

/**
 * Resolve the Traverse `ContentType` for content-prep from an optional caller
 * hint and the response `Content-Type` header. The hint always wins; otherwise
 * `html`/`pdf`/PNG/JPEG are detected from the header and everything else is `text`.
 */
export function resolveContentType(
  hint: ContentType | undefined,
  header: string | null,
): ContentType {
  if (hint) return hint;
  const h = (header ?? "").toLowerCase();
  if (h.includes("html")) return "html";
  if (h.includes("pdf")) return "pdf";
  if (h.includes("image/png")) return "png";
  if (h.includes("image/jpeg") || h.includes("image/jpg")) return "jpeg";
  return "text";
}

/**
 * Resolved `ContentType`s Traverse captures as RAW BYTES on
 * `Snapshot.bodyBytes` rather than decoded text.
 * Add a new resolved type here (only) when a future binary format needs
 * bytes-safe capture; every call site keys off this one function. See
 * traverse#23.
 */
function isBinaryContentType(contentType: ContentType): boolean {
  return contentType === "pdf" || contentType === "png" || contentType === "jpeg";
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function defaultSchedule(ms: number, cb: () => void): () => void {
  const t = setTimeout(cb, ms);
  return () => clearTimeout(t);
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

/** Exponential backoff (ms) with full jitter: random in [0, base * 2^attempt]. */
function backoffMs(attempt: number, random: () => number): number {
  const base = 250;
  const ceil = base * 2 ** attempt;
  return Math.floor(random() * ceil);
}

/** Serialized HTTP request identity: exact URL, including query, excluding fragment. */
function requestUrlIdentity(value: string): string | undefined {
  try {
    const url = new URL(value);
    url.hash = "";
    return url.href;
  } catch {
    return undefined;
  }
}

function isSameRequestResource(left: string, right: string): boolean {
  const leftIdentity = requestUrlIdentity(left);
  const rightIdentity = requestUrlIdentity(right);
  return leftIdentity !== undefined && rightIdentity !== undefined && leftIdentity === rightIdentity;
}

function withoutConditionalHeaders(base: Record<string, string>): Record<string, string> {
  const headers = { ...base };
  for (const name of Object.keys(headers)) {
    const lowerName = name.toLowerCase();
    if (lowerName === "if-none-match" || lowerName === "if-modified-since") {
      delete headers[name];
    }
  }
  return headers;
}

interface Resolved {
  fetchImpl: FetchLike;
  now: () => number;
  clock: () => string;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  schedule: (ms: number, cb: () => void) => () => void;
  politeness: Map<string, number>;
  robotsCache: Map<string, RobotsRules>;
}

function resolveOptions(opts: FetchSourceOptions): Resolved {
  const fetchImpl = opts.fetch ?? defaultGuardedFetch();
  return {
    fetchImpl,
    now: opts.now ?? Date.now,
    clock: opts.clock ?? (() => new Date().toISOString()),
    sleep: opts.sleep ?? defaultSleep,
    random: opts.random ?? Math.random,
    schedule: opts.schedule ?? defaultSchedule,
    politeness: opts.politenessState ?? GLOBAL_POLITENESS,
    robotsCache: opts.robotsCache ?? GLOBAL_ROBOTS,
  };
}

/** One HTTP GET with a timeout, mapped to a `FetchLikeResponse` or a typed error. */
async function timedGet(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
  r: Resolved,
): Promise<{ response?: FetchLikeResponse; error?: FetchError }> {
  const controller = new AbortController();
  let timedOut = false;
  const cancel = r.schedule(timeoutMs, () => {
    timedOut = true;
    controller.abort();
  });
  try {
    const response = await r.fetchImpl(url, {
      method: "GET",
      headers,
      redirect: "manual",
      signal: controller.signal,
    });
    // A custom transport that follows redirects silently skips per-hop policy
    // and would bind the body (even a 304) to the wrong resource.
    if (response.redirected || (response.url && !isSameRequestResource(response.url, url))) {
      controller.abort();
      return { error: { kind: "invalid-config", message: "The fetch transport must return each redirect for manual handling" } };
    }
    return { response };
  } catch (err) {
    if (timedOut || isAbortError(err)) {
      return { error: { kind: "timeout", message: `request to ${url} timed out after ${timeoutMs}ms` } };
    }
    return { error: { kind: "network", message: describeThrown(err) } };
  } finally {
    cancel();
  }
}

/**
 * True for an abort rejection. Guarded because `instanceof` and the `name`
 * read can themselves throw (a revoked Proxy, a throwing getter), and this
 * runs inside a catch that must not throw.
 */
function isAbortError(err: unknown): boolean {
  try {
    return err instanceof Error && err.name === "AbortError";
  } catch {
    return false;
  }
}

/** Fetch+parse robots.txt for `origin`, cached. Returns rules, or a fail-open note. */
async function loadRobots(
  origin: string,
  userAgent: string,
  timeoutMs: number,
  r: Resolved,
): Promise<{ rules: RobotsRules; warning?: string }> {
  const cached = r.robotsCache.get(origin);
  if (cached) return { rules: cached };

  const robotsUrl = `${origin}/robots.txt`;
  const { response, error } = await timedGet(
    robotsUrl,
    { "User-Agent": userAgent, Accept: "text/plain,*/*" },
    timeoutMs,
    r,
  );

  // Fail-OPEN on any robots retrieval problem (network/timeout/5xx) or a
  // not-found — a single-page fetcher should not hard-fail on robots infra
  // issues. This is a deliberate, documented choice (docs/adr/0002); a strict
  // fail-closed mode is a slice-3 candidate.
  // A failed lookup can be specific to this request's transport or
  // redirect policy. Never cache its temporary allow-all fallback.
  if (error || !response) {
    const rules: RobotsRules = { rules: [] };
    return { rules, warning: `robots.txt for ${origin} unreachable (${error?.kind ?? "no response"}); proceeding (fail-open)` };
  }
  if (response.status >= 500 || response.status === 429) {
    const rules: RobotsRules = { rules: [] };
    return { rules, warning: `robots.txt for ${origin} returned ${response.status}; proceeding (fail-open)` };
  }
  if (response.status >= 400) {
    // 4xx (typically 404) => no restrictions.
    const rules: RobotsRules = { rules: [] };
    if (response.status === 404 || response.status === 410) r.robotsCache.set(origin, rules);
    return { rules };
  }
  const body = await response.text();
  const rules = parseRobots(body, userAgent);
  if (response.status === 200) r.robotsCache.set(origin, rules);
  return { rules };
}

// Accepted, no content, reset content and partial content cannot establish
// a complete source document, even when the response contains plausible HTML.
function canSupplyDocument(status: number): boolean {
  return Number.isInteger(status) && status >= 200 && status < 300 &&
    status !== 202 && status !== 204 && status !== 205 && status !== 206;
}

/**
 * Fetch a single source, honoring config (politeness, timeout, retries, robots,
 * redirects) and returning a `FetchResult`. Never throws.
 */
export async function fetchSource(
  config: SourceConfig,
  opts: FetchSourceOptions = {},
): Promise<FetchResult> {
  const policy = resolveRenderPolicy(config);
  if (typeof policy !== "string") return { error: policy };

  if (policy === "never") {
    const result = await fetchSourceAttempt({ ...config, renderPolicy: undefined, render: false }, opts);
    return withEscalation(result, {
      policy,
      shellWarningDetected: false,
      renderAttempted: false,
      outcome: "not-needed",
    });
  }

  if (policy === "always") {
    let result = await fetchSourceAttempt(
      { ...config, renderPolicy: undefined, render: true, revalidate: false },
      opts,
    );
    if (config.revalidate ?? false) {
      result = appendWarning(
        result,
        "revalidation has no effect for a rendered fetch (SourceConfig.render is true); no conditional GET is sent and no HTTP validators are captured",
      );
    }
    if (!result.snapshot) return result;
    return withEscalation(result, {
      policy,
      shellWarningDetected: false,
      renderAttempted: true,
      outcome: "rendered",
    });
  }

  const first = await fetchSourceAttempt(
    { ...config, renderPolicy: undefined, render: false },
    opts,
  );
  const snapshot = first.snapshot;
  if (
    !snapshot ||
    snapshot.contentType !== "html" ||
    snapshot.rendered === true ||
    snapshot.notModified === true
  ) {
    return withEscalation(first, {
      policy,
      shellWarningDetected: false,
      renderAttempted: false,
      outcome: "not-needed",
    });
  }

  const prep = prepareContent(snapshot.body, "html");
  const shellWarningDetected = (prep.warnings ?? []).some(isPureJsShellWarning);
  if (!shellWarningDetected) {
    return withEscalation(first, {
      policy,
      shellWarningDetected: false,
      renderAttempted: false,
      outcome: "not-needed",
    });
  }

  const firstSnapshotRef = buildSnapshotRef(snapshot);
  if (!opts.renderImpl) {
    return withEscalation(first, {
      policy,
      shellWarningDetected: true,
      renderAttempted: false,
      outcome: "renderer-unavailable-fallback",
      firstSnapshotRef,
    });
  }

  // A rendered retry is an entirely validator-free acquisition. In
  // particular, it cannot read the store, inherit conditional headers, return
  // a 304, or capture validators.
  const rendered = await fetchSourceAttempt(
    {
      ...config,
      renderPolicy: undefined,
      render: true,
      revalidate: false,
      headers: withoutConditionalHeaders(config.headers ?? {}),
    },
    { ...opts, store: undefined },
  );
  if (rendered.snapshot) {
    return withEscalation(rendered, {
      policy,
      shellWarningDetected: true,
      renderAttempted: true,
      outcome: "rendered",
      firstSnapshotRef,
    });
  }
  return withEscalation(first, {
    policy,
    shellWarningDetected: true,
    renderAttempted: true,
    outcome: "render-failed-fallback",
    firstSnapshotRef,
    ...(rendered.error ? { renderError: rendered.error } : {}),
  });
}

function resolveRenderPolicy(config: SourceConfig): RenderPolicy | FetchError {
  const requested = config?.renderPolicy;
  if (
    requested !== undefined &&
    requested !== "never" &&
    requested !== "always" &&
    requested !== "on-shell-warning"
  ) {
    return { kind: "invalid-config", message: `unsupported SourceConfig.renderPolicy: ${String(requested)}` };
  }
  if (requested !== undefined && config.render !== undefined) {
    const legacyPolicy: RenderPolicy = config.render ? "always" : "never";
    if (requested !== legacyPolicy) {
      return {
        kind: "invalid-config",
        message: `SourceConfig.render (${String(config.render)}) conflicts with renderPolicy (${requested})`,
      };
    }
  }
  return requested ?? (config?.render === true ? "always" : "never");
}

function buildSnapshotRef(snapshot: Snapshot): string {
  const params = new URLSearchParams({
    url: snapshot.url,
    sha256: snapshot.bodyHash,
    fetchedAt: snapshot.fetchedAt,
  });
  return `traverse-snapshot:${encodeURIComponent(snapshot.sourceId)}?${params.toString()}`;
}

function withEscalation(result: FetchResult, renderEscalation: NonNullable<FetchResult["renderEscalation"]>): FetchResult {
  return { ...result, renderEscalation };
}

function appendWarning(result: FetchResult, warning: string): FetchResult {
  return { ...result, warnings: [...(result.warnings ?? []), warning] };
}

async function fetchSourceAttempt(
  config: SourceConfig,
  opts: FetchSourceOptions = {},
): Promise<FetchResult> {
  const warnings: string[] = [];
  const r = resolveOptions(opts);

  // --- validate config ---
  if (!config || typeof config.id !== "string" || config.id.trim() === "") {
    return { error: { kind: "invalid-config", message: "SourceConfig.id is required" } };
  }
  let startUrl: URL;
  try {
    startUrl = new URL(config.url);
  } catch {
    return { error: { kind: "invalid-url", message: `SourceConfig.url is not a valid URL: ${String(config.url)}` } };
  }
  if (startUrl.protocol !== "http:" && startUrl.protocol !== "https:") {
    return { error: { kind: "invalid-url", message: `unsupported URL protocol: ${startUrl.protocol}` } };
  }

  const userAgent = config.userAgent ?? DEFAULT_USER_AGENT;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const minDelayMs = config.minDelayMs ?? DEFAULT_MIN_DELAY_MS;
  const retries = Math.max(0, Math.min(config.retries ?? DEFAULT_RETRIES, MAX_RETRIES));
  const respectRobots = config.respectRobots ?? true;

  // Build headers from caller extras first, then force our honest identity so a
  // caller-supplied `User-Agent` can never override the bot identity/contact.
  const baseHeaders: Record<string, string> = {
    Accept: "text/html,application/xhtml+xml,text/plain,*/*",
    ...(config.headers ?? {}),
  };
  baseHeaders["User-Agent"] = userAgent;

  // --- rendered fetch (opt-in seam, traverse#41) ---
  // A source opts in with `SourceConfig.render: true`; the caller must ALSO
  // configure `FetchSourceOptions.renderImpl` — the two-key gate mirrors
  // `revalidate` + `store` exactly, so `render: true` alone is a typed
  // `invalid-config` error, never a silent fall-through to a normal fetch.
  // See docs/decisions/rendered-fetch.md.
  if (config.render) {
    if (!opts.renderImpl) {
      return {
        error: {
          kind: "invalid-config",
          message: "SourceConfig.render is true but no FetchSourceOptions.renderImpl is configured",
        },
      };
    }
    const origin = startUrl.origin;

    // robots: checked ONCE against the requested URL, BEFORE renderImpl is
    // ever invoked. Narrower than the wire-fetch loop's per-hop check: a
    // rendered fetch has no manual redirect loop for traverse to hook
    // per-hop checks into — renderImpl owns all navigation internally, and
    // robots is NOT re-checked against any client-side redirect it follows
    // (accepted, documented scope limit).
    if (respectRobots) {
      const { rules, warning } = await loadRobots(origin, userAgent, timeoutMs, r);
      if (warning) warnings.push(warning);
      const pathForRobots = startUrl.pathname + startUrl.search;
      if (!isPathAllowed(rules, pathForRobots)) {
        return withWarnings(
          {
            error: {
              kind: "robots-denied",
              message: `robots.txt disallows ${userAgentToken(userAgent)} from ${startUrl.href}`,
            },
          },
          warnings,
        );
      }
    }

    // politeness: same per-host wait/stamp discipline as the wire-fetch loop.
    if (minDelayMs > 0) {
      const last = r.politeness.get(origin);
      if (last !== undefined) {
        const wait = minDelayMs - (r.now() - last);
        if (wait > 0) await r.sleep(wait);
      }
    }

    // HTTP validators are SKIPPED entirely for a rendered fetch — a renderer
    // has no real response headers to report, so `etag`/`lastModified` stay
    // unset and no conditional GET is ever sent. Surface the config mistake
    // explicitly rather than silently no-op'ing it.
    if (config.revalidate ?? false) {
      warnings.push(
        "revalidation has no effect for a rendered fetch (SourceConfig.render is true); no conditional GET is sent and no HTTP validators are captured",
      );
    }

    // Same discipline for headers/retries: `renderImpl` receives only
    // `{ userAgent, timeoutMs }` (see the `RenderImpl` signature), so a
    // caller-supplied `SourceConfig.headers` is never forwarded to it (the
    // renderer owns its own request headers/auth) and `SourceConfig.retries`
    // never wraps this call (a `renderImpl` failure is not retried). Warn
    // ONLY when the caller actually set something — never on the plain
    // `headers`/`retries` defaults this function itself would otherwise use,
    // so a render with neither configured gets no such warning.
    if (config.headers && Object.keys(config.headers).length > 0) {
      warnings.push(
        "headers are not forwarded to renderImpl for a rendered fetch (SourceConfig.render is true); the renderer implementation owns request headers/auth",
      );
    }
    if (config.retries !== undefined) {
      warnings.push(
        "retries do not apply to a rendered fetch (SourceConfig.render is true); renderImpl failures are not retried",
      );
    }

    let renderResult: RenderResult;
    try {
      renderResult = await opts.renderImpl(startUrl.href, { userAgent, timeoutMs });
    } catch (err) {
      if (minDelayMs > 0) r.politeness.set(origin, r.now());
      return withWarnings(
        {
          error: {
            kind: "adapter-error",
            message: `renderImpl failed for ${startUrl.href}: ${describeThrown(err)}`,
          },
        },
        warnings,
      );
    }
    if (minDelayMs > 0) r.politeness.set(origin, r.now());

    if (renderResult.warnings) {
      for (const w of renderResult.warnings) warnings.push(w);
    }

    const status = renderResult.status ?? 200;
    if (!canSupplyDocument(status)) {
      return withWarnings(
        {
          error: {
            kind: "http-error",
            status,
            message: `render of ${startUrl.href} reported HTTP ${status}`,
          },
        },
        warnings,
      );
    }

    const body = renderResult.html;
    const snapshot: Snapshot = {
      sourceId: config.id,
      url: renderResult.finalUrl ?? startUrl.href,
      fetchedAt: r.clock(),
      status,
      contentType: "html",
      body,
      bodyHash: sha256Hex(body),
      rendered: true,
    };
    return withWarnings({ snapshot }, warnings);
  }

  // Conditional GET (opt-in). Capture the latest prior for this source id here;
  // its validators are attached below only when a request hop exactly matches
  // the resource URL that produced them.
  let prior: Snapshot | undefined;
  if ((config.revalidate ?? false) && opts.store) {
    // A custom store could reject; never-throws means we degrade to an
    // unconditional fetch (with a warning) rather than propagate.
    try {
      prior = await opts.store.latest(config.id);
      // Older stores may contain incomplete responses with valid validators.
      if (prior && !canSupplyDocument(prior.status)) prior = undefined;
    } catch (err) {
      warnings.push(`revalidate: prior-snapshot lookup failed (${describeThrown(err)}); fetching unconditionally`);
      prior = undefined;
    }
  }

  // --- redirect loop (manual, bounded, robots-checked per hop) ---
  const redirects: string[] = [];
  let currentUrl = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const origin = currentUrl.origin;

    // robots: check the URL we are ABOUT to fetch, for our UA.
    if (respectRobots) {
      const { rules, warning } = await loadRobots(origin, userAgent, timeoutMs, r);
      if (warning) warnings.push(warning);
      const pathForRobots = currentUrl.pathname + currentUrl.search;
      if (!isPathAllowed(rules, pathForRobots)) {
        return withWarnings(
          { error: { kind: "robots-denied", message: `robots.txt disallows ${userAgentToken(userAgent)} from ${currentUrl.href}` } },
          warnings,
        );
      }
    }

    // politeness: wait out the per-host min-delay before starting this request.
    if (minDelayMs > 0) {
      const last = r.politeness.get(origin);
      if (last !== undefined) {
        const wait = minDelayMs - (r.now() - last);
        if (wait > 0) await r.sleep(wait);
      }
    }

    // Derive one fresh headers object per resource hop, then reuse that exact
    // object only for retries of this URL. Caller conditional headers are valid
    // for the initial request only unless exact-prior validators replace them;
    // no spelling/casing variant crosses a redirect boundary. Stored validators
    // are scoped to their exact resource.
    let requestHeaders = hop === 0 ? { ...baseHeaders } : withoutConditionalHeaders(baseHeaders);
    const matchesPriorResource = prior !== undefined && isSameRequestResource(currentUrl.href, prior.url);
    let sentPriorValidator = false;
    if (prior && matchesPriorResource) {
      requestHeaders = withoutConditionalHeaders(requestHeaders);
      if (prior.etag) {
        requestHeaders["If-None-Match"] = prior.etag;
        sentPriorValidator = true;
      }
      if (prior.lastModified) {
        requestHeaders["If-Modified-Since"] = prior.lastModified;
        sentPriorValidator = true;
      }
    }

    // request with bounded, jittered retries.
    const attempt = await requestWithRetries(currentUrl.href, requestHeaders, timeoutMs, retries, r, warnings);
    // stamp the host's "finished at" for politeness regardless of outcome.
    if (minDelayMs > 0) r.politeness.set(origin, r.now());

    if (attempt.error) return withWarnings({ error: attempt.error }, warnings);
    const response = attempt.response!;

    // 304 Not Modified: a conditional GET (If-None-Match / If-Modified-Since)
    // confirmed the resource is unchanged, so there is no body to read — re-serve
    // the byte-identical prior snapshot, flagged `notModified` (and `fromCache`).
    // Checked BEFORE the 3xx redirect branch below, since 304 falls in that
    // range but is emphatically not a redirect. A prior snapshot authorizes this
    // cache return only when at least one of its validators was attached to this
    // exact resource request; any other 304 is a typed server-side surprise.
    if (response.status === 304) {
      if (!prior || !matchesPriorResource || !sentPriorValidator) {
        return withWarnings(
          {
            error: {
              kind: "http-error",
              status: 304,
              message: `unexpected 304 Not Modified from ${currentUrl.href} without validators from a matching prior snapshot`,
            },
          },
          warnings,
        );
      }
      return withWarnings({ snapshot: { ...prior, fromCache: true, notModified: true } }, warnings);
    }

    // redirects (3xx with a Location).
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return withWarnings(
          { error: { kind: "http-error", status: response.status, message: `redirect ${response.status} with no Location header from ${currentUrl.href}` } },
          warnings,
        );
      }
      if (hop === MAX_REDIRECTS) {
        return withWarnings(
          { error: { kind: "too-many-redirects", message: `exceeded ${MAX_REDIRECTS} redirects starting at ${startUrl.href}` } },
          warnings,
        );
      }
      let next: URL;
      try {
        next = new URL(location, currentUrl);
      } catch {
        return withWarnings(
          { error: { kind: "invalid-url", message: `redirect to invalid URL "${location}" from ${currentUrl.href}` } },
          warnings,
        );
      }
      if (next.protocol !== "https:" && (currentUrl.protocol === "https:" || next.protocol !== "http:") ||
          next.username || next.password) {
        return withWarnings({ error: { kind: "invalid-url", message: "Unsafe redirect destination" } }, warnings);
      }
      // Do not restore custom headers on a later hop back to the original
      // origin. Validators are separately scoped to the exact prior URL.
      if (currentUrl.origin !== next.origin) {
        for (const name of Object.keys(baseHeaders)) {
          if (!["accept", "accept-language", "user-agent"].includes(name.toLowerCase())) delete baseHeaders[name];
        }
      }
      redirects.push(currentUrl.href);
      currentUrl = next;
      continue;
    }

    if (!canSupplyDocument(response.status)) {
      return withWarnings(
        { error: { kind: "http-error", status: response.status, message: `HTTP ${response.status} from ${currentUrl.href}` } },
        warnings,
      );
    }

    // success: build the snapshot. The body is read as RAW BYTES whenever the
    // response supports `arrayBuffer()` — the real global `fetch` Response
    // always does — and `bodyHash` is the SHA-256 of exactly those bytes, for
    // text and binary alike. That is the basis forage hashes on, so the two
    // fetchers agree on the digest of one response.
    //
    // A binary content-type (PDF and image formats, via isBinaryContentType)
    // keeps the bytes on `bodyBytes` (traverse#23). A text content-type decodes
    // them with the charset `Content-Type` declares, through forage's own
    // decoder, and keeps the bytes and the declared charset on the snapshot so
    // the digest stays checkable against what is stored.
    //
    // A custom `fetchImpl` without `arrayBuffer()` cannot report its bytes. It
    // keeps the `text()` capture, hashed over the UTF-8 of that text, and a
    // binary content-type read that way is flagged lossy with a warning.
    const contentTypeHeader = response.headers.get("content-type");
    const resolvedContentType = resolveContentType(config.contentType, contentTypeHeader);
    const binary = isBinaryContentType(resolvedContentType);
    let body = "";
    let bodyBytes: Uint8Array | undefined;
    let textBytes: Uint8Array | undefined;
    let declaredCharset: string | null = null;
    let bodyHash: string;
    if (typeof response.arrayBuffer === "function") {
      let raw: Uint8Array;
      try {
        raw = new Uint8Array(await response.arrayBuffer());
      } catch (err) {
        return withWarnings(
          { error: { kind: "network", message: `failed to read body from ${currentUrl.href}: ${describeThrown(err)}` } },
          warnings,
        );
      }
      bodyHash = sha256Bytes(raw);
      if (binary) {
        bodyBytes = raw;
      } else {
        const declared = parseDeclaredCharset(contentTypeHeader);
        const decoded = decodeTextBody(raw, declared.charset);
        for (const warning of [...declared.warnings, ...decoded.warnings]) {
          warnings.push(`${currentUrl.href}: ${warning}`);
        }
        body = decoded.text;
        textBytes = raw;
        declaredCharset = declared.charset;
      }
    } else {
      if (binary) {
        warnings.push(
          `fetchImpl has no arrayBuffer(); binary content-type "${resolvedContentType}" from ${currentUrl.href} captured as lossy text — pass a fetchImpl with arrayBuffer for binary sources`,
        );
      }
      try {
        body = await response.text();
      } catch (err) {
        return withWarnings(
          { error: { kind: "network", message: `failed to read body from ${currentUrl.href}: ${describeThrown(err)}` } },
          warnings,
        );
      }
      bodyHash = sha256Hex(body);
    }
    const snapshot: Snapshot = {
      sourceId: config.id,
      url: currentUrl.href,
      fetchedAt: r.clock(),
      status: response.status,
      contentType: resolvedContentType,
      body,
      bodyHash,
    };
    if (bodyBytes) snapshot.bodyBytes = bodyBytes;
    if (textBytes) {
      snapshot.bytes = textBytes;
      snapshot.declaredCharset = declaredCharset;
    }
    if (redirects.length > 0) snapshot.redirects = redirects;
    // Capture HTTP validators (verbatim) so a later `revalidate` fetch can turn
    // an unchanged re-fetch into a cheap 304. Absent headers leave the fields
    // unset — the sha256 body-hash compare remains the drift signal in that case.
    const etag = response.headers.get("etag");
    if (etag) snapshot.etag = etag;
    const lastModified = response.headers.get("last-modified");
    if (lastModified) snapshot.lastModified = lastModified;
    return withWarnings({ snapshot }, warnings);
  }

  // Unreachable in practice (loop returns), but typed-safe:
  return withWarnings(
    { error: { kind: "too-many-redirects", message: `exceeded ${MAX_REDIRECTS} redirects starting at ${startUrl.href}` } },
    warnings,
  );
}

function userAgentToken(ua: string): string {
  return ua.split(/[\s/]+/)[0] ?? ua;
}

async function requestWithRetries(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
  retries: number,
  r: Resolved,
  warnings: string[],
): Promise<{ response?: FetchLikeResponse; error?: FetchError }> {
  let last: { response?: FetchLikeResponse; error?: FetchError } = {};
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      await r.sleep(backoffMs(attempt, r.random));
    }
    last = await timedGet(url, headers, timeoutMs, r);

    const retryable =
      (last.error && (last.error.kind === "timeout" || last.error.kind === "network")) ||
      (last.response !== undefined && isRetryableStatus(last.response.status));

    if (!retryable) return last;
    if (attempt < retries) {
      const reason = last.error ? last.error.kind : `HTTP ${last.response!.status}`;
      warnings.push(`retry ${attempt + 1}/${retries} for ${url} after ${reason}`);
    }
  }
  return last;
}

function withWarnings(result: FetchResult, warnings: string[]): FetchResult {
  if (warnings.length > 0) return { ...result, warnings };
  return result;
}
