"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const {
  HEARTBEAT_BASE_URL,
  HEARTBEAT_PRO_URL,
  SUPPORTED_TIMEZONES,
  CRON_MACROS,
  extractCronFromSelection,
  parseCron,
  explainCron,
  getNextRuns,
  estimateIntervalSeconds,
  lintCron,
  exportPlatformSnippets,
  validateProApiKey,
  validateHttpsUrl,
  listHeartbeats,
  createHeartbeat,
  deleteHeartbeat,
  sendTestPing,
  createProCheckout,
  activateProCheckout,
  getProStatus
} = require("../src/core");
const { renderWebviewHtml } = require("../src/webview");

test("parseCron parses standard 5-field expressions with ranges, steps, and lists", () => {
  const p1 = parseCron("*/15 * * * *");
  assert.equal(p1.hasSeconds, false);
  assert.deepEqual(p1.fields.minute.values, [0, 15, 30, 45]);
  assert.equal(p1.fields.hour.values.length, 24);
  assert.equal(p1.usesOrSemantics, false);

  const p2 = parseCron("1-30/5 2,14 1,15 * 1-5");
  assert.deepEqual(p2.fields.minute.values, [1, 6, 11, 16, 21, 26]);
  assert.deepEqual(p2.fields.hour.values, [2, 14]);
  assert.deepEqual(p2.fields.dom.values, [1, 15]);
  assert.deepEqual(p2.fields.dow.values, [1, 2, 3, 4, 5]);
  assert.equal(p2.usesOrSemantics, true);

  const p3 = parseCron("10/20 0 * * *");
  assert.deepEqual(p3.fields.minute.values, [10, 30, 50]);
});

test("parseCron parses 6-field cron expressions with seconds", () => {
  const p = parseCron("*/20 5,35 9-11 * * MON-FRI");
  assert.equal(p.hasSeconds, true);
  assert.deepEqual(p.fields.second.values, [0, 20, 40]);
  assert.deepEqual(p.fields.minute.values, [5, 35]);
  assert.deepEqual(p.fields.hour.values, [9, 10, 11]);
  assert.deepEqual(p.fields.dow.values, [1, 2, 3, 4, 5]);
  assert.equal(p.fiveField, "5,35 9-11 * * MON-FRI");
});

test("parseCron supports all standard @macros case-insensitively", () => {
  for (const [macro, expectedCanonical] of Object.entries(CRON_MACROS)) {
    const p = parseCron(macro.toUpperCase());
    assert.equal(p.macro, macro);
    assert.equal(p.canonical, expectedCanonical);
    assert.equal(p.hasSeconds, false);
  }
  assert.throws(() => parseCron("@reboot"), /Unknown cron macro/);
});

test("parseCron supports named months (JAN-DEC) and weekdays (SUN-SAT, 0 and 7 as Sunday)", () => {
  const p = parseCron("0 8 * JAN,APR,JUL,OCT SUN");
  assert.deepEqual(p.fields.month.values, [1, 4, 7, 10]);
  assert.deepEqual(p.fields.dow.values, [0]);
  assert.equal(p.hasDowSeven, false);

  const pRange = parseCron("0 8 * MAR-JUN FRI-SUN");
  assert.deepEqual(pRange.fields.month.values, [3, 4, 5, 6]);
  assert.deepEqual(pRange.fields.dow.values, [0, 5, 6]);

  const pSeven = parseCron("0 0 * * 7");
  assert.deepEqual(pSeven.fields.dow.values, [0]);
  assert.equal(pSeven.hasDowSeven, true);

  const pRangeSeven = parseCron("0 0 * * 5-7");
  assert.deepEqual(pRangeSeven.fields.dow.values, [0, 5, 6]);
  assert.equal(pRangeSeven.hasDowSeven, true);
});

