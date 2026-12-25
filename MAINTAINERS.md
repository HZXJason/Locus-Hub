# Local review and release runbook

The public catalog uses `https://locuschart.com/hub/v1` and [catalog-v1.pub](catalog-v1.pub). Verify the public key through an independent trusted channel. The initial owner is HZXJason (GitHub ID 39218402). Use isolated staging with disposable keys for rehearsals. Production signing and private review stay outside the public repository. The editor inbox and delegated imports are disabled at launch.

## 1. Separate code from data

- Protect the default branch, workflows, schemas, release tools and dependency lock. Require maintainers to review changes to them separately. Require a successful **Review indicator data** check and a current base for contributions. Do not install dependencies, actions or Git hooks from contributor branches. Disable force pushes and review bypasses.
- Use a known, reviewed tools revision in a clean directory. Install locked dependencies with `npm ci --ignore-scripts --no-audit --no-fund`. Run `npm test`. The public content gate reads the PR head as Git blobs from a read-only job. It checks the exact commit and ignores candidate toolchains. Public checks receive no private engine code, deployment access or signing key.
- All variables below refer to directories or files outside this repository. Keep `$PRIVATE` accessible only to the reviewer. `$STAGE` contains just a fresh `indicators/<login>/<slug>/` tree of candidate data. Separate each reviewer decision from the untrusted package. `$DIST` is an isolated release mirror with the previous trusted release and its immutable assets.

## 2. Intake and independent review

The required check runs on all PRs to the default branch. A change outside the indicator tree alone produces no package report and needs a separate maintainer review. Mixed package and tooling changes fail. The local command below defaults to requiring a package.

For a direct PR, record the head SHA and GitHub-supplied login and numeric user ID. A trusted base checkout can reproduce the public check with locally available Git objects.

```sh
node tools/check-pr.mjs --root "$BASE_CHECKOUT" --base "$BASE_SHA" \
  --head "$PR_HEAD" --actor "$PR_LOGIN" --owner-id "$PR_ACCOUNT_ID"
```

For an editor export, `node tools/unpack.mjs --file "$EXPORT" --out "$STAGE"` writes into a new directory. An intake operator may instead place the validated candidate files in a fresh stage. The operator must verify control of the GitHub account using independent evidence and record the numeric account ID. Keep unauthenticated proposals pending. A receipt, submission UUID, author-provided URL, display name or a successful compilation proves no identity.

1. Run `node tools/validate.mjs --root "$STAGE" --json`. Compare ID, version and digest against the direct PR or intake record. Review upstream license grants, notices, authors, originality, screen content and source. Look for indirect advertising, personal information, misleading names, deceptive wording, future data and changes to established outputs. Automated text checks cannot establish these facts.
2. On an isolated reviewer, use the authorized compiler and bounded runtime on the same exact files. The report is private newline-delimited JSON with one passed row per package. Each row must match the [engine report schema](schemas/engine-report.schema.json). Recompute historical prefixes of 64, 96, 128 and 255 bars. Compare all outputs, including missing values, with the full history. Preview opening and final data on each of the 256 bars and compare the final preview and confirmed point with the historical close. These fixture checks cannot prove behavior on all markets. Keep reports on the trusted review channel. A schema validates structure only. Require all numerical checks to pass, inspect both themes and compare at least one independently computed value. A changed byte invalidates approval.
3. Prepare a private [review decision](schemas/reviews.schema.json) for each proposed release. Include the exact `id`, `version`, `digest`, verified `owner` and `ownerId`, named `reviewer`, boolean `featured`, `approved: true`, `rightsChecked: true` and the reference to the independent verification. Use `verifiedVia: "pull_request"` or `"verified_github"`. Keep proof and private details out of this repository. A declined decision must stay out of the release ledger.
4. Bind evidence to approved bytes. The joining tool treats the operator's review records and engine channel as trusted inputs. Accept neither as a proposed PR artifact.

