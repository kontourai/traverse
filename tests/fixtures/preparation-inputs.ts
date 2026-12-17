import { readFileSync } from "node:fs";
import type { ContentType, PrepMode } from "../../src/index.js";

// Fixed inputs whose prepared-text digests are pinned in
// preparation-goldens.json (see tests/preparation-version.test.ts).

const fixture = (name: string) => readFileSync(new URL(`../../../tests/fixtures/${name}`, import.meta.url), "utf8");

// Text Turndown escapes (emphasis, list and heading markers, brackets) and
// elements whose Markdown depends on its options (`emDelimiter`,
// `bulletListMarker`, `headingStyle`), so a change to any of them moves the
// HTML digests.
export const detailHtml = `<!DOCTYPE html><html><body><h1>Riverside Clinic</h1><main>
<section><p>Annual enrollment fee: $4,250 per participant.</p>
<p>1. Bring *two* forms_of ID [original] # not a heading</p>
<p>Arrive <em>early</em> and <strong>bring water</strong>.</p></section>
<section><ul><li>Parking available</li><li>Wheelchair accessible</li><li>Open weekends</li></ul></section>
</main></body></html>`;

// Page chrome inside and outside an article: the article's own header,
// footer and aside are kept; a form (even in the article), a header and aside
// inside main but outside the article, a noscript, and the page nav/footer
// are removed.
export const chromeHtml = `<!DOCTYPE html><html><body><nav><a href="/">Home</a></nav><main>
<header><p>Breadcrumbs: Home / Roles</p></header>
<form><p>Accept cookies</p><button>OK</button></form>
<article><header><h1>Field Technician</h1><p>Pay: $31 per hour</p></header>
<p>Full-time role at the north depot.</p><aside><p>Shift: nights</p></aside>
<form><p>Apply now</p></form><footer><p>Posted 2026-09-01</p></footer></article>
<aside><p>Related roles: $28 per hour</p></aside><noscript>Enable scripts</noscript>
</main><footer>Site footer</footer></body></html>`;

// The page's title block: a header inside main that holds the h1 is kept,
// with the dates beside the heading. Its breadcrumb nav and the site banner
// (a header outside main, with its own h1) are removed.
export const titleHeaderHtml = `<!DOCTYPE html><html><body><header><h1>Riverside Farm</h1><p>Open daily</p></header><main>
<header><nav><a href="/">Home</a> / <a href="/programs">Programs</a></nav><h1>Harvest Week</h1>
<p>June 14-18, 2027 Ages 5-8</p><p>June 21-25, 2027 Ages 9-12</p></header>
<p>Bring a hat and a water bottle.</p>
</main></body></html>`;

export const preparationInputs: Record<string, { content: string; contentType: ContentType; prep?: PrepMode }> = {
  "html-listing": { content: fixture("repeated-cards-page.html"), contentType: "html" },
  "html-inline-image": {
    content: '<p><img src="data:image/png;base64,AA==" alt="East entrance"> closes at 6 pm.</p>',
    contentType: "html",
  },
  "html-webforms-feedback": {
    content: '<html><body><form method="post"><input type="hidden" name="__VIEWSTATE"><main><h1>Library</h1><div class="se-form-container"><div class="sc-feedback-form"><textarea>Comment</textarea></div></div></main></form></body></html>',
    contentType: "html",
  },
  "html-public-pane": {
    content: '<html><body><form method="post"><input type="hidden" name="__VIEWSTATE" value="private-state"><div class="skin logged-out"><div id="dnn_contentPane" class="contentPane"><div class="DnnModule"><div class="DNNModuleContent"><h2>Library hours</h2><button type="button" data-toggle="collapse" data-target="#hours" aria-controls="hours">Saturday</button><div id="hours" class="collapse">10 AM to noon</div></div></div></div></div></form></body></html>',
    contentType: "html",
  },
  "html-webforms": {
    content: '<html><body><form method="post"><input type="hidden" name="__VIEWSTATE"><main><h1>Library</h1><p>Open Saturdays</p></main></form></body></html>',
    contentType: "html",
  },
  "html-body-module": {
    content: `<html><body><div id="vue-website-component-12" data-component-type="content_module" data-column-id="body" data-options="{&quot;content&quot;:&quot;&lt;h2&gt;July hours&lt;/h2&gt;&lt;p&gt;Open 9am to 4pm&lt;/p&gt;&quot;}"></div></body></html>`,
    contentType: "html",
  },
  "html-detail": { content: detailHtml, contentType: "html" },
  "html-as-text": { content: detailHtml, contentType: "html", prep: "text" },
  "html-chrome": { content: chromeHtml, contentType: "html" },
  "html-title-header": { content: titleHeaderHtml, contentType: "html" },
  transcript: { content: fixture("auto-captions.vtt"), contentType: "transcript" },
  text: { content: "Title: Alpine Hut\nFee: 1. *Twenty* dollars_per night", contentType: "text" },
};