test("parseCron rejects malformed expressions with field-specific errors", () => {
  assert.throws(() => parseCron(""), /cannot be empty/);
  assert.throws(() => parseCron("* * * *"), /Expected 5 fields/);
  assert.throws(() => parseCron("* * * * * * *"), /Expected 5 fields/);
  assert.throws(() => parseCron("60 * * * *"), /minute field/);
  assert.throws(() => parseCron("* 24 * * *"), /hour field/);
  assert.throws(() => parseCron("* * 0 * *"), /day-of-month field/);
  assert.throws(() => parseCron("* * 32 * *"), /day-of-month field/);
  assert.throws(() => parseCron("* * * 13 *"), /month field/);
  assert.throws(() => parseCron("* * * * 8"), /day-of-week field/);
  assert.throws(() => parseCron("*/0 * * * *"), /Invalid step/);
  assert.throws(() => parseCron("10-5 * * * *"), /greater than end/);
  assert.throws(() => parseCron("1,,2 * * * *"), /Empty list entry/);
  assert.throws(() => parseCron("* * * FOO *"), /Invalid token/);
});

test("explainCron produces crisp plain-English descriptions", () => {
  assert.equal(explainCron("* * * * *"), "Every minute");
  assert.equal(explainCron("*/15 * * * *"), "Every 15 minutes");
  assert.equal(explainCron("30 2 * * 1-5"), "At 02:30 UTC every Monday through Friday");
  assert.equal(explainCron("0 0 1 * *"), "At 00:00 UTC on day 1 of every month");
  assert.equal(explainCron("@daily"), "At 00:00 UTC every day");
  assert.equal(explainCron("@hourly"), "Every hour at :00");
  assert.equal(explainCron("*/30 * * * * *"), "Every 30 seconds");
  assert.equal(explainCron("0 9 15 * 1"), "At 09:00 UTC on day 15 of every month or every Monday");
});