```sh
node tools/approve.mjs --root "$STAGE" --engine "$PRIVATE/engine.ndjson" \
  --reviews "$PRIVATE/reviews.json" --out "$PRIVATE/approved.json"
```

The resulting [release ledger](schemas/approvals.schema.json) can be checked against the merged content. Each row authorizes exactly one version and one digest. Store this ledger and its evidence in protected, append-only operator records.

### Optional verified imports from the editor

A designated maintainer or service can carry an authenticated contribution through a PR. Keep this path disabled until an importer account and independent review key have been configured. Set the public repository variables `HUB_IMPORTER_ID` (numeric account ID as decimal text) and `HUB_REVIEW_PUBLIC_KEY` (reviewer Ed25519 SPKI PEM). The corresponding private key belongs on the independent reviewer, separate from catalog signing.

Create a branch containing only the reviewed package data. Limit an import to ten packages. Determine its exact commit SHA. Add the following options to the approval command before generating the new ledger.

```sh
--repository "$OWNER_REPO" --head "$PR_HEAD" --importer-id "$IMPORTER_ID" \
--import-key "$PRIVATE/review.pem" --statement "$PRIVATE/review-line.txt"
```

The statement is a public one-line signature over the exact repository, importer, commit, owners, versions and digests. Put only that line and a public summary in the designated account's PR body. Never include review evidence. The content check verifies the detached authorization and still validates each package. Changes to the branch require another approval. The standard author route remains restricted to the PR author's namespace. Both paths require merge review. The packaged bytes after merge must still match.

### Local rehearsal with provisional namespaces

Do not assign real ownership from sample names. For the isolated rehearsal, use only disposable signing keys, an empty distribution directory and an independently checked test set. Use one decision per exact package, `verifiedVia: "local_fixture"` and a distinct fictional numeric ID per namespace. The fixture marker must appear on all decisions in a batch. Mark `approved` and `rightsChecked` only for the local rehearsal after checking the test material. Include `--local-fixture` in both the approval and publication commands. A fixture ledger cannot issue an import statement. Destroy the disposable key and never distribute a client trusting it.

## 3. Publish after merge

Re-read the trusted merged content and compare the approved digests. Verify the last known catalog with an independently pinned key. If starting a new mirror, restore the verified release from the trusted archive first. A new empty mirror cannot prove the history of an existing channel.

Set `$NEXT` to a strictly greater positive integer for every change, including emergency reversals. Set `$UTC_DATE` to the actual publication date. The command uses PKCS8 PEM for the Ed25519 private key and SPKI PEM for the public key. Use a dedicated signing identity. Keep editor intake, PR review and catalog signing separately authorized.

```sh
node tools/publish.mjs --root "$MERGED_TREE" --out "$DIST" \
  --approvals "$PRIVATE/approved.json" --key "$PRIVATE/signing.pem" \
  --public-key "$PINNED_PUBLIC_KEY" --sequence "$NEXT" --date "$UTC_DATE" \
  --receipts "$PRIVATE/outbox.json" --web-url "$WEB_BASE" --repo-url "$REPO_BASE"
node tools/verify.mjs --out "$DIST" --public-key "$PINNED_PUBLIC_KEY" \
  --minimum-sequence "$NEXT"
```

The publisher rechecks the old signature and all assets, joins unchanged records, refuses mutations and foreign owners, and writes new immutable objects before atomically replacing `latest.json`. It does not perform a deployment. A deployment operator must stage objects, validate their retrieval and checksums, publish the higher signed pointer last, then verify retrieval through the normal distribution channel. Use a short conditional cache policy for the pointer and immutable caching for hashed objects. Never copy the review ledger, outbox, environment files, locks or keys into the public directory.

## 4. Feedback

A signed catalog drives the editor's acceptance view. The optional outbox maps the submission and digest to its installation instructions and stable share link. Outbox generation never sends a message.

