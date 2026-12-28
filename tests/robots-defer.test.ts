import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { crawlSource, fetchSource } from "../src/fetch/index.js";

const config = { id: "example", url: "https://example.test/events", minDelayMs: 0 };
for (const status of [206, 302, 403, 429, 503, 0]) {
  it("defers before plain and rendered reads for unresolved robots status " + status, async () => {
    let pages = 0, renders = 0;
    const robotsCache = new Map();
    const options = {
      robotsCache, deferOnRobotsFailure: true,
      fetch: async (url: string) => {
        if (!url.endsWith("/robots.txt")) pages++;
        if (!status) throw new Error("offline");
        return new Response("", { status });
      },
      renderImpl: async () => { renders++; return { html: "example" }; },
    };
    for (const render of [false, true]) {
      const result = await fetchSource({ ...config, render }, options);
      assert.equal(result.error?.kind, "network");
      assert.equal(result.error?.robotsUnavailable, true);
      assert.equal(result.snapshot, undefined);
      assert.equal(result.warnings?.some(w => w.includes("proceeding")), undefined);
    }
    assert.deepEqual([pages, renders, robotsCache.size], [0, 0, 0]);
  });
}
it("checks again after an expired allow and a temporary outage", async () => {
  let time = 0, pages = 0, reads = 0;
  const options = {
    robotsCache: new Map(), now: () => time, deferOnRobotsFailure: true,
    fetch: async (url: string) => {
      if (url.endsWith("/robots.txt")) {
        reads++;
        if (reads === 2) return new Response("", { status: 503 });
        return new Response("User-agent: *\nDisallow: " + (reads > 2 ? "/" : ""));
      }
      pages++;
      return new Response("example");
    },
  };
  assert.ok((await fetchSource(config, options)).snapshot);
  time += 24 * 3_600_000;
  assert.equal((await fetchSource(config, options)).error?.robotsUnavailable, true);
  assert.equal((await fetchSource(config, options)).error?.kind, "robots-denied");
  assert.deepEqual([reads, pages], [3, 1]);
});
for (const status of [404, 410]) {
  it("accepts a confirmed absence at " + status, async () => {
    const result = await fetchSource(config, { deferOnRobotsFailure: true, robotsCache: new Map(),
      fetch: async url => url.endsWith("/robots.txt") ? new Response("", { status }) : new Response("example") });
    assert.ok(result.snapshot);
  });
}
it("rejects contradictory settings before making a request", async () => {
  let calls = 0;
  const result = await fetchSource({ ...config, respectRobots: false }, { deferOnRobotsFailure: true,
    fetch: async () => { calls++; return new Response(""); } });
  assert.equal(result.error?.kind, "invalid-config");
  assert.equal(calls, 0);
});
it("leaves the page untouched on a rules body read error, then recovers", async () => {
  let calls = 0;
  const options = {
    robotsCache: new Map(), deferOnRobotsFailure: true,
    fetch: async (url: string) => {
      calls++;
      if (calls === 1) return new Response(new ReadableStream({ start(c) { c.error(new Error("read failed")); } }));
      if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /");
      return new Response("example");
    },
  };
  assert.equal((await fetchSource(config, options)).error?.robotsUnavailable, true);
  assert.equal(calls, 1);
  assert.ok((await fetchSource(config, options)).snapshot);
  assert.equal(calls, 3);
});

it("checks undated cache entries before reading a crawl seed", async () => {
  const requests: string[] = [];
  const result = await crawlSource({ ...config, userAgent: "Fixture/1" }, {
    fetchOptions: {
      deferOnRobotsFailure: true,
      robotsCache: new Map([["https://example.test fixture", { rules: [], sitemaps: [] }]]),
      fetch: async url => {
        requests.push(url);
        return new Response("", { status: 503 });
      },
    },
  });
  assert.equal(result.pages.length, 1);
  assert.equal(result.pages[0]?.fetch.error?.robotsUnavailable, true);
  assert.equal(result.pages[0]?.sourceRef, undefined);
  assert.deepEqual(requests, ["https://example.test/robots.txt"]);
});

for (const denied of [false, true]) {
  it("does not fall back to a shell when refreshed rules " + (denied ? "deny" : "defer") + " rendering", async () => {
    const shell = readFileSync(new URL("../../tests/fixtures/spa-shell-empty.html", import.meta.url), "utf8");
    let time = 0, reads = 0, renders = 0;
    const result = await fetchSource({ ...config, renderPolicy: "on-shell-warning" }, {
      robotsCache: new Map(), now: () => time, deferOnRobotsFailure: true,
      fetch: async url => {
        if (url.endsWith("/robots.txt")) {
          if (++reads === 1) return new Response("", { status: 404 });
          return denied ? new Response("User-agent: *\nDisallow: /") : new Response("", { status: 503 });
        }
        time += 24 * 3_600_000;
        return new Response(shell, { headers: { "Content-Type": "text/html" } });
      },
      renderImpl: async () => { renders++; return { html: "example" }; },
    });
    assert.equal(result.error?.kind, denied ? "robots-denied" : "network");
    assert.equal(result.snapshot, undefined);
    assert.deepEqual([reads, renders], [2, 0]);
  });
}