test("getNextRuns computes exact next N runs for 5-field and 6-field expressions", () => {
  const res5 = getNextRuns("*/15 * * * *", {
    count: 4,
    fromDate: "2026-12-15T08:05:20Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    res5.runs.map((r) => r.isoUtc),
    [
      "2026-12-15T08:15:00.000Z",
      "2026-12-15T08:30:00.000Z",
      "2026-12-15T08:45:00.000Z",
      "2026-12-15T09:00:00.000Z"
    ]
  );
  assert.equal(res5.runs[0].relative, "in 9m");

  const resHours = getNextRuns("30 10 * * *", {
    count: 1,
    fromDate: "2026-12-15T08:20:00Z",
    timeZone: "UTC"
  });
  assert.equal(resHours.runs[0].relative, "in 2h 10m");

  const res6 = getNextRuns("*/20 * * * * *", {
    count: 3,
    fromDate: "2026-12-15T08:00:05Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    res6.runs.map((r) => r.isoUtc),
    [
      "2026-12-15T08:00:20.000Z",
      "2026-12-15T08:00:40.000Z",
      "2026-12-15T08:01:00.000Z"
    ]
  );
  assert.equal(res6.runs[0].relative, "in 15s");
});

test("getNextRuns honors standard cron DOM + DOW OR semantics", () => {
  // Dec 2026: Mon Dec 14, Tue Dec 15 (DOM=15), Mon Dec 21, Mon Dec 28
  const res = getNextRuns("0 9 15 * 1", {
    count: 4,
    fromDate: "2026-12-13T12:00:00Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    res.runs.map((r) => r.isoUtc),
    [
      "2026-12-14T09:00:00.000Z",
      "2026-12-15T09:00:00.000Z",
      "2026-12-21T09:00:00.000Z",
      "2026-12-28T09:00:00.000Z"
    ]
  );
});

test("getNextRuns handles leap year Feb 29, non-leap century 2100, month lengths, and impossible dates", () => {
  const leap = getNextRuns("0 0 29 2 *", {
    count: 3,
    fromDate: "2026-01-01T00:00:00Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    leap.runs.map((r) => r.isoUtc),
    [
      "2028-02-29T00:00:00.000Z",
      "2032-02-29T00:00:00.000Z",
      "2036-02-29T00:00:00.000Z"
    ]
  );

  // Century non-leap year 2100 must be skipped
  const century = getNextRuns("0 0 29 2 *", {
    count: 2,
    fromDate: "2095-01-01T00:00:00Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    century.runs.map((r) => r.isoUtc),
    [
      "2096-02-29T00:00:00.000Z",
      "2104-02-29T00:00:00.000Z"
    ]
  );

  // Day 31 skips Feb, Apr, Jun, Sep, Nov
  const d31 = getNextRuns("0 0 31 * *", {
    count: 7,
    fromDate: "2026-01-01T00:00:00Z",
    timeZone: "UTC"
  });
  assert.deepEqual(
    d31.runs.map((r) => r.isoUtc.slice(0, 10)),
    [
      "2026-01-31",
      "2026-03-31",
      "2026-05-31",
      "2026-07-31",
      "2026-08-31",
      "2026-10-31",
      "2026-12-31"
    ]
  );

  // Impossible Feb 30 terminates cleanly
  const imp = getNextRuns("0 0 30 2 *", {
    count: 5,
    fromDate: "2026-01-01T00:00:00Z",
    timeZone: "UTC"
  });
  assert.equal(imp.impossible, true);
  assert.equal(imp.runs.length, 0);
  assert.match(imp.note, /No matching calendar dates/);
});

test("getNextRuns formats accurately across all 8 supported IANA timezones", () => {
  assert.deepEqual(SUPPORTED_TIMEZONES, [
    "UTC",
    "America/New_York",
    "America/Los_Angeles",
    "Europe/London",
    "Europe/Berlin",
    "Asia/Shanghai",
    "Asia/Tokyo",
    "Asia/Singapore"
  ]);

  for (const tz of SUPPORTED_TIMEZONES) {
    const res = getNextRuns("0 0 * * *", {
      count: 1,
      fromDate: "2026-12-14T23:00:00Z",
      timeZone: tz
    });
    assert.equal(res.runs.length, 1);
    assert.equal(res.runs[0].isoUtc, "2026-12-15T00:00:00.000Z");
    assert.ok(!res.runs[0].formatted.includes(" 24:"), `hourCycle h23 must not produce 24:xx in ${tz}`);
  }

  const ny = getNextRuns("0 0 * * *", {
    count: 1,
    fromDate: "2026-12-14T23:00:00Z",
    timeZone: "America/New_York"
  });
  assert.ok(ny.runs[0].formatted.includes("2026-12-14 19:00:00"));

  const tokyo = getNextRuns("0 0 * * *", {
    count: 1,
    fromDate: "2026-12-14T23:00:00Z",
    timeZone: "Asia/Tokyo"
  });
  assert.ok(tokyo.runs[0].formatted.includes("2026-12-15 09:00:00"));

  assert.throws(() => getNextRuns("0 0 * * *", { timeZone: "Mars/Olympus" }), /Unsupported IANA timeZone/);
});

test("lintCron catches all key production footguns and clears clean schedules", () => {
  const clean = lintCron("30 2 * * 1-5");
  assert.equal(clean.warningCount, 0);

  const everyMin = lintCron("* * * * *");
  assert.ok(everyMin.warnings.some((w) => w.code === "EVERY_MINUTE_HIGH_FREQ"));
  assert.ok(everyMin.warnings.some((w) => w.code === "GITHUB_ACTIONS_MIN_INTERVAL"));

  const everySec = lintCron("* * * * * *");
  assert.ok(everySec.warnings.some((w) => w.code === "EVERY_SECOND_HIGH_FREQ"));
  assert.ok(everySec.warnings.some((w) => w.code === "SIX_FIELD_PORTABILITY"));

  const orTrap = lintCron("0 9 15 * 1");
  assert.ok(orTrap.warnings.some((w) => w.code === "DOM_DOW_OR_SEMANTICS"));

  const feb29 = lintCron("0 0 29 2 *");
  assert.ok(feb29.warnings.some((w) => w.code === "LEAP_DAY_ONLY"));

  const feb30 = lintCron("0 0 30 2 *");
  assert.ok(feb30.warnings.some((w) => w.code === "IMPOSSIBLE_CALENDAR_DATE" && w.severity === "error"));

  const feb31 = lintCron("0 0 31 2 *");
  assert.ok(feb31.warnings.some((w) => w.code === "IMPOSSIBLE_CALENDAR_DATE"));

  const day31 = lintCron("0 0 31 * *");
  assert.ok(day31.warnings.some((w) => w.code === "DAY_31_SKIPS_MONTHS" && w.title.includes("5 months")));

  const dow7 = lintCron("0 0 * * 7");
  assert.ok(dow7.warnings.some((w) => w.code === "DOW_SEVEN_PORTABILITY"));
});

test("exportPlatformSnippets produces all 6 platform configs cleanly", () => {
  const exp = exportPlatformSnippets("30 2 * * 1-5", "Nightly DB Backup");
  assert.equal(exp.platforms.length, 6);
  assert.equal(exp.slug, "nightly-db-backup");

  assert.ok(exp.byId.githubActions.snippet.includes("cron: '30 2 * * 1-5'"));
  assert.ok(exp.byId.githubActions.snippet.includes("workflow_dispatch:"));

  assert.ok(exp.byId.kubernetes.snippet.includes("kind: CronJob"));
  assert.ok(exp.byId.kubernetes.snippet.includes('schedule: "30 2 * * 1-5"'));
  assert.ok(exp.byId.kubernetes.snippet.includes("concurrencyPolicy: Forbid"));

  assert.ok(exp.byId.cloudflareWorkers.snippet.includes("[triggers]"));
  assert.ok(exp.byId.cloudflareWorkers.snippet.includes('crons = ["30 2 * * 1-5"]'));

  assert.ok(exp.byId.crontab.snippet.includes("30 2 * * 1-5 /usr/local/bin/nightly-db-backup.sh"));

  assert.ok(exp.byId.systemd.snippet.includes("[Timer]"));
  assert.ok(exp.byId.systemd.snippet.includes("OnCalendar=Mon,Tue,Wed,Thu,Fri *-*-* 2:30:00"));

  assert.ok(exp.byId.deadManSwitch.snippet.includes("https://monitor.monis.dpdns.org/ping/nightly-db-backup"));
  assert.ok(exp.byId.deadManSwitch.snippet.includes("curl -fsS -m 10 --retry 3"));

  // DOM + DOW OR emits two OnCalendar lines for systemd to preserve OR semantics
  const orExp = exportPlatformSnippets("0 9 15 * 1", "Midmonth Audit");
  const onCalCount = (orExp.byId.systemd.snippet.match(/^OnCalendar=/gm) || []).length;
  assert.equal(onCalCount, 2);
});

test("extractCronFromSelection strips YAML/TOML prefixes and quotes cleanly", () => {
  assert.equal(extractCronFromSelection("- cron: '30 2 * * 1-5'"), "30 2 * * 1-5");
  assert.equal(extractCronFromSelection('schedule: "*/15 * * * *"'), "*/15 * * * *");
  assert.equal(extractCronFromSelection('crons = ["0 0 * * *"]'), "0 0 * * *");
  assert.equal(extractCronFromSelection("  @weekly  "), "@weekly");
});

test("estimateIntervalSeconds computes accurate cadence", () => {
  assert.equal(estimateIntervalSeconds("*/15 * * * *"), 900);
  assert.equal(estimateIntervalSeconds("0 * * * *"), 3600);
  assert.equal(estimateIntervalSeconds("*/30 * * * * *"), 30);
});

test("Cloud Heartbeat Monitor client calls monitor.monis.dpdns.org endpoints with proper auth & validation", async () => {
  assert.equal(HEARTBEAT_BASE_URL, "https://monitor.monis.dpdns.org");
  assert.equal(HEARTBEAT_PRO_URL, "https://monitor.monis.dpdns.org/#pro");

  const apiKey = "mcpw_test_heartbeat_key_123456";
  assert.equal(validateProApiKey(`  ${apiKey}  `), apiKey);
  assert.throws(() => validateProApiKey("bad_key"), /must start with 'mcpw_'/);
  assert.equal(
    validateHttpsUrl("https://monitor.monis.dpdns.org/?payChain=base&payMicros=5003456&payTo=0xabc&payPlan=30d"),
    "https://monitor.monis.dpdns.org/?payChain=base&payMicros=5003456&payTo=0xabc&payPlan=30d"
  );

  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (url.endsWith("/api/heartbeats") && init.method === "GET") {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ heartbeats: [{ id: "hb_1", slug: "nightly-db", name: "Nightly DB", status: "up" }] })
      };
    }
    if (url.endsWith("/api/heartbeats") && init.method === "POST") {
      return {
        ok: true,
        status: 201,
        text: async () => JSON.stringify({ id: "hb_2", slug: "hourly-sync", pingUrl: "https://monitor.monis.dpdns.org/ping/hourly-sync" })
      };
    }
    if (url.endsWith("/api/heartbeats/hb_2") && init.method === "DELETE") {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ deleted: true, id: "hb_2" })
      };
    }
    if (url.endsWith("/ping/hourly-sync") && init.method === "POST") {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, slug: "hourly-sync", status: "up" })
      };
    }
    return {
      ok: false,
      status: 403,
      text: async () => JSON.stringify({ error: { message: "Expired Pro API key" } })
    };
  };

  const list = await listHeartbeats(apiKey, { fetchImpl: mockFetch });
  assert.equal(list.heartbeats.length, 1);
  assert.equal(calls[0].url, "https://monitor.monis.dpdns.org/api/heartbeats");
  assert.equal(calls[0].headers.Authorization, `Bearer ${apiKey}`);

  const created = await createHeartbeat(
    apiKey,
    { name: "Hourly Sync", cronExpression: "0 * * * *", webhookUrl: "https://hooks.example.com/alert" },
    { fetchImpl: mockFetch }
  );
  assert.equal(created.id, "hb_2");
  assert.equal(calls[1].method, "POST");
  assert.equal(calls[1].body.expectedIntervalSec, 3600);
  assert.equal(calls[1].body.gracePeriodSec, 300);
  assert.equal(calls[1].body.webhookUrl, "https://hooks.example.com/alert");

  await assert.rejects(
    () => createHeartbeat(apiKey, { name: "Bad Webhook", webhookUrl: "http://insecure.local" }, { fetchImpl: mockFetch }),
    /must use https:\/\//
  );

  const del = await deleteHeartbeat(apiKey, "hb_2", { fetchImpl: mockFetch });
  assert.equal(del.deleted, true);
  assert.equal(calls[2].url, "https://monitor.monis.dpdns.org/api/heartbeats/hb_2");
  assert.equal(calls[2].method, "DELETE");

  const ping = await sendTestPing("hourly-sync", { fetchImpl: mockFetch });
  assert.equal(ping.ok, true);
  assert.equal(ping.status, 200);
  assert.equal(ping.pingUrl, "https://monitor.monis.dpdns.org/ping/hourly-sync");
  assert.equal(calls[3].method, "POST");

  // Non-OK HTTP errors propagate clean message
  await assert.rejects(
    () => sendTestPing("unknown-slug", { fetchImpl: mockFetch }),
    /Expired Pro API key/
  );
});

