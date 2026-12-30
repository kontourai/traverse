# Changelog

## [5.7.0](https://github.com/kontourai/traverse/compare/v5.6.0...v5.7.0) (2026-12-30)


### Features

* locate unique form widgets in standalone browser PDF fields ([#292](https://github.com/kontourai/traverse/issues/292)) ([448269a](https://github.com/kontourai/traverse/commit/448269a0e00a774f6547794625d10c22d1d24fef))

## [5.6.0](https://github.com/kontourai/traverse/compare/v5.5.0...v5.6.0) (2026-12-28)


### Features

* expose a standalone CSV entry point for browser clients ([#291](https://github.com/kontourai/traverse/issues/291)) ([da7b9cf](https://github.com/kontourai/traverse/commit/da7b9cf6bfcb0f53ebcc2151ccb3593df031f499))
* preserve source spans for bounded CSV records ([#289](https://github.com/kontourai/traverse/issues/289)) ([9026b07](https://github.com/kontourai/traverse/commit/9026b07d6a641ca2ee9549d5f29dc29c97b5d59a))

## [5.5.0](https://github.com/kontourai/traverse/compare/v5.4.0...v5.5.0) (2026-12-28)


### Features

* collect PDF field evidence only beside unique printed anchors ([#285](https://github.com/kontourai/traverse/issues/285)) ([6a90ba5](https://github.com/kontourai/traverse/commit/6a90ba5191dcae453462e8776a6d81ddcc72c800))
* defer source reads when robots rules cannot be confirmed ([#287](https://github.com/kontourai/traverse/issues/287)) ([2568dee](https://github.com/kontourai/traverse/commit/2568deead3127d6fb4d2984d24c76cf80ce0d420))

## [5.4.0](https://github.com/kontourai/traverse/compare/v5.3.0...v5.4.0) (2026-12-27)


### Features

* resume bounded extractions without repeating completed chunks ([49c9607](https://github.com/kontourai/traverse/commit/49c9607e26ed5afa8fc680691ae4af1d7faa4d73))

## [5.3.0](https://github.com/kontourai/traverse/compare/v5.2.1...v5.3.0) (2026-12-23)


### Features

* read pages by rules under the same evidence checks as a model ([#278](https://github.com/kontourai/traverse/issues/278)) ([e9d9ff5](https://github.com/kontourai/traverse/commit/e9d9ff5198a11ad017554e2dd0adcd79e7f364eb))

## [5.2.1](https://github.com/kontourai/traverse/compare/v5.2.0...v5.2.1) (2026-12-23)


### Fixes

* cite a quote whose copies differ only in what surrounds them ([#276](https://github.com/kontourai/traverse/issues/276)) ([f2de658](https://github.com/kontourai/traverse/commit/f2de65890ab78c3929a8e9c7e0c333cc937e0247))

## [5.2.0](https://github.com/kontourai/traverse/compare/v5.1.7...v5.2.0) (2026-12-23)


### Features

* accept quotes that differ only in formatting, and share forage's robots rules ([#273](https://github.com/kontourai/traverse/issues/273)) ([8b5de58](https://github.com/kontourai/traverse/commit/8b5de583b1606308064f176370fa96d42c605c05))

## [5.1.7](https://github.com/kontourai/traverse/compare/v5.1.6...v5.1.7) (2026-12-18)


### Fixes

* send a page that fits one chunk as one chunk ([#267](https://github.com/kontourai/traverse/issues/267)) ([04290c6](https://github.com/kontourai/traverse/commit/04290c608e6291afe894cafc29b7c05b68dd5f5f))

## [5.1.6](https://github.com/kontourai/traverse/compare/v5.1.5...v5.1.6) (2026-12-17)


### Fixes

* keep the page's title block when pruning page chrome ([#265](https://github.com/kontourai/traverse/issues/265)) ([fb5cb0e](https://github.com/kontourai/traverse/commit/fb5cb0e7b552e2feaf4f618a9a50fdc8a4f425d5))

## [5.1.5](https://github.com/kontourai/traverse/compare/v5.1.4...v5.1.5) (2026-12-16)


### Fixes

* recheck robots after failed or partial lookups ([#263](https://github.com/kontourai/traverse/issues/263)) ([33f09b8](https://github.com/kontourai/traverse/commit/33f09b83e0052fdfc9272a9ed53eeb1ea1ef5229))

## [5.1.4](https://github.com/kontourai/traverse/compare/v5.1.3...v5.1.4) (2026-12-16)


### Fixes

* reject incomplete HTTP representations before snapshotting ([#261](https://github.com/kontourai/traverse/issues/261)) ([8e92d11](https://github.com/kontourai/traverse/commit/8e92d11b2dc9f1e3487c0cf28e34f3eebd8bab06))

## [5.1.3](https://github.com/kontourai/traverse/compare/v5.1.2...v5.1.3) (2026-12-16)


### Fixes

* preserve source identity and scope request headers across redirects ([#259](https://github.com/kontourai/traverse/issues/259)) ([ce04693](https://github.com/kontourai/traverse/commit/ce04693c2ead2e8165df5ed58bf3403191f2bdbd))

## [5.1.2](https://github.com/kontourai/traverse/compare/v5.1.1...v5.1.2) (2026-12-15)


### Fixes

* detect loader-only app roots before extracting hidden fallback text ([#256](https://github.com/kontourai/traverse/issues/256)) ([4d11271](https://github.com/kontourai/traverse/commit/4d11271da3daea7811e1fa9e704bf35eaa30ffe1))

## [5.1.1](https://github.com/kontourai/traverse/compare/v5.1.0...v5.1.1) (2026-12-15)


### Fixes

* recover read-only DNN accordions on public Web Forms pages ([#254](https://github.com/kontourai/traverse/issues/254)) ([b5d1080](https://github.com/kontourai/traverse/commit/b5d1080eaddd72af40957b03742df87b861c17e0))

## [5.1.0](https://github.com/kontourai/traverse/compare/v5.0.9...v5.1.0) (2026-12-14)


### Features

* isolate unique source sections and recommend bounded response limits ([#252](https://github.com/kontourai/traverse/issues/252)) ([20d006e](https://github.com/kontourai/traverse/commit/20d006ec0b4b363e85fe2ff68bfd013c30746812))

## [5.0.9](https://github.com/kontourai/traverse/compare/v5.0.8...v5.0.9) (2026-12-14)


### Fixes

* preserve custom provider row positions and reject ambiguous array paths ([#250](https://github.com/kontourai/traverse/issues/250)) ([c8d78b1](https://github.com/kontourai/traverse/commit/c8d78b1b8d9c065bdae908db83c77d87cae846f9))

## [5.0.8](https://github.com/kontourai/traverse/compare/v5.0.7...v5.0.8) (2026-12-14)


### Fixes

* isolate feedback panels from public Web Forms articles ([#248](https://github.com/kontourai/traverse/issues/248)) ([a09e57f](https://github.com/kontourai/traverse/commit/a09e57f7701093dbb4ff659cdac3d9ea49450fa5))

## [5.0.7](https://github.com/kontourai/traverse/compare/v5.0.6...v5.0.7) (2026-12-14)


### Fixes

* recover read-only main content inside Web Forms pages ([#246](https://github.com/kontourai/traverse/issues/246)) ([7d3a369](https://github.com/kontourai/traverse/commit/7d3a3699dec3703328568956eb70bd0c5f88d4dd))

## [5.0.6](https://github.com/kontourai/traverse/compare/v5.0.5...v5.0.6) (2026-12-13)


### Fixes

* preserve array row membership in strict extraction tools ([#244](https://github.com/kontourai/traverse/issues/244)) ([3905840](https://github.com/kontourai/traverse/commit/39058407b1102b5e20e8588c5b34c65c8f44e05c))

## [5.0.5](https://github.com/kontourai/traverse/compare/v5.0.4...v5.0.5) (2026-12-13)


### Fixes

* read published body modules before preparing Markdown ([#242](https://github.com/kontourai/traverse/issues/242)) ([b04eaa3](https://github.com/kontourai/traverse/commit/b04eaa3e6fec5effaae6b7cbeb4dd9adcdb6a081))

## [5.0.4](https://github.com/kontourai/traverse/compare/v5.0.3...v5.0.4) (2026-12-12)


### Fixes

* keep embedded images out of Markdown extraction budgets ([#241](https://github.com/kontourai/traverse/issues/241)) ([cfe5fdb](https://github.com/kontourai/traverse/commit/cfe5fdbc2dc181dab3001b6a7c078e9930ee45b2))


### Documentation

* track implementation changes in canonical references ([#226](https://github.com/kontourai/traverse/issues/226)) ([7b995fb](https://github.com/kontourai/traverse/commit/7b995fb69fcb05e4f41bb45d3ba5b94a0c5b7223))

## [5.0.3](https://github.com/kontourai/traverse/compare/v5.0.2...v5.0.3) (2026-10-16)


### Documentation

* adopt docs-kit gate, Pages site, and MCP bundle ([#211](https://github.com/kontourai/traverse/issues/211)) ([1baf8a0](https://github.com/kontourai/traverse/commit/1baf8a048a4eefac9036bcc1eca1e3770e9d74d5))
* declare purpose and building blocks in Corpus v2 ([#216](https://github.com/kontourai/traverse/issues/216)) ([c7b67fd](https://github.com/kontourai/traverse/commit/c7b67fd0be30378fc0b380181a4a3c1437858845))
* drop references to private repositories and local paths ([#213](https://github.com/kontourai/traverse/issues/213)) ([9684300](https://github.com/kontourai/traverse/commit/9684300f25148de4df932e8048d35f830052253b))
* **readme:** add badges and documentation link to the header ([#215](https://github.com/kontourai/traverse/issues/215)) ([496acf9](https://github.com/kontourai/traverse/commit/496acf950d392ae3e4df30f5c0167167ccac9b16))
* route new readers to the existing quickstart ([#219](https://github.com/kontourai/traverse/issues/219)) ([5cdb49e](https://github.com/kontourai/traverse/commit/5cdb49e4115c53f3197651aae697a0a090c31287))

## [5.0.2](https://github.com/kontourai/traverse/compare/v5.0.1...v5.0.2) (2026-10-05)


### Fixes

* keep snapshot store writes inside the root and order snapshots by instant ([#208](https://github.com/kontourai/traverse/issues/208)) ([76bf640](https://github.com/kontourai/traverse/commit/76bf64061d32d5ae98454da2233529295c188577)), closes [#203](https://github.com/kontourai/traverse/issues/203)

## [5.0.1](https://github.com/kontourai/traverse/compare/v5.0.0...v5.0.1) (2026-10-05)


### Fixes

* copy snapshot bytes tight in the in-memory store and keep fetch composition from throwing ([#206](https://github.com/kontourai/traverse/issues/206)) ([05895a5](https://github.com/kontourai/traverse/commit/05895a5a0362c090eba065365e191333bd2e49dc))

## [5.0.0](https://github.com/kontourai/traverse/compare/v4.1.0...v5.0.0) (2026-10-05)


### ⚠ BREAKING CHANGES

* snapshot refs change for text pages whose bytes are not plain UTF-8 (non-UTF-8 charsets, a UTF-8 byte-order mark, invalid UTF-8). Text records written by this version cannot be read by 4.1.0, so upgrade readers of a shared store before writers. Caller-built records whose bodyHash is not the hash of their content no longer read, and put() rejects records that would not read back.

### Features

* hash text captures by their response bytes and decode by declared charset ([#202](https://github.com/kontourai/traverse/issues/202)) ([1c97032](https://github.com/kontourai/traverse/commit/1c97032d3ec0c5d43ffa1a03e634a698f7c3d74c)), closes [#195](https://github.com/kontourai/traverse/issues/195) [#196](https://github.com/kontourai/traverse/issues/196)

## [4.1.0](https://github.com/kontourai/traverse/compare/v4.0.0...v4.1.0) (2026-10-01)


### Features

* type each proposal value by its field, record lossless rewrites, ask for every distinct value ([#200](https://github.com/kontourai/traverse/issues/200)) ([4a7afae](https://github.com/kontourai/traverse/commit/4a7afae8c6f0f97da45423c9f334bc5a97a546f1)), closes [#199](https://github.com/kontourai/traverse/issues/199)

## [4.0.0](https://github.com/kontourai/traverse/compare/v3.0.1...v4.0.0) (2026-09-29)


### ⚠ BREAKING CHANGES

* **deps:** crawlAndExtract passes forage 1.0 output through. Each page's sourceRef (and so each prepared artifact's sourceSnapshotRef and ref) differs from a forage 0.x capture of the same response, and a page served with a non-UTF-8 charset, a byte-order mark, or invalid UTF-8 now has its body decoded with the declared charset and a different bodyHash.

### Features

* **deps:** move to forage 1.0; test against relay 0.7 and survey 8 ([#194](https://github.com/kontourai/traverse/issues/194)) ([8f85306](https://github.com/kontourai/traverse/commit/8f853066a24bc19e128cf873ce4f0db051be30e5))

## [3.0.1](https://github.com/kontourai/traverse/compare/v3.0.0...v3.0.1) (2026-09-29)


### Fixes

* classify the maxChunks drop warning as max-chunks, not content-truncated ([#193](https://github.com/kontourai/traverse/issues/193)) ([af38d4a](https://github.com/kontourai/traverse/commit/af38d4af6fdde4b353b4c63199cf92f2ee92bab8)), closes [#191](https://github.com/kontourai/traverse/issues/191)
* signal a maxChunks cap when nothing was answered; pin the provider-error bound ([#190](https://github.com/kontourai/traverse/issues/190)) ([5839875](https://github.com/kontourai/traverse/commit/583987511d28b15e8c04acbc181f60974ab4c834))

## [3.0.0](https://github.com/kontourai/traverse/compare/v2.0.0...v3.0.0) (2026-09-28)


### ⚠ BREAKING CHANGES

* envelopes that carry a proposal now include evidenceMatch, which readers that predate it reject as an unexpected property (@kontourai/traverse <= 2.0.0, @kontourai/survey <= 3.x). @kontourai/survey 4.0.0 and 5.0.0 accept it.

### Features

* annotate each proposal with deterministic evidence checks ([#189](https://github.com/kontourai/traverse/issues/189)) ([984b444](https://github.com/kontourai/traverse/commit/984b444f4ea081aab1b27391ce5b79425d0d98d9)), closes [#170](https://github.com/kontourai/traverse/issues/170)


### Fixes

* bound provider error text, document outcomes when nothing was answered ([#186](https://github.com/kontourai/traverse/issues/186)) ([6425779](https://github.com/kontourai/traverse/commit/6425779b5a75c3102dad536f05354b75baf8d49b)), closes [#183](https://github.com/kontourai/traverse/issues/183)

## [2.0.0](https://github.com/kontourai/traverse/compare/v1.0.0...v2.0.0) (2026-09-28)


### ⚠ BREAKING CHANGES

* `ExtractionProposal.confidence` is now optional (`number | undefined`), and a portable envelope proposal may omit `confidence`. The envelope accepts three new partial reasons and an optional `result.coverage` array, emitted on partial outcomes. Readers with a closed key set and reason list, such as @kontourai/survey 4.0.0 `importExtractionEnvelope`, reject envelopes that use either (they keep importing complete runs whose proposals carry confidence). No released Survey importer accepts them yet. Dedup no longer prefers the higher confidence. Prepared-artifact preparationVersion is now 3.

### Features

* typed partial reasons and coverage for chunk losses, optional confidence, named structural pruning ([#182](https://github.com/kontourai/traverse/issues/182)) ([3bea6e8](https://github.com/kontourai/traverse/commit/3bea6e8b58836044f25e11ac287ca29ef7eaf90e))

## [1.0.0](https://github.com/kontourai/traverse/compare/v0.25.1...v1.0.0) (2026-09-28)


### ⚠ BREAKING CHANGES

* record the model that served each proposal, carry the failure code on the envelope ([#181](https://github.com/kontourai/traverse/issues/181))
* prepared text, digests, and artifact refs change for HTML pages with content outside a detected card container; the default preparationVersion changes from "1" for every mode; direct Anthropic and OpenAI adapters no longer retry by default (pass maxRetries to opt in).

### Features

* record the model that served each proposal, carry the failure code on the envelope ([#181](https://github.com/kontourai/traverse/issues/181)) ([6da89bb](https://github.com/kontourai/traverse/commit/6da89bbe870d55cd2c21c4a1bf564d6e57610560))


### Fixes

* **adapters:** pass out-of-range confidence through to the core clamp ([#160](https://github.com/kontourai/traverse/issues/160)) ([1a07e52](https://github.com/kontourai/traverse/commit/1a07e5257a58b14b741d7f22fd4efa80ba218927)), closes [#154](https://github.com/kontourai/traverse/issues/154)
* **conformance:** stop classifying authorization-ledger codes as authentication ([#159](https://github.com/kontourai/traverse/issues/159)) ([6239af7](https://github.com/kontourai/traverse/commit/6239af7415b682dc2a941d63408a1a24f0a657e7)), closes [#157](https://github.com/kontourai/traverse/issues/157)
* **extract:** drop proposals the portable envelope cannot carry ([#163](https://github.com/kontourai/traverse/issues/163)) ([1a867fd](https://github.com/kontourai/traverse/commit/1a867fd3c391d88c3ccd8325ae30525ea78f56c2))
* **extract:** name the chunk and range of every silent chunk loss ([#162](https://github.com/kontourai/traverse/issues/162)) ([73552a5](https://github.com/kontourai/traverse/commit/73552a53f021ec06a2a7d7415cd3958e3ab9cb1c)), closes [#152](https://github.com/kontourai/traverse/issues/152)
* keep structural HTML content, derive preparationVersion, stop hidden SDK retries ([#178](https://github.com/kontourai/traverse/issues/178)) ([d2f6724](https://github.com/kontourai/traverse/commit/d2f6724d1b768e80d51941173457cf113d8b7108))
* **task:** make task and example digests independent of the host locale ([#161](https://github.com/kontourai/traverse/issues/161)) ([a95032c](https://github.com/kontourai/traverse/commit/a95032c1cb860c3b03d7adea886dc895da7bea43)), closes [#155](https://github.com/kontourai/traverse/issues/155)


### Performance

* **extract:** enumerate each excerpt over the full text once per run ([#158](https://github.com/kontourai/traverse/issues/158)) ([ec336d4](https://github.com/kontourai/traverse/commit/ec336d4f9a6cd50d12d93e2f15bd332b1e5cf5b1)), closes [#156](https://github.com/kontourai/traverse/issues/156)

## [0.25.1](https://github.com/kontourai/traverse/compare/v0.25.0...v0.25.1) (2026-07-29)


### Fixes

* beyond-maxChunks truncation is a partial stop, not silent success ([#134](https://github.com/kontourai/traverse/issues/134)) ([0baf3e5](https://github.com/kontourai/traverse/commit/0baf3e5592925d5b5dd8d1d9df4f079caac60c0d))

## [0.25.0](https://github.com/kontourai/traverse/compare/v0.24.0...v0.25.0) (2026-07-27)


### Features

* **fetch:** reconcile snapshot references across both schemes ([#117](https://github.com/kontourai/traverse/issues/117)) ([ebe80fb](https://github.com/kontourai/traverse/commit/ebe80fb5305fde5543fa8896052d2cd89a841ce9))

## [0.24.0](https://github.com/kontourai/traverse/compare/v0.23.0...v0.24.0) (2026-07-27)


### Features

* **fetch:** supported translation across the forage boundary ([#115](https://github.com/kontourai/traverse/issues/115)) ([16da28e](https://github.com/kontourai/traverse/commit/16da28ebad5b98a77e195a6b0a51e633cd774abc))

## [0.23.0](https://github.com/kontourai/traverse/compare/v0.22.0...v0.23.0) (2026-07-24)


### Features

* add truthful Relay physical batching ([#113](https://github.com/kontourai/traverse/issues/113)) ([f9d3893](https://github.com/kontourai/traverse/commit/f9d389326f3fba0dd2ddfc5b962e9803cb71b01b))
* **evals:** persist authorization-wide budgets ([#107](https://github.com/kontourai/traverse/issues/107)) ([dda1e55](https://github.com/kontourai/traverse/commit/dda1e55d8d2d47fbc60c4cd5e6679adcabb54065))


### Fixes

* **eval:** pass neighboring context as field hints ([9a2f8f8](https://github.com/kontourai/traverse/commit/9a2f8f8515c9cb16b64dbd49a8ba16fe345d22b6))
* harden public content boundary checks ([#110](https://github.com/kontourai/traverse/issues/110)) ([d361e01](https://github.com/kontourai/traverse/commit/d361e0101b7efe9bac26174ff226f21df277cb6f))


### Documentation

* **evals:** record Relay 0.5 live canary ([#109](https://github.com/kontourai/traverse/issues/109)) ([b49a2c3](https://github.com/kontourai/traverse/commit/b49a2c3b40865032e210749018e3a60a3b5d2c6e))

## [0.22.0](https://github.com/kontourai/traverse/compare/v0.21.0...v0.22.0) (2026-07-23)


### Features

* resolve proposal spans against PDF layout ([#102](https://github.com/kontourai/traverse/issues/102)) ([30348e7](https://github.com/kontourai/traverse/commit/30348e714d838c9e43363eb089cd63597bfe3904))

## [0.21.0](https://github.com/kontourai/traverse/compare/v0.20.1...v0.21.0) (2026-07-23)


### Features

* preserve replayable PDF layout provenance ([#99](https://github.com/kontourai/traverse/issues/99)) ([dc41cb1](https://github.com/kontourai/traverse/commit/dc41cb14c3b17e49cf9275631cfcb336192d2f43))

## [0.20.1](https://github.com/kontourai/traverse/compare/v0.20.0...v0.20.1) (2026-07-22)


### Fixes

* make Relay extraction schemas strict ([#96](https://github.com/kontourai/traverse/issues/96)) ([fa23c37](https://github.com/kontourai/traverse/commit/fa23c37df8c7ac9bf8a94c28e8b91ab9003b3a4c))

## [0.20.0](https://github.com/kontourai/traverse/compare/v0.19.1...v0.20.0) (2026-07-22)


### Features

* add Relay extraction provider ([#93](https://github.com/kontourai/traverse/issues/93)) ([ad60f91](https://github.com/kontourai/traverse/commit/ad60f9171f68feefdd19b8a4579e71a2041994a4))

## [0.19.1](https://github.com/kontourai/traverse/compare/v0.19.0...v0.19.1) (2026-07-22)


### Evaluation

* add deterministic multipass mechanics and budget evaluation; reject runtime promotion without live-provider evidence ([#88](https://github.com/kontourai/traverse/pull/88)) ([9497d75](https://github.com/kontourai/traverse/commit/9497d753fb21fa2c51cbaecb8ad4d7480487c676))

### Documentation

* content sweep — accuracy and clarity fixes ([#81](https://github.com/kontourai/traverse/issues/81)) ([b89f8d0](https://github.com/kontourai/traverse/commit/b89f8d07b82638ed9090fa449a6506593e0e5093))
* narrow raw-source locator profiles ([#87](https://github.com/kontourai/traverse/issues/87)) ([e488974](https://github.com/kontourai/traverse/commit/e48897483dda2b80b6cedf857d8b30f4dd2d3bd6))
* reconcile extraction baseline ([#85](https://github.com/kontourai/traverse/issues/85)) ([a47c28d](https://github.com/kontourai/traverse/commit/a47c28d1bfe7645cb5d048cb6226f210ccb416e3))


### Continuous integration

* align advisory Trust Verify behavior with its documented missing-evidence policy ([#90](https://github.com/kontourai/traverse/pull/90)) ([06946c1](https://github.com/kontourai/traverse/commit/06946c1bbf9eb288ee23f845847a750939f4bea3))

## [0.19.0](https://github.com/kontourai/traverse/compare/v0.18.0...v0.19.0) (2026-07-20)


### Features

* add portable extraction result envelope ([7f93999](https://github.com/kontourai/traverse/commit/7f939999a8a5e3c569ddf59f7002ff67d1b99dc6))
* add portable extraction result envelope ([6998a7a](https://github.com/kontourai/traverse/commit/6998a7a113bb2ed2b8a8c1930ab9aa257a77cdcb))

## [0.18.0](https://github.com/kontourai/traverse/compare/v0.17.0...v0.18.0) (2026-07-20)


### Features

* add bounded batch extraction ([820c709](https://github.com/kontourai/traverse/commit/820c70953ac8572d392aaee8beb91477bfb7af28))
* add bounded batch extraction ([27c497e](https://github.com/kontourai/traverse/commit/27c497eadd351bb9589ddd86df45390a5188ba3d))
* add versioned extraction task specs ([0b68581](https://github.com/kontourai/traverse/commit/0b6858110e5adfc56be7c342f22d8e6f555b960d))
* add versioned extraction task specs ([096be51](https://github.com/kontourai/traverse/commit/096be51496e8e1459ec7944a6ade62f5570a9774))
* bind extraction to prepared artifacts ([bab0658](https://github.com/kontourai/traverse/commit/bab06584b12a3089d3e5debdac394a5bf9392431))
* bind extraction to prepared artifacts ([9eb9c1c](https://github.com/kontourai/traverse/commit/9eb9c1c1f0d68bcb065faee7e8d27664a107647c))
* enforce provider extraction conformance ([be769b3](https://github.com/kontourai/traverse/commit/be769b35bf8f49538335f0825f793076bfd3a6c0))
* enforce provider extraction conformance ([eaf9b6f](https://github.com/kontourai/traverse/commit/eaf9b6fb128ccbe8ffcc2470ad7a69ab4b735cdb))
* **evals:** benchmark grounded extraction quality ([bc945e4](https://github.com/kontourai/traverse/commit/bc945e4ecff03625b6d07bf8adfb38fa0d2b97f0))
* **evals:** benchmark grounded extraction quality ([3229eb5](https://github.com/kontourai/traverse/commit/3229eb592be2526a1af17ed9bc74ac7f19dae77e))
* resolve exact excerpt occurrences ([19f832a](https://github.com/kontourai/traverse/commit/19f832a542fbfc4a8f50908d9c8bcad5dfd4c441))
* resolve exact excerpt occurrences ([cef0b0b](https://github.com/kontourai/traverse/commit/cef0b0b38db4104753f9cbe8b2fb034561fc8f3b))

## [0.17.0](https://github.com/kontourai/traverse/compare/v0.16.0...v0.17.0) (2026-07-15)


### Features

* default egress to forage's SSRF-guarded fetch (traverse[#41](https://github.com/kontourai/traverse/issues/41)) ([#58](https://github.com/kontourai/traverse/issues/58)) ([4ca0f3e](https://github.com/kontourai/traverse/commit/4ca0f3e8d5efe112c72faa0347821bb7582f0252))
* echo schema valueType/enumValues onto ExtractionProposal (traverse[#44](https://github.com/kontourai/traverse/issues/44)) ([#59](https://github.com/kontourai/traverse/issues/59)) ([fdf2279](https://github.com/kontourai/traverse/commit/fdf227951e54500dea9d39d95c5c694e86061f99))

## [0.16.0](https://github.com/kontourai/traverse/compare/v0.15.0...v0.16.0) (2026-07-14)


### Features

* crawlAndExtract composes forage.crawl + traverse.extract (traverse[#55](https://github.com/kontourai/traverse/issues/55)) ([#56](https://github.com/kontourai/traverse/issues/56)) ([bf83ded](https://github.com/kontourai/traverse/commit/bf83dedc0eb547b850223f4cd074568c0f74bff4))

## [0.15.0](https://github.com/kontourai/traverse/compare/v0.14.1...v0.15.0) (2026-07-12)


### Features

* render-escalation policy seam (never|always|on-shell-warning) ([#53](https://github.com/kontourai/traverse/issues/53)) ([af0b5e3](https://github.com/kontourai/traverse/commit/af0b5e3b52980852bc58ac7dccd23f18fd7719b8))

## [0.14.1](https://github.com/kontourai/traverse/compare/v0.14.0...v0.14.1) (2026-07-10)


### Fixes

* scope HTTP validators to resource identity ([#49](https://github.com/kontourai/traverse/issues/49)) ([#51](https://github.com/kontourai/traverse/issues/51)) ([3d5c778](https://github.com/kontourai/traverse/commit/3d5c77855f49194e36e5c0d706f7a7850a9e2be3))

## [0.14.0](https://github.com/kontourai/traverse/compare/v0.13.0...v0.14.0) (2026-07-07)


### Features

* optional ImageTextExtractor seam — OCR for image documents, mirroring PdfTextExtractor ([#47](https://github.com/kontourai/traverse/issues/47)) ([68979e1](https://github.com/kontourai/traverse/commit/68979e1a038431876aa172617b451923ade51cd0))

## [0.13.0](https://github.com/kontourai/traverse/compare/v0.12.0...v0.13.0) (2026-07-07)


### Features

* **fetch:** rendered-fetch seam — SPA/JS pages through fetchSource/crawlSource via pluggable renderImpl ([#44](https://github.com/kontourai/traverse/issues/44)) ([e7f1832](https://github.com/kontourai/traverse/commit/e7f18326253b60db04014e795335dc349f1479a2))

## [0.12.0](https://github.com/kontourai/traverse/compare/v0.11.0...v0.12.0) (2026-07-07)


### Features

* **fetch:** binary-safe Snapshot bodies (bodyBytes) + pdfTextExtractor forwarding in fetchAndExtract ([#42](https://github.com/kontourai/traverse/issues/42)) ([e656307](https://github.com/kontourai/traverse/commit/e656307bdf713b53b353e08eac5abd5b7efd6329))

## [0.11.0](https://github.com/kontourai/traverse/compare/v0.10.1...v0.11.0) (2026-07-06)


### Features

* **fetch:** crawlSource — bounded same-host crawl frontier (slice 1) ([43898ca](https://github.com/kontourai/traverse/commit/43898ca0f445f16d9f309453b3a36bd40fd8f3b3))
* **fetch:** crawlSource — bounded same-host crawl frontier (slice 1) ([#38](https://github.com/kontourai/traverse/issues/38)) ([f106e43](https://github.com/kontourai/traverse/commit/f106e43544282092c344c91d78c3b42e8d35aa59))

## [0.10.1](https://github.com/kontourai/traverse/compare/v0.10.0...v0.10.1) (2026-07-06)


### Fixes

* **fetch:** forward maxProviderCalls/maxTotalTokens through fetchAndExtract ([c4505ba](https://github.com/kontourai/traverse/commit/c4505ba83e7705f63796b9980b52e6a3bcbf8f4c))
* **fetch:** forward maxProviderCalls/maxTotalTokens through fetchAndExtract ([#28](https://github.com/kontourai/traverse/issues/28)) ([05b9c1d](https://github.com/kontourai/traverse/commit/05b9c1ddcc20765040f43c4008515e8f4635b7bc))
* remove delivery trust bundle — content-boundary violation (private vertical names in public repo) ([17cd51b](https://github.com/kontourai/traverse/commit/17cd51ba7965ebacfe9c4b271338a2475a765d8e))

## [0.10.0](https://github.com/kontourai/traverse/compare/v0.9.0...v0.10.0) (2026-07-06)


### Features

* **fetch,content-prep:** YouTube/VTT transcript adapter + HTTP validators ([#31](https://github.com/kontourai/traverse/issues/31)) ([#32](https://github.com/kontourai/traverse/issues/32)) ([e3039b8](https://github.com/kontourai/traverse/commit/e3039b8687e8ee482a9f3e890ca1fd368add7b99))

## [0.9.0](https://github.com/kontourai/traverse/compare/v0.8.0...v0.9.0) (2026-07-04)


### Features

* **content-prep:** PDF extraction via injected PdfTextExtractor seam ([#26](https://github.com/kontourai/traverse/issues/26)) ([298e9ea](https://github.com/kontourai/traverse/commit/298e9ea1574d3e849f7d8da3bea7a0f41d6914f0)), closes [#21](https://github.com/kontourai/traverse/issues/21)
* **schema:** inferenceType — honest grounding semantics per field ([#29](https://github.com/kontourai/traverse/issues/29)) ([4c9a015](https://github.com/kontourai/traverse/commit/4c9a0153cc3eed2a7d192ee825841c46bab90f0f)), closes [#24](https://github.com/kontourai/traverse/issues/24)

## [0.8.0](https://github.com/kontourai/traverse/compare/v0.7.0...v0.8.0) (2026-07-03)


### Features

* **extract:** cost guards — maxProviderCalls and maxTotalTokens ceilings ([#19](https://github.com/kontourai/traverse/issues/19)) ([e3f9961](https://github.com/kontourai/traverse/commit/e3f99616c40c5376cf5be0a0c175d75173904c0a))

## [0.7.0](https://github.com/kontourai/traverse/compare/v0.6.0...v0.7.0) (2026-07-03)


### Features

* **docs:** freeze ADRs as immutable provenance; seed decision registry ([#17](https://github.com/kontourai/traverse/issues/17)) ([a94c4d6](https://github.com/kontourai/traverse/commit/a94c4d6a20755aa4aeffc27240c5c976a145b583))

## [0.6.0](https://github.com/kontourai/traverse/compare/v0.5.1...v0.6.0) (2026-07-03)


### Features

* embedded-state sidecar (JSON-LD / __NEXT_DATA__) + JS-shell warning ([#15](https://github.com/kontourai/traverse/issues/15)) ([4a19823](https://github.com/kontourai/traverse/commit/4a19823883371d457f8924c95583819e1512ef8b))

## [0.5.1](https://github.com/kontourai/traverse/compare/v0.5.0...v0.5.1) (2026-07-03)


### Fixes

* dedup on verified source span; keep prepareContent from throwing ([#12](https://github.com/kontourai/traverse/issues/12)) ([28207ee](https://github.com/kontourai/traverse/commit/28207eee2affcd7a292cdf9fbe83bea872f7a626))

## [0.5.0](https://github.com/kontourai/traverse/compare/v0.4.0...v0.5.0) (2026-07-03)


### Features

* large-page extraction via markdown prep + structural chunking ([#9](https://github.com/kontourai/traverse/issues/9)) ([21e1041](https://github.com/kontourai/traverse/commit/21e10418b7093ee00f88326c957492e5fdec50d8)), closes [#8](https://github.com/kontourai/traverse/issues/8)

## [0.4.0](https://github.com/kontourai/traverse/compare/v0.3.0...v0.4.0) (2026-07-03)


### Features

* normalize indexed field paths ([n] -&gt; []) against array schemas ([#6](https://github.com/kontourai/traverse/issues/6)) ([aa39194](https://github.com/kontourai/traverse/commit/aa391944c0bc4b6e11df14b6c5a144e833b8cadc)), closes [#5](https://github.com/kontourai/traverse/issues/5)

## [0.3.0](https://github.com/kontourai/traverse/compare/v0.2.0...v0.3.0) (2026-07-02)


### Features

* add configurable fetch + snapshot/replay foundation (Slice 2) ([#3](https://github.com/kontourai/traverse/issues/3)) ([71ed600](https://github.com/kontourai/traverse/commit/71ed6005a8ec87527b0ebacdc2e5f7f085580f0a))

## [0.2.0](https://github.com/kontourai/traverse/compare/v0.1.0...v0.2.0) (2026-07-02)


### Features

* support custom base URL for Anthropic-compatible endpoints ([#1](https://github.com/kontourai/traverse/issues/1)) ([c107dc7](https://github.com/kontourai/traverse/commit/c107dc74bc351a6d0f1cfacfa5d970daf81a2a40))
