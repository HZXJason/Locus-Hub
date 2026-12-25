# Share a Locus indicator

[简体中文](CONTRIBUTING.zh-CN.md) · [Authoring guide](examples/FORMULAS.md) · [Schema](schemas/manifest.schema.json)

## Before sharing

Use your own work or obtain explicit permission to redistribute the formula, translations, notes and artwork under the selected terms. Public visibility and AI-assisted translation do not establish permission. An upstream port needs a canonical HTTPS source, original attribution, compatible redistribution rights and any required notices. Ask for a rights review before submission when uncertain. Never use a trading account screenshot, proprietary input data or a third-party logo as a preview.

Protocol v1 accepts MIT, Apache-2.0 and BSD-3-Clause for indicator packages. Check the original terms and retain required notices. If upstream terms do not permit one of these licenses, stop and ask for a rights review. Do not relabel the work.

**Use [the fork workflow](#from-a-fork) today.**

## Export from Locus 0.4.6

1. Open **Share to Locus Hub** and review the current source. Use the exact lowercase GitHub login and a permanent lowercase slug. Supply an author display name, both languages, category, tags, license and release notes.
2. Run the local checks. Check at least one numerical result independently. Include the optional synthetic preview only if it represents the calculation clearly.
3. Inspect each file and all source comments. Remove credentials, local paths, personal information, promotions and unrelated links.
4. Choose **Export package** to save a local `.hub.json` file. The editor needs no password or access token. Follow the steps below to unpack, review and submit a pull request. Exporting alone does not start a review. Keep the full package out of public issues.

The proof of identity is separate from the public submission UUID. Someone else who knows the UUID cannot claim your namespace. If a submission needs changes, fix the reported fields, review the new bytes and generate a fresh UUID. Keep the same proposed version until a version has actually been released.

## From a fork

Work on a branch based on the current default branch. Change only `indicators/<your-login>/<slug>/`. Commit only package files. A submission PR may contain at most ten packages under your login. Keep tooling proposals separate. Rebase if the base changes.

A complete example lives in [Previous-Close ATR Rails](indicators/hzxjason/atr-rails/). Read the [package protocol](PROTOCOL.md) before writing your manifest. An editor export can be unpacked offline into a **new** directory.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node tools/unpack.mjs --file submission.json --out candidate
node tools/validate.mjs --root candidate --json
```

Review the new files. Copy just the indicator folder to your branch. Remove the staging files from the branch before opening the PR. Use exact LF text and check staged file paths and modes.

```sh
npm test
npm run validate
git diff --cached --stat
git diff --cached --check
```

Use the pull request form to describe the calculation, edge cases, license evidence and rendering. Do not supply executables, CI configuration, dependencies, review results or keys. Automated checks read package data from Git without executing your branch. The second review runs the real formula against synthetic inputs. A positive static result alone does not authorize publication.

## Updating, copying and retiring

- Keep the existing ID and authenticated owner. Choose a higher stable `major.minor.patch` version and new UUID. Change `updated` and both `changes` texts, add changelog notes and regenerate tests and hashes. Reuse existing output keys for unchanged meanings.
- Bump the major version for incompatible meanings, removed outputs, changed parameter types or ranges, or changed placement. Explain affected charts and alerts. Existing users select when to install another version.
- A derivative by another author needs a new ID, provenance, explicit rights and a meaningful change. Exact source duplicates under different IDs are refused.
- Request deprecation or removal through the issue form. For a security problem, follow [SECURITY.md](SECURITY.md). Preserve the old release so existing installations and incident history remain traceable.