test("renderWebviewHtml enforces strict cryptographic nonce CSP, zero unsafe DOM/eval/inline handlers, and clean 4-tab UX", () => {
  const html1 = renderWebviewHtml({ cspSource: "vscode-webview://unit-test" });
  const html2 = renderWebviewHtml({ cspSource: "vscode-webview://unit-test" });

  const cspMatch1 = html1.match(/script-src 'nonce-([A-Za-z0-9+/=]+)'/);
  const cspMatch2 = html2.match(/script-src 'nonce-([A-Za-z0-9+/=]+)'/);
  assert.ok(cspMatch1, "CSP must declare script-src nonce");
  assert.ok(cspMatch2, "Second render must also declare script-src nonce");
  assert.notEqual(cspMatch1[1], cspMatch2[1], "Each render must generate a fresh nonce");

  assert.ok(html1.includes("default-src 'none'"), "CSP must deny default-src");
  assert.ok(html1.includes(`style-src 'nonce-${cspMatch1[1]}'`), "CSP must enforce style-src nonce");
  assert.ok(html1.includes(`<script nonce="${cspMatch1[1]}">`), "Script tag must match CSP nonce");
  assert.ok(!html1.includes("unsafe-eval"), "CSP must never allow unsafe-eval");

  // All 4 tabs present
  assert.ok(html1.includes('data-tab="parse"'));
  assert.ok(html1.includes('data-tab="builder"'));
  assert.ok(html1.includes('data-tab="export"'));
  assert.ok(html1.includes('data-tab="heartbeat"'));
  assert.ok(html1.includes("https://monitor.monis.dpdns.org"));
  assert.ok(html1.includes("1. Generate Exact USDC Amount"));
  assert.ok(html1.includes("2. Verify &amp; Auto-Activate Key"));
  assert.ok(html1.includes("Pay Exact USDC in Browser Wallet →"));

  // Static security audit of src/webview.js
  const webviewSrc = fs.readFileSync(path.join(__dirname, "..", "src", "webview.js"), "utf8");
  assert.equal(/\binnerHTML\b/.test(webviewSrc), false, "src/webview.js must not use innerHTML");
  assert.equal(/\bouterHTML\b/.test(webviewSrc), false, "src/webview.js must not use outerHTML");
  assert.equal(/\binsertAdjacentHTML\b/.test(webviewSrc), false, "src/webview.js must not use insertAdjacentHTML");
  assert.equal(/\beval\s*\(/.test(webviewSrc), false, "src/webview.js must not use eval()");
  assert.equal(/\bnew\s+Function\s*\(/.test(webviewSrc), false, "src/webview.js must not use new Function()");
  assert.equal(/\bon[a-z]+\s*=\s*["']/i.test(html1), false, "Rendered HTML must not contain inline on*= event handlers");
  const htmlWithoutScript = html1.replace(/<script[\s\S]*?<\/script>/g, "");
  assert.equal(/\sstyle\s*=/i.test(htmlWithoutScript), false, "Rendered HTML must not contain inline style= attributes");

  // Inline webview script parses cleanly as valid JavaScript
  const scriptMatch = html1.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, "Must contain inline script block");
  assert.doesNotThrow(() => new Function(scriptMatch[1]), "Inline webview script must have valid JS syntax");
});

test("package.json declares zero dependencies and exact publisher/commands/views/menus", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.equal(pkg.name, "cron-heartbeat-devkit");
  assert.equal(pkg.displayName, "Cron, Schedule & Heartbeat DevKit — Explainer, Timezones & Alerts");
  assert.equal(pkg.publisher, "adityawirawan002");
  assert.equal(pkg.version, "1.1.4");
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.homepage, "https://monitor.monis.dpdns.org");
  assert.equal("repository" in pkg, false);
  assert.equal("bugs" in pkg, false);
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);

  const cmds = pkg.contributes.commands.map((c) => c.command);
  assert.deepEqual(cmds, [
    "cronDevkit.open",
    "cronDevkit.explainSelection",
    "cronDevkit.nextRunsSelection"
  ]);

  const viewIds = pkg.contributes.views["cron-heartbeat-devkit"].map((v) => v.id);
  assert.deepEqual(viewIds, ["cronDevkit.sidebarView"]);

  const ctxCmds = pkg.contributes.menus["editor/context"].map((m) => m.command);
  assert.deepEqual(ctxCmds, [
    "cronDevkit.explainSelection",
    "cronDevkit.nextRunsSelection"
  ]);
});

