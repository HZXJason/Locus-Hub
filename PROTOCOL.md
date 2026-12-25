# Hub package and publication protocol v1

This format has two separate data boundaries. A **package** contains author-proposed files. A **catalog** records the reviewed versions and operator decisions. Clients only discover installable content through the signed catalog.

## Live channel

The v1 distribution root is `https://locuschart.com/hub/v1`. Fetch [latest.json](https://locuschart.com/hub/v1/latest.json) and authenticate it using the independently pinned [catalog-v1.pub](catalog-v1.pub). The SHA-256 fingerprint of the SPKI DER public key is `142e94cd657f14a480af96fa966ed8108b1c7ccc5d42af6deae85c33dcd582ae`. Preserve the highest verified sequence locally. Client versions below 0.4.6 do not support this catalog.

## On disk

Each `indicators/<author>/<slug>/` folder contains five required files and one optional image. Names are case-sensitive. Each component matches `^[a-z][a-z0-9-]{0,38}$`. Use the lowercase GitHub login and avoid reserved device names. The login cannot have doubled or trailing hyphens. The directory, `manifest.id` and `author.github` must agree.

| File | Contract |
| --- | --- |
| [manifest.json](schemas/manifest.schema.json) | Schema 1, complete public fields only |
| indicator.locus | Pure, standalone Locus code |
| README.md | Bilingual use, assumptions, timing, limitations, authors and license |
| CHANGELOG.md | Versioned update and migration notes |
| [tests.json](schemas/tests.schema.json) | 1–128 checks with an exact output key, a zero-based bar 0–255, finite value and absolute tolerance 0–0.0001 |
| preview.png | Optional synthetic raster only. RGB/RGBA, 8-bit, non-interlaced, up to 1600 × 1000 and 512 KiB |

Each text file uses UTF-8 without BOM, LF and at most 32 KiB. No archives, symlinks, hard links, executable permissions, nested directories or additional files. Use plain Markdown headings, paragraphs, lists and inline code. Avoid HTML, embedded resources, URLs, link targets and numeric HTML entities. Keep only the canonical GitHub profile and original source in the dedicated manifest fields. PNG CRCs and bounded decoded scanlines are verified. Remove textual metadata and profiles.

## Manifest

See [a complete example](indicators/hzxjason/atr-rails/manifest.json). Schemas use JSON Schema 2020-12. Load the bundled schemas by their `$id` values. Unknown fields and duplicate JSON keys fail validation.

- `id` identifies a project. `version` identifies one release and increases as stable SemVer with three components of at most nine digits. A released coordinate cannot change. `submissionId` is a fresh lowercase UUID v4 for each proposed release. It correlates feedback. Ownership requires an independent GitHub identity check.
- `name`, `summary`, `usage` and `changes` require both `en` and `zh`. Their limits in code points per language are 80, 320, 4000 and 1000 respectively. `author` identifies a public display name, login and canonical profile. `contributors` lists additional credited names.
- `origin` is `original` or `derivative`. For a derivative supply a canonical public HTTPS `sourceUrl`, upstream notices and evidence of explicit redistribution terms. Avoid URL credentials, queries, redirects and trackers. `rights: true` is the author's declaration. Reviewers must verify it. V1 supports MIT, Apache-2.0 and BSD-3-Clause declarations subject to a review of each contribution.
- `category` uses one of `trend oscillator volume volatility structure mtf orderflow smc chan other`. Supply 1–12 tags. `type` is `indicator`, `language` is `1`, `placement` is `MAIN` or `SUB_PANE`, `dependencies` is empty, `capabilities` is `["series"]`. `minClient` names the actual minimum compatible stable release.
- Project `params` to `key, defaultValue` and `outputs` to `key, plotType, defaultColor, lineWidth` in compiler order. Do not round or guess values. See the [authoring guide](examples/FORMULAS.md) for style, timing and input limits. `updated` is an ISO UTC calendar date. `sourceSha256` and `previewSha256` cover the exact source and PNG bytes respectively. Set `previewSha256` to null for an absent image.
- The editor export is one JSON object with only the `files` field, a map of bare filenames to exact strings. PNG is canonical standard base64 without a data URL prefix. Remote intake receipts are private and stay outside the package.

## Hashes and distribution

SHA-256 values are lowercase hexadecimal strings. Sort bare filenames lexically by ASCII ascending. Hash each file's raw bytes and form an array of `[filename, hash]` pairs in this order. The package `digest` is SHA-256 of the UTF-8 compact JSON array, without whitespace or final newline. The manifest participates in this digest. Every text byte, including the final LF, matters. The runtime's own calculation hash and each user's local installation identity are separate.

| Resource | Meaning |
| --- | --- |
| `packages/<id>/<version>/<digest>/<filename>` | Immutable package bytes |
| `catalogs/<catalogSha256>.json` | [Reviewed catalog](schemas/catalog.schema.json) with all version history |
| `releases/<sequence>.json` | Immutable signed pointer reservation for recovery |
| `latest.json` | [Signed current pointer](schemas/latest.schema.json), switched last |
| `/hub/<id>/` | Stable public detail route on the configured website |

The signed payload consists of the ASCII bytes `locus-hub-v1`, LF, decimal `sequence`, LF, and `catalogSha256`. There is no final LF. `signature` is a standard base64 Ed25519 signature. Pin the dedicated public key separately from the content host. Reject invalid signatures, older sequences and a different catalog at the same sequence. Verify the raw catalog hash before parsing it. Catalog bytes include the final LF. Check the sequence again, verify each loaded asset and keep the previous trusted snapshot on failure.

The reviewed catalog uses `{schema, sequence, items}`. Each item contains the manifest plus `ownerId` (stable numeric GitHub user ID encoded as a string), `featured`, `status`, `replacement`, `firstPublished`, `digest` and `history`. Entries in history use the same fields except `history`, in descending SemVer order. The current item is the newest active release, otherwise the newest deprecated release, otherwise the highest withdrawn version. History can contain a newer revoked or delisted version. Enforce one numeric owner per namespace across the full history. An author rename or transfer requires separately reviewed migration. V1 accepts up to 25,000 total versions in 48 MiB.

Only `active` items are discoverable. `deprecated` marks a compatibility transition. `delisted` withdraws an item from discovery while preserving local copies. `revoked` is a permanent security block for the exact version. Keep revocations and immutable history in every new catalog. Optionally point `replacement` at another active ID. New installations and upgrades always require an explicit choice. A higher sequence can restore a safe earlier version as current without mutating historical coordinates.
