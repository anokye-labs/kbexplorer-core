# Changelog

All notable changes to `@anokye-labs/kbexplorer-core` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Because this package is a shared **contract**, additive changes (new exported
types/interfaces/fields) are minor releases; renames or removals are breaking.

## [Unreleased]

### Security

- **`coerceAccessLabel` fails closed on an unreadable label** (#101). A value that
  is present but can't be read, such as `access: [restricted]`, `access: true` or
  a misspelled `clasification:` key, now yields `classification: 'unknown'`, which
  the default policy withholds. It used to yield `undefined`, so the document was
  shown. Non-record objects and blocks containing only unreadable nonblank fields
  are also withheld. Absent and blank values (`access:`, `''`, `{}`) are still unlabeled.
  `normalizeAccessLabel` is unchanged; use `coerceAccessLabel` for authored input.
- **A label named after an inherited property, such as `constructor`, is
  withheld** like any other unrecognized label (#101).

### Fixed

These fixes change some generated ids. Regenerate stored graphs and derived
artifacts after upgrading.

- **`mapRelation` accepts underscores** (#102). `reports_to`, `member_of`,
  `managed_by` and `derived_from` used to fall back to `structural`. An edge id
  that contains the relation changes with it. A label such as `constructor` now
  maps to `structural` instead of returning an inherited function.
- **`slugify` no longer gives different names the same slug** when it has to drop
  the whole name or cut it (anokye-labs/kbexplorer-cli#345). A name with no Latin
  letters or digits becomes `id-<hash>` instead of `unknown`, and a slug longer
  than 80 characters ends in a hash. Hashes preserve non-Latin combining marks;
  other slugs are unchanged.

## [0.6.0] - 2026-07-11

Render-contribution contract (A1 of anokye-labs/kbexplorer#130) — additive,
framework-free seams so a loadable provider can declare its render half and nodes
can carry multiple named views. Core still never imports React/DOM: it sees only
specifiers and pure data. Provider-contract API bumped **1.0.0 → 1.1.0**.

### Added

- **`ProviderModule.views?: string`** (#76) — a package-relative *specifier*
  (e.g. `'./views'`) for the module carrying the provider's render half
  (viewers + block renderers). JSDoc pins the **module-graph-isolation rule**:
  importing the provider's `.` (data) entry MUST NOT evaluate the render module
  graph, so data-only hosts (the CLI's Node-side composite ingest, the render-free
  engine) load the data half untouched. The imported module's shape
  (`ProviderViews { viewers?, blockRenderers? }`) is defined by
  `@anokye-labs/kbexplorer-view-kit` (template#503), deliberately NOT in core.
  The presence of `views` is the optional render *offer* — it is not a capability
  requirement (see below).
- **`ProviderCapability` gains `'viewers'` and `'block-renderers'`** (#76) — two
  documented members of the open capability union. A lens-only provider that is
  useless without rendering lists these in `capabilities` (and is skipped on
  incapable hosts by the unchanged `checkProviderCompatibility`); a provider that
  can also run data-only MUST NOT list them — shipping `views` is the offer.
- **`NodeLens` + `KBNode.lenses?` / `KBNode.defaultLens?`** (#76) — `NodeLens
  { id; label?; viewer }` where `viewer` is an open viewer-registry key. A node
  may offer multiple named lenses over the same content/data and name a default;
  core ships no viewer and no selection logic. Additive; absent → unchanged.
- **`CalendarModel` view-model** (#76) — new `src/view-models.ts` exposing the
  first Tier 0 (stack-free, pure-data) model lens: `CalendarModel { events }` /
  `CalendarEvent { start; end?; allDay?; summary?; location?; category? }`. A
  provider can parse at resolve time, store the model on `node.data`, and declare
  `viewer: 'calendar-month'` with **zero render code shipped**. A data type like
  `KBGraph`.

### Changed

- **`PROVIDER_API_VERSION`: `'1.0.0'` → `'1.1.0'`** (#76) — additive minor. All
  new fields are optional; existing data-only modules typecheck and load
  unmodified. No change to `checkProviderCompatibility` semantics: `capabilities`
  still means what the module *requires*.

## [0.5.0] - 2026-07-02

Baked affordance data-path — additive `KBNode` fields so a graph node can carry
the per-retrieval affordances and links its `Source` computed, giving surfaces
(e.g. an affordance launchpad) real data to render instead of a synthesized
per-type default.

### Added

- **`KBNode.affordances` / `KBNode.links`** (#57, PR #60) — two additive,
  optional fields on `KBNode`, reusing the existing `Affordance` and
  `ResourceLink` types from `src/source.ts` (no new or parallel shapes).
  `affordances?: Affordance[]` records the operations the node's underlying
  resource permitted at retrieval; `links?: ResourceLink[]` carries hypermedia
  links from the same retrieval (e.g. a `{ rel: 'staging-area', href }`). They
  are an **advisory build-time snapshot** of the per-retrieval
  `Resource.affordances` / `Resource.links`: a consumer/host **must** re-check
  at action-invoke time via the do-seam / consent gate — core neither performs
  nor guarantees that check. Absent → byte-identical serialization; consumers
  must not synthesize a per-type default from their absence. Additive,
  back-compatible. Unblocks anokye-labs/kbexplorer-template#456 and #411.

## [0.4.0] - 2026-07-02

Wave 3 — redaction/access-review contract, a `buildEdgeId` scheme/authority
injectivity fix, and regression test coverage. First release published to npm
(prior releases were git-tag-only).

### Added

- **Redaction + access-review contract** (#29, PR #48) — new `src/redaction.ts`
  exposing `Redaction` / `RedactedField` / `RedactionAction` (a redact-in-place
  projection annotation, optionally carried on `KBNode.redaction` /
  `KBEdge.redaction`) and the `.kbx/access-review.json` manifest shape
  (`AccessReviewManifest` / `AccessReviewRecord` / `AccessReviewApproval`).
  Label-only and enforcement-free, like the access-label contract (#28) it sits
  on top of: core describes what a redaction boundary did, the host enforces
  it. Deterministic, no timestamps. Additive; back-compatible.

### Fixed

- **`buildEdgeId` no longer collapses distinct endpoint schemes/authorities**
  (kbexplorer#12 Outcome 1). It previously `stripScheme`-stripped both
  endpoints before composing the edge id, so endpoints that differed only by
  scheme or authority (`https://x`, `ftp://x`, `kg://x`) reduced to the same
  body and produced **identical** edge ids — silently merging facts from
  different federated sources. Endpoints are now embedded in full (scheme +
  authority + body), making `buildEdgeId` injective over the endpoint
  scheme/authority. `stripScheme` itself is unchanged and remains available for
  display use.

  **Output change (consumers must regenerate committed edge/derive goldens):**
  the same-scheme edge id shape changes from
  `kg://edge/<from-body>~<rel>~<to-body>` to
  `kg://edge/<from-full>~<rel>~<to-full>`, e.g.
  `buildEdgeId('kg://person/ada', 'leads', 'kg://team/core')` now yields
  `kg://edge/kg://person/ada~leads~kg://team/core` (was
  `kg://edge/person/ada~leads~team/core`).

### Tests

- `buildEdgeId` endpoint-scheme/authority injectivity regression suite:
  endpoints differing only by scheme (`kg://x` vs `https://x` vs `ftp://x`) or
  only by authority now assert **distinct** edge ids, plus idempotency
  (identical inputs → byte-identical id). Replaces the earlier assertions that
  blessed scheme-collapse.
- Regression tests pinning PR #31's disclosed-but-previously-untested behavior
  change (#52): `stripScheme`'s default-mode widening to strip any
  well-formed scheme (not just `kg://`), and `buildJsonLd`'s fallback `@id`
  construction honoring a configured scheme/authority via `buildAddress`.
  Test-only; no behavior change.

## [0.3.0] - 2026-06-30

Wave 2 — four additive, back-compatible contract additions plus a documentation
coherence pass. No breaking changes.

### Added

- **Identity-claims contract** (#25) — new `src/identity-claims.ts` exposing the
  open `IdentityClaimKind` union and `IdentityClaim` interface (claims only — no
  auto-merge). `KBNode` gains optional `identityClaims?: IdentityClaim[]` and a
  host-neutral `linkedRefs?: SourceRef[]` that generalizes the legacy
  `person { login, linked }` witness. Core performs zero merging; E3 referent
  conflation consumes this substrate and can order conflicting claims by each
  claim's `source` key via the source-precedence contract.
- **Source-precedence contract** (#26) — new `src/precedence.ts` exposing
  `SourcePrecedenceConfig { sources[]; fields? }`, wired as optional
  `KBConfig.precedence`. Declared system-of-record precedence (ordering only —
  no thresholds, no confidence scores) for deterministically resolving the rare
  conflicting-fact case on a conflated referent (E3 seam). Shares the source-key
  string space with the identity-claims `source` field.
- **Raw-relation passthrough** (#27) — `KBEdge` and `Connection` gain an optional
  `relationRaw?: string` that preserves a source's original relation label
  verbatim when it falls outside the 6-relation taxonomy (which `mapRelation`
  would otherwise drop). Supports the open-relations axis; a plain string that
  round-trips through JSON-LD. Additive; absent → unchanged.
- **Access-label core field** (#28) — new `src/access.ts` exposing the
  label-only `KBAccessLabel { classification?, visibility?, labels?,
  sourcePolicyRef? }` plus the open `AccessClassification` / `AccessVisibility`
  unions, and an `AccessConfig { redactionBoundary?, commitRedactionStubs? }`
  seam wired as optional `KBConfig.access`. `KBNode` and `KBEdge` gain optional
  `access?: KBAccessLabel`. Label-only by design — zero principal evaluation in
  core; the host enforces. Default-safe: withhold restricted/unknown and
  `commitRedactionStubs` defaults `false` (titles leak). Additive.

### Changed

- **E1 coherence pass** (#45) — documentation-only clarifications across the
  now-complete E1 surface (no type changes):
  - `Provenance.sourceId` is documented as part of the shared **source-key
    string space** (alongside `IdentityClaim.source` /
    `SourcePrecedenceConfig.sources` / identity `authority`), closing the
    precedence↔provenance bridge so E3 can rank a conflated referent's attribute
    values by each contributing node/edge `sourceId`.
  - Canonical **"derived" rule**: when structured `Derivation` is present it is
    authoritative; the boolean `KBNode.derived` and the `NodeSource` `'derived'`
    variant are advisory/legacy and must agree with it.
  - `relationRaw` docs corrected: unknown relations resolve to `'structural'`
    (not `related`, which is a synonym), and the passthrough field is
    distinguished from the always-populated `mapRelation(raw).raw` so consumers
    don't over-populate `relationRaw`.

## [0.2.0] - 2026-06-30

Wave 1 — four additive, back-compatible contract additions. No breaking changes.

### Added

- **Presentation-token contract** (#15) — new `src/presentation.ts` exposing an
  open, optional `PresentationTokens` bag (typography, corner radius, density,
  spacing) plus `TypographyTokens` / `CornerRadiusTokens` / `SpacingTokens` and
  the `TypographyScale` / `CornerRadiusStep` / `Density` open unions. Wired as
  `RepresentationOptions.presentation` so any render target can surface deep
  design choice without hardcoding it in a consumer.
- **`canvas` Representation target convention** (#16) — named `'canvas'` in the
  open `RepresentationTarget` union and added the `CANVAS_TARGET` constant plus a
  contract note, so consumers register host-embeddable renderers under one agreed
  key.
- **SourceRef / provenance contract** (#23) — new `src/source-ref.ts` with
  `ExternalRef` (host-neutral `kind`/`href`), `SourceRef` (adds `resourceKind` /
  `contentHash` / `role`), `Evidence` (observed support) and `Provenance`.
  `KBNode` and `KBEdge` now `extends Provenance`, so nodes/edges can carry
  `sourceId` / `sourceRefs[]` / `evidence[]` alongside the still-required
  `NodeSource`. Deterministic, no timestamps; reuses the structured `ContentHash`.
- **Derivation contract** (#24) — new `src/derivation.ts` with `Derivation`
  (`mode` discriminating observed-from-source vs derived-from-inputs, plus
  `generator` and `inputs: SourceRef[]`) and the open `DerivationMode` union.
  `KBNode` and `KBEdge` gain an optional `derivation` field, enabling
  change-detection/recompute via input `contentHash` — no timestamps.

## [0.1.0] - Initial release

- Pure graph types (`KBNode` / `KBEdge` / `KBGraph` / `Cluster` / `Connection` /
  `NodeSource`), the JSON-LD envelope + `buildJsonLd`, the `KBConfig` contract,
  `kg://` identity helpers + the relation taxonomy, and the Source / GraphProvider
  / GraphStore / Representation interface seams.

[Unreleased]: https://github.com/anokye-labs/kbexplorer-core/compare/v0.6.0...HEAD
[0.6.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.6.0
[0.5.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.5.0
[0.4.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.4.0
[0.3.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.3.0
[0.2.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.2.0
[0.1.0]: https://github.com/anokye-labs/kbexplorer-core/releases/tag/v0.1.0