For ordinary author PRs, a disabled-by-default action can post one bilingual acceptance comment after successful distribution. Configure `HUB_BASE` and `HUB_WEB` as fixed HTTPS distribution and site roots, `HUB_PUBLIC_KEY` as the trusted Ed25519 catalog public key in SPKI PEM and `HUB_NOTIFICATIONS` as `enabled` only after explicit authorization. A trusted post-deployment process then sends a `hub-published-v1` repository dispatch with `pr`, `sequence` and `digest` in `client_payload`. This repository contains no dispatch credentials.

The action verifies the signed pointer, active digest, merged PR, GitHub identity and exact merged package bytes before commenting. It suppresses a duplicate receipt marker. For verified imports the PR author is the importer, so rely on the signed catalog for author feedback. A failed comment never retracts a valid release. Retry an approved dispatch only after checking the existing comment.

## 5. Updates and incident response

- **New version.** Re-run all gates on the higher version. Existing users retain old versions. Reconfirm the owner and explain compatibility changes in both languages.
- **Featured or deprecated.** Use retained trusted ledger records for the affected versions. Change only `featured`, `status` and optional `replacement` after a new operator decision. Mark non-active releases unfeatured. The replacement must be another active ID.
- **Withdrawal.** Set `delisted` on **every** release that should leave discovery. The next older active version otherwise becomes current. Removing a directory from Git cannot erase or withdraw a reviewed release. A delisted package may still exist in archives and on installed devices.
- **Security revocation.** Set `revoked` for each affected release and preserve its digest and review evidence. Publish at a higher sequence and verify the block on a fresh client and one that already has the impacted release. A revoked coordinate cannot be reactivated. A corrected version goes through normal review. Offline clients can only learn about the block on their next successful refresh.
- **Rollback.** Delist or revoke the bad version and publish a higher sequence. The most recent remaining active version becomes current. Do not restore a stale pointer to clients.
- **Interrupted publication.** Confirm no live publisher holds `.publishing` before removing a stale lock in the isolated staging mirror. If a signed numbered head exists without the corresponding pointer update, rerun with identical evidence and sequence. For corrupt immutable objects, restore the exact archived bytes. Never replace an existing digest with new content. If only outbox generation failed after the pointer changed, verify the head and rebuild receipts from `receipts(verifyRelease(...), web, repo)`.
- **Key compromise.** Stop distribution, preserve evidence and inform the release owner through a private trusted channel. Establish client trust in a separately authenticated replacement key before resuming publication. No remotely supplied key can silently replace a client trust root.

## 6. Pre-publication checklist

Run `npm run preflight` before staging and `npm run preflight -- --tracked` from a clean audited candidate. These commands inspect the file list, text, executable modes, package bytes and likely credentials. They cannot establish rights, detect every secret or inspect earlier commits.

- [ ] Review the full Git history, branches, tags, remote URLs and exact staged file list in the independent repository. Confirm no unrelated project history, private source, developer notes, source maps, archives, keys, environment files or release outputs are present.
- [ ] Review text and every image manually for identifying information, private paths, hidden annotations and genuine market or portfolio data. Recheck regenerated digests and numeric reports.
- [ ] Confirm the GitHub namespace and immutable numeric owner ID for each author. Replace provisional profiles, support versions and all rehearsal credentials. Verify translations and stable detail links.
- [ ] Obtain license approval for Hub-specific work and independent permission for each submission. Resolve notices individually. Review the dependency lock and licenses. Do not extend the license to the application, engines, marks or unrelated code.
- [ ] Protect the default branch and workflow edits. Confirm no fork receives privileged credentials. Validate independent review and signing custody, synthetic PR rejection, signed intake, rollback and revocation locally before staging a real release.
- [ ] Enable private security reporting, safe distribution headers and bounded intake. Confirm the public key through a trusted channel and verify a fresh client against the actual delivery service before enabling notifications.
- [ ] Obtain explicit authorization for opening the repository, publication, deployment and external messages. Do not upload any fixture release or unapproved package.
