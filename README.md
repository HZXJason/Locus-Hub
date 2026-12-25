# Locus Hub

[简体中文](README.zh-CN.md) · [Contribute](CONTRIBUTING.md) · [Formula guide](examples/FORMULAS.md) · [Package format](PROTOCOL.md) · [Security](SECURITY.md)

Locus Hub is a collection of inspectable chart indicators. Each folder contains a standalone Locus formula, bilingual instructions, a changelog and reproducible numerical examples. Open the formula and compare the live and confirmed outputs before using either in an alert.

[Browse all 11 indicators](https://locuschart.com/en/hub/) · [Signed catalog](https://locuschart.com/hub/v1/latest.json) · [Ed25519 public key](catalog-v1.pub)

The website and GitHub collection are live. View the source, compare synthetic charts and [contribute a pull request](CONTRIBUTING.md). Desktop integration will ship separately. The first catalog targets Hub-enabled clients starting at 0.4.6. Locus 0.4.5 has no Community panel or submission service.

## Explore the first collection

| Price chart | What to inspect |
| --- | --- |
| [Three-Horizon Alignment](indicators/hzxjason/horizon-stack/) | Three disjoint lookback windows and the previous bar's alignment |
| [Path Efficiency Channel](indicators/hzxjason/efficiency-channel/) | Directional progress versus total travel |
| [Previous-Close ATR Rails](indicators/hzxjason/atr-rails/) | Levels fixed before a new bar starts |
| [Prior Range Break](indicators/hzxjason/prior-range/) | The current close versus earlier highs and lows |
| [Price and Volume Watch](indicators/hzxjason/confluence-watch/) | Numeric conditions for the live and previous bar |
| [Confirmed and Live Minute Blocks](indicators/hzxjason/minute-blocks/) | Completed versus developing blocks on continuous one-minute bars |

| Lower pane | What to inspect |
| --- | --- |
| [Volume Surprise](indicators/hzxjason/volume-surprise/) | Volume compared with a preceding baseline |
| [Range Compression and Expansion](indicators/hzxjason/range-pulse/) | Short versus long true range |
| [Relative Strength Window](indicators/hzxjason/strength-window/) | RSI in the context of its recent range |
| [Two-Close Slope Regime](indicators/hzxjason/slope-regime/) | A normalized slope sustained across consecutive closes |
| [Participation Balance](indicators/hzxjason/participation-balance/) | Close location weighted by volume |

All previews and numerical samples use the [synthetic fixture](tools/wave.mjs). Each image demonstrates a calculation on invented prices. Incomplete candles can change. The studies do not submit orders or promise returns.

## Using a future Hub-enabled client

In a configured Locus client, open **Indicators → Community**, search by `author/slug`, inspect the source and choose a version. Catalog refreshes list reviewed changes. Installing another version leaves existing bindings intact. Duplicate an indicator to edit your own copy.

When the online inbox is available, open the formula editor and choose **Share to Locus Hub**. Examine the complete package before confirming transmission. You can also export an offline copy or [open a pull request](CONTRIBUTING.md). An exported package still needs submission. Match a published release by identity, version and exact package digest.

## Validate locally

Use Node.js 22.15 or later and a trusted copy of these tools.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run validate
node tools/wave.mjs
```

These commands check package data and generate the 256 synthetic bars. The review team separately compiles and runs formulas in an isolated environment. The [operator guide](MAINTAINERS.md) describes release authorization, signature verification, withdrawals and recovery.

## Scope

The [MIT License](LICENSE) covers the original Hub tools, documentation and 11 initial indicators by HZXJason. Later submissions keep their declared licenses and require independent rights clearance. The desktop application, formula runtime, charting technology, market data, third-party ports and branding are outside this project.