test("In-IDE 2-step Pro checkout helpers validate inputs and call /api/pro/checkout + /api/pro/activate", async () => {
  await assert.rejects(() => createProCheckout({ chain: "polygon", plan: "30d" }), /base.*arbitrum.*solana/i);
  await assert.rejects(() => createProCheckout({ chain: "base", plan: "365d" }), /7d.*30d.*90d/i);
  await assert.rejects(() => activateProCheckout({ intentId: "", claimSecret: "", txHash: "0x123" }), /Step 1/i);

  const calls = [];
  const mockFetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, body: JSON.parse(init.body) });
    if (String(url).endsWith("/api/pro/checkout")) {
      return {
        ok: true,
        status: 201,
        statusText: "Created",
        async text() {
          return JSON.stringify({
            ok: true,
            intentId: "chk_cron_90",
            claimSecret: "sec_cron_90",
            chain: "base",
            plan: "90d",
            receiver: "0x1111111111111111111111111111111111111111",
            usdcContract: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
            exactAmountMicros: "12007777",
            exactAmountUsdc: "12.007777",
            payerAddress: null,
            createdAt: "2026-12-15T12:00:00.000Z",
            expiresAt: "2026-12-15T12:30:00.000Z",
            expiresAtUnix: 1797337800
          });
        }
      };
    }
    if (String(url).endsWith("/api/pro/activate")) {
      return {
        ok: true,
        status: 201,
        statusText: "Created",
        async text() {
          return JSON.stringify({
            ok: true,
            apiKey: "mcpw_cronkey90days1234",
            plan: "90d",
            chain: "base",
            txHash: "0x" + "b".repeat(64),
            intentId: "chk_cron_90",
            amountUsdc: "12.007777",
            exactAmountMicros: "12007777",
            expiresAt: "2027-03-15T12:00:00.000Z",
            expiresAtUnix: 1805025600,
            maxMonitors: 15
          });
        }
      };
    }
    return { ok: false, status: 404, statusText: "Not Found", async text() { return "{}"; } };
  };

  const quote = await createProCheckout({ chain: "base", plan: "90d", fetchImpl: mockFetch });
  assert.equal(quote.exactAmountUsdc, "12.007777");
  assert.equal(calls[0].url, "https://monitor.monis.dpdns.org/api/pro/checkout");

  const act = await activateProCheckout({
    intentId: quote.intentId,
    claimSecret: quote.claimSecret,
    txHash: "0x" + "b".repeat(64),
    fetchImpl: mockFetch
  });
  assert.equal(act.ok, true);
  assert.equal(act.apiKey, "mcpw_cronkey90days1234");
  assert.equal(calls[1].url, "https://monitor.monis.dpdns.org/api/pro/activate");
});

