# Changelog

All notable changes to **Cron, Schedule & Heartbeat DevKit** will be documented in this file.

## [1.0.0] - 2026-12-15

### Added
- Zero-dependency 5-field, 6-field (seconds), and `@macro` cron parser (`parseCron`) with strict field-level validation, named months (`JAN-DEC`), and named weekdays (`SUN-SAT`, `0`/`7` Sunday).
- Plain-English cron translator (`explainCron`) supporting ranges, steps, lists, and explicit DOM+DOW OR phrasing.
- Calendar-accurate multi-timezone next-run simulator (`getNextRuns`) covering 8 IANA timezones, ISO UTC timestamps, leap years (Feb 29), DOM/DOW OR semantics, and relative countdowns.
- Production footgun linter (`lintCron`) detecting high-frequency `* * * * *`, DOM+DOW OR traps, Feb 29/30/31 & day-31 skips, `7` Sunday portability, and 6-field/GitHub Actions limits.
- Multi-platform snippet exporter (`exportPlatformSnippets`) for GitHub Actions YAML, Kubernetes CronJob YAML, Cloudflare Workers `wrangler.toml`, Linux `crontab`, systemd `.timer`, and Dead Man's Switch `curl` wrapper.
- Theme-adaptive VS Code sidebar with strict cryptographic `nonce` CSP and 4 clean tabs (`Parse & Next Runs`, `Visual Builder`, `Platform Export`, and optional `Heartbeat Watch` Pro tab for `https://monitor.monis.dpdns.org`).
- Editor context menu commands to explain or simulate any selected cron expression directly from YAML, TOML, crontab, or source files.
