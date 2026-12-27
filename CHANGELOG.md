# Changelog

All notable changes to **Cron, Schedule & Heartbeat DevKit** will be documented in this file.

## [1.1.4] - 2026-12-27

### Security
- Hardened external browser link handling to strict `https://`-only (`isSafeExternalUrl` / `sanitizeExternalUrl`) in both Webview and Extension Host (`vscode.env.openExternal`), strictly rejecting `http:`, `javascript:`, `data:`, `file:`, and malformed URLs without unhandled rejections.

### Added
- Exported pure deep-link helpers `buildHeartbeatCheckoutUrl` and `buildConversionLinks` in `src/core.js`.
- Wired verified HTTP-200 1-click sidebar links for Moni Watch Cloud (`https://monitor.monis.dpdns.org/`), Pro `mcpw_` Upgrade (`https://monitor.monis.dpdns.org/#pro`), Live Status Demo (`https://monitor.monis.dpdns.org/status/moni-demo`), Online Cron Expression Evaluator (`https://tools.monis.dpdns.org/cron-regex`), Moni DevTools (`https://tools.monis.dpdns.org/`), and Moni Agent Ecosystem Hub (`https://monis.dpdns.org/`), and synced `@moni73/defi-agent-tools@1.3.1`.

## [1.1.3] - 2026-12-25

### Added
- Synced sidebar companion footer, link registry, and README with the live non-custodial DeFi & MCP suite: **Sharp Terminal v2.4.0** (`https://sharp.monis.dpdns.org/`, `/perps` 89 Polymarket Perps, `/copy-whales`, `npx @moni73/sharp-poly-cli@1.4.0`), **MoniSwap Top-50 Solana Rug-Shield** (`https://swap.monis.dpdns.org/`), **AgentRoute 40 Bridge Corridors (59 Chains)** (`https://route.monis.dpdns.org/`), **DeFi AI-Agent Tool Playground** (`@moni73/defi-agent-tools@1.2.0` at `https://adityawirawan002.github.io/defi-agent-tools/`), and **7 Hugging Face Spaces + Open Dataset** (`https://huggingface.co/Moni73`).

## [1.1.2] - 2026-12-16

### Added
- Added a 1-click **Pay Exact USDC in Browser Wallet →** handoff button inside the Pro quote panel, opening `monitor.monis.dpdns.org` with the exact chain, micro-USDC amount, receiver, plan, and intent for MetaMask/Rabby/Coinbase Wallet payment.

## [1.1.1] - 2026-12-15

### Added
- Added **Arbitrum One Native USDC** (`arbitrum`) as a 3rd payment rail alongside Base and Solana in the in-IDE 2-step Pro Checkout panel.
- Added live **`GET /api/pro/status`** key health badge (`Pro Active: <plan> (<chain>) — <daysRemaining>d left`) inside the optional **Heartbeat Watch** tab on hydrate, key save, refresh, and activation.
- Free local tabs remain 100% untouched and unobstructed.

## [1.1.0] - 2026-12-15

### Added
- **In-IDE Native 2-Step Pro USDC Checkout** inside the optional **Heartbeat Watch** tab (`$2/7d`, `$5/30d`, or `$12/90d` Base/Solana USDC) — generate an exact 6-decimal bound quote, persist the pending checkout across VS Code restarts, verify your on-chain `txHash`, auto-save your `mcpw_...` key, and immediately sync active heartbeats without leaving the IDE.
- Hardened Webview CSP to strict per-render cryptographic `nonce` for both styles and scripts (`style-src 'nonce-...'`, `script-src 'nonce-...'`) with zero inline `style=` attributes.
- Kept all 3 free local tabs (`Parse & Next Runs`, `Visual Builder`, `Platform Export`) 100% untouched and unobstructed.

## [1.0.0] - 2026-12-15

### Added
- Zero-dependency 5-field, 6-field (seconds), and `@macro` cron parser (`parseCron`) with strict field-level validation, named months (`JAN-DEC`), and named weekdays (`SUN-SAT`, `0`/`7` Sunday).
- Plain-English cron translator (`explainCron`) supporting ranges, steps, lists, and explicit DOM+DOW OR phrasing.
- Calendar-accurate multi-timezone next-run simulator (`getNextRuns`) covering 8 IANA timezones, ISO UTC timestamps, leap years (Feb 29), DOM/DOW OR semantics, and relative countdowns.
- Production footgun linter (`lintCron`) detecting high-frequency `* * * * *`, DOM+DOW OR traps, Feb 29/30/31 & day-31 skips, `7` Sunday portability, and 6-field/GitHub Actions limits.
- Multi-platform snippet exporter (`exportPlatformSnippets`) for GitHub Actions YAML, Kubernetes CronJob YAML, Cloudflare Workers `wrangler.toml`, Linux `crontab`, systemd `.timer`, and Dead Man's Switch `curl` wrapper.
- Theme-adaptive VS Code sidebar with strict cryptographic `nonce` CSP and 4 clean tabs (`Parse & Next Runs`, `Visual Builder`, `Platform Export`, and optional `Heartbeat Watch` Pro tab for `https://monitor.monis.dpdns.org`).
- Editor context menu commands to explain or simulate any selected cron expression directly from YAML, TOML, crontab, or source files.
