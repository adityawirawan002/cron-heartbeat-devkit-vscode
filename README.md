# Cron, Schedule & Heartbeat DevKit

Zero-dependency local **Cron, Schedule & Heartbeat workbench** for VS Code, Cursor, and Windsurf — parse 5-field & 6-field cron expressions, explain schedules in plain English, simulate next runs across IANA timezones, catch production cron footguns, export configs for 6 DevOps platforms, and optionally watch jobs with Dead Man's Switch heartbeats.

## Features

### 1. Parse & Next Runs (100% Free & Local)
- **Exact 5-Field, 6-Field (Seconds) & Macro Parser**: Supports `min hour dom month dow`, optional 6-field `sec min hour dom month dow`, macros (`@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight`, `@hourly`), ranges (`1-5`), steps (`*/15`, `1-30/5`), lists (`1,15`), month names (`JAN-DEC`), and weekday names (`SUN-SAT`, treating both `0` and `7` as Sunday).
- **Plain-English Explainer**: Instantly translates expressions like `30 2 * * 1-5` into `"At 02:30 UTC every Monday through Friday"` and explicitly surfaces standard cron DOM+DOW **OR** semantics.
- **Multi-Timezone Next-Run Simulator**: Computes exact upcoming UTC executions (handling leap years like Feb 29 and standard cron DOM/DOW OR rules) and formats every run in both **ISO UTC** and your chosen IANA timezone (`UTC`, `America/New_York`, `America/Los_Angeles`, `Europe/London`, `Europe/Berlin`, `Asia/Shanghai`, `Asia/Tokyo`, `Asia/Singapore`) with live relative countdowns (`in 14m`, `in 2h 10m`).
- **Production Footgun Linter**: Catches real-world schedule bugs before deployment:
  - `* * * * *` high-frequency overlap risk (~43,200 runs/month)
  - Both Day-of-Month and Day-of-Week restricted triggering **OR**, not **AND**
  - Impossible dates (Feb 30/31, Apr/Jun/Sep/Nov 31) and leap-day-only Feb 29
  - Day 31 silently skipping 5 months/year
  - Day-of-week `7` portability quirks across AWS EventBridge, Quartz, and BusyBox
  - 6-field seconds portability and GitHub Actions' 5-minute minimum cadence

### 2. Visual Builder (100% Free & Local)
- Interactively assemble 5-field or 6-field cron expressions using mode selectors (`Every`, `Step`, `Range`, `Specific`) and clickable weekday/month chips with live plain-English preview.

### 3. Multi-Platform Export (100% Free & Local)
- Generate copy-ready or insert-ready schedule configs for:
  - **GitHub Actions** workflow YAML
  - **Kubernetes** `batch/v1` `CronJob` YAML (`concurrencyPolicy: Forbid`)
  - **Cloudflare Workers** `wrangler.toml` (`[triggers]`)
  - **Linux `crontab`**
  - **systemd `.timer`** (`OnCalendar=...`, preserving cron OR semantics cleanly)
  - **Dead Man's Switch `curl` wrapper**

### 4. Heartbeat Watch (Optional Cloud Pro)
- Manage Dead Man's Switch heartbeats via [monitor.monis.dpdns.org](https://monitor.monis.dpdns.org) right from the sidebar using a `mcpw_...` Pro key (`globalState` storage): create/list/delete monitors and send one-click OK/Fail test pings to `/ping/:slug`.
- All local Cron parsing, simulation, linting, visual building, and platform export features remain 100% free, offline, and unobstructed.

## Commands & Editor Context Menu

- `Cron & Heartbeat DevKit: Open Sidebar` (`cronDevkit.open`)
- `Cron & Heartbeat DevKit: Explain Selected Cron Expression` (`cronDevkit.explainSelection`)
- `Cron & Heartbeat DevKit: Show Next Runs for Selection` (`cronDevkit.nextRunsSelection`)

Select any cron expression (even inside YAML like `- cron: '30 2 * * 1-5'`) and right-click in the editor to explain or simulate it immediately.

## Privacy & Security

- **Zero runtime npm dependencies** — built purely on Node.js standard libraries.
- **Offline by default** — Parse, Visual Builder, Linter, and Platform Export never send network requests.
- **Strict Webview CSP & `https://`-only URL Allowlist** — cryptographic per-render `nonce`, `default-src 'none'`, zero `unsafe-eval`, zero `innerHTML`, zero inline event handlers, and strict `https://`-only URL validation in both Webview and Extension Host.
- Network calls to `https://monitor.monis.dpdns.org` happen only when you explicitly use the optional **Heartbeat Watch** tab.

## Live Non-Custodial DeFi & MCP Companion Suite (Optional)

- **[Moni Watch Cloud Cron & MCP Heartbeat Monitor](https://monitor.monis.dpdns.org/)** — 10-min global checks, Slack/Discord/Webhook alerts, [Live Status Demo](https://monitor.monis.dpdns.org/status/moni-demo), and [Pro `mcpw_` upgrade](https://monitor.monis.dpdns.org/#pro)
- **[Moni DevTools Online Cron Evaluator](https://tools.monis.dpdns.org/cron-regex)** & **[Moni DevTools](https://tools.monis.dpdns.org/)** — Browser-based cron & regex workbench
- **[Moni Agent Ecosystem Hub](https://monis.dpdns.org/)** — Non-custodial developer & DeFi tool directory
- **[Sharp Terminal v2.4.0](https://sharp.monis.dpdns.org/)** — Live prediction market intelligence with [/perps](https://sharp.monis.dpdns.org/perps) (89 Polymarket Perps), [/copy-whales](https://sharp.monis.dpdns.org/copy-whales), and CLI `npx @moni73/sharp-poly-cli@1.4.0`
- **[MoniSwap Top-50 Solana Rug-Shield](https://swap.monis.dpdns.org/)** — Non-custodial Solana rug scanner & Jupiter Ultra V2 routing
- **[AgentRoute 40 Bridge Corridors (59 Chains)](https://route.monis.dpdns.org/)** — Multi-rail cross-chain bridge & swap routing
- **[DeFi AI-Agent Tool Playground (`@moni73/defi-agent-tools@1.3.1`)](https://adityawirawan002.github.io/defi-agent-tools/)** — Interactive MCP & CLI DeFi agent tools (`npx @moni73/defi-agent-tools@1.3.1`)
- **[7 Hugging Face Spaces + Open Dataset](https://huggingface.co/Moni73)** — Live interactive DeFi/MCP Spaces and open datasets

## License

MIT — see [LICENSE](LICENSE).