test("createProCheckout supports arbitrum and getProStatus calls GET /api/pro/status", async () => {
  const calls = [];
  const mockFetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers, body: init.body ? JSON.parse(init.body) : null });
    if (String(url).endsWith("/api/pro/checkout")) {
      return {
        ok: true,
        status: 201,
        statusText: "Created",
        async text() {
          return JSON.stringify({
            ok: true,
            intentId: "chk_cron_arb",
            claimSecret: "sec_cron_arb",
            chain: "arbitrum",
            plan: "30d",
            receiver: "0x01407d4879c916aB865B9405a6cbBe98a21117E5",
            usdcContract: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
            exactAmountMicros: "5003456",
            exactAmountUsdc: "5.003456",
            expiresAt: "2026-12-15T12:30:00.000Z",
            expiresAtUnix: 1797337800
          });
        }
      };
    }
    if (String(url).endsWith("/api/pro/status")) {
      return {
        ok: true,
        status: 200,
        statusText: "OK",
        async text() {
          return JSON.stringify({
            ok: true,
            active: true,
            plan: "30d",
            chain: "arbitrum",
            daysRemaining: 27,
            usage: { heartbeats: 3 },
            limits: { heartbeats: 15 }
          });
        }
      };
    }
    return { ok: false, status: 404, statusText: "Not Found", async text() { return "{}"; } };
  };

  const quote = await createProCheckout({
    chain: "arbitrum",
    plan: "30d",
    payerAddress: "0x5555555555555555555555555555555555555555",
    fetchImpl: mockFetch
  });
  assert.equal(quote.chain, "arbitrum");
  assert.equal(quote.exactAmountUsdc, "5.003456");
  assert.equal(calls[0].body.chain, "arbitrum");

  await assert.rejects(
    () => createProCheckout({ chain: "arbitrum", plan: "30d", payerAddress: "bad-evm", fetchImpl: mockFetch }),
    /EVM address/i
  );

  const st = await getProStatus({ apiKey: "mcpw_cronkey12345678", fetchImpl: mockFetch });
  assert.equal(st.active, true);
  assert.equal(st.chain, "arbitrum");
  assert.equal(st.daysRemaining, 27);
  assert.equal(calls[1].url, "https://monitor.monis.dpdns.org/api/pro/status");
  assert.equal(calls[1].headers.Authorization || calls[1].headers.authorization, "Bearer mcpw_cronkey12345678");

  const html = renderWebviewHtml({});
  assert.match(html, /<option value="arbitrum">Arbitrum USDC<\/option>/);
  assert.match(html, /id="pro-active-badge"/);
  assert.equal(/\sstyle\s*=/i.test(html), false);
});

test("Companion DeFi & MCP suite links are exported and rendered in footer with strict CSP", () => {
  const { COMPANION_LINKS } = require("../src/core");
  assert.equal(COMPANION_LINKS.sharpTerminal, "https://sharp.monis.dpdns.org/");
  assert.equal(COMPANION_LINKS.sharpPerps, "https://sharp.monis.dpdns.org/perps");
  assert.equal(COMPANION_LINKS.sharpCopyWhales, "https://sharp.monis.dpdns.org/copy-whales");
  assert.equal(COMPANION_LINKS.moniSwap, "https://swap.monis.dpdns.org/");
  assert.equal(COMPANION_LINKS.agentRoute, "https://route.monis.dpdns.org/");
  assert.equal(COMPANION_LINKS.defiAgentTools, "https://adityawirawan002.github.io/defi-agent-tools/");
  assert.equal(COMPANION_LINKS.huggingface, "https://huggingface.co/Moni73");
  const html = renderWebviewHtml({ cspSource: "vscode-webview://unit-test" });
  for (const url of Object.values(COMPANION_LINKS)) {
    assert.ok(html.includes(url), `Missing companion URL ${url}`);
  }
  assert.ok(html.includes("npx @moni73/sharp-poly-cli@1.4.0"));
  assert.ok(html.includes("npx @moni73/defi-agent-tools@1.3.1"));
});

test("Strict https://-only external URL validation & Cron/Heartbeat conversion deep-link builders", () => {
  const {
    isSafeExternalUrl,
    sanitizeExternalUrl,
    buildHeartbeatCheckoutUrl,
    buildConversionLinks
  } = require("../src/core");

  assert.equal(isSafeExternalUrl("https://monitor.monis.dpdns.org/"), true);
  assert.equal(sanitizeExternalUrl("https://tools.monis.dpdns.org/cron-regex"), "https://tools.monis.dpdns.org/cron-regex");
  assert.equal(sanitizeExternalUrl("https://monis.dpdns.org/"), "https://monis.dpdns.org/");

  const badUrls = [
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "http://monitor.monis.dpdns.org/",
    "http://localhost:8080/",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "ftp://example.com/",
    "not-a-url",
    "",
    "   ",
    null,
    undefined,
    "https://monitor.monis.dpdns.org/\nHeader: injected"
  ];
  for (const bad of badUrls) {
    assert.equal(isSafeExternalUrl(bad), false, `Expected reject for ${String(bad)}`);
    assert.throws(() => sanitizeExternalUrl(bad), /Only valid https:\/\/ URLs are permitted/i);
  }

  const checkoutUrl = buildHeartbeatCheckoutUrl({
    chain: "base",
    plan: "30d",
    microAmount: "5009876",
    receiver: "0x2222222222222222222222222222222222222222",
    amountUsdc: "5.009876",
    intentId: "pi_cron_1"
  });
  assert.equal(isSafeExternalUrl(checkoutUrl), true);
  assert.match(checkoutUrl, /^https:\/\/monitor\.monis\.dpdns\.org\/\?/);
  assert.match(checkoutUrl, /payChain=base/);
  assert.match(checkoutUrl, /payPlan=30d/);

  const links = buildConversionLinks();
  assert.ok(links.length >= 5);
  for (const item of links) {
    assert.equal(isSafeExternalUrl(item.url), true, `Unsafe conversion link: ${item.url}`);
  }
  assert.ok(links.some((l) => l.url === "https://monitor.monis.dpdns.org/"));
  assert.ok(links.some((l) => l.url === "https://tools.monis.dpdns.org/cron-regex"));
  assert.ok(links.some((l) => l.url === "https://tools.monis.dpdns.org/"));
  assert.ok(links.some((l) => l.url === "https://monis.dpdns.org/"));

  const html = renderWebviewHtml({ cspSource: "vscode-webview://unit-test" });
  assert.ok(html.includes("https://monitor.monis.dpdns.org/"));
  assert.ok(html.includes("https://tools.monis.dpdns.org/cron-regex"));
  assert.ok(html.includes("https://monis.dpdns.org/"));
  assert.ok(html.includes("function isSafeExternalUrl("));
  assert.ok(html.includes("function openSafeExternal("));
  assert.equal(/\.innerHTML\s*=|onclick\s*=|\sstyle\s*=/i.test(html), false);
});
