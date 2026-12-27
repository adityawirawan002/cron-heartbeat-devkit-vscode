"use strict";

const crypto = require("node:crypto");
const {
  HEARTBEAT_BASE_URL,
  HEARTBEAT_PRO_URL,
  SUPPORTED_TIMEZONES,
  PRESET_SCHEDULES,
  MONTH_SHORT,
  DOW_SHORT
} = require("./core");

function createNonce() {
  return crypto.randomBytes(16).toString("base64");
}

function renderWebviewHtml(webview) {
  const nonce = createNonce();
  const cspSource = webview && webview.cspSource ? webview.cspSource : "'self'";

  const bootstrapJson = JSON.stringify({
    baseUrl: HEARTBEAT_BASE_URL,
    proUrl: HEARTBEAT_PRO_URL,
    timeZones: SUPPORTED_TIMEZONES,
    presets: PRESET_SCHEDULES,
    months: MONTH_SHORT,
    weekdays: DOW_SHORT
  }).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; img-src ${cspSource} data:;" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cron, Schedule &amp; Heartbeat DevKit</title>
  <style nonce="${nonce}">
    :root {
      --accent: #38bdf8;
      --accent-2: #f59e0b;
      --accent-soft: rgba(56, 189, 248, 0.14);
      --ok: #10b981;
      --ok-soft: rgba(16, 185, 129, 0.14);
      --warn: #f59e0b;
      --warn-soft: rgba(245, 158, 11, 0.14);
      --danger: #f43f5e;
      --danger-soft: rgba(244, 63, 94, 0.14);
      --border: var(--vscode-panel-border, rgba(148, 163, 184, 0.25));
      --card-bg: var(--vscode-editorWidget-background, rgba(148, 163, 184, 0.08));
      --input-bg: var(--vscode-input-background, rgba(15, 23, 42, 0.35));
      --input-fg: var(--vscode-input-foreground, inherit);
      --input-border: var(--vscode-input-border, rgba(148, 163, 184, 0.32));
      --muted: var(--vscode-descriptionForeground, #94a3b8);
      --mono: var(--vscode-editor-font-family, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 10px;
      font-family: var(--vscode-font-family, system-ui, -apple-system, sans-serif);
      font-size: 12px;
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      line-height: 1.45;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
    }
    .title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.01em;
    }
    .subtitle {
      font-size: 11px;
      color: var(--muted);
    }
    .tabs {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 4px;
      margin-bottom: 10px;
    }
    .tab-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      border: 1px solid var(--border);
      background: transparent;
      color: var(--vscode-foreground);
      border-radius: 6px;
      padding: 6px 6px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.12s ease, border-color 0.12s ease;
    }
    .tab-btn:hover {
      background: var(--card-bg);
    }
    .tab-btn.active {
      border-color: var(--accent);
      background: var(--accent-soft);
      color: var(--vscode-foreground);
    }
    .pro-pill {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 1px 5px;
      border-radius: 999px;
      background: var(--warn-soft);
      color: var(--warn);
      border: 1px solid rgba(245, 158, 11, 0.35);
    }
    .panel { display: none; }
    .panel.active { display: block; }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 9px;
      margin-bottom: 9px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--muted);
      margin: 0 0 7px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    label {
      display: block;
      font-size: 11px;
      color: var(--muted);
      margin-bottom: 3px;
    }
    input[type="text"],
    input[type="number"],
    input[type="password"],
    select {
      width: 100%;
      padding: 6px 8px;
      border-radius: 5px;
      border: 1px solid var(--input-border);
      background: var(--input-bg);
      color: var(--input-fg);
      font-size: 12px;
      font-family: inherit;
    }
    input.mono,
    .mono {
      font-family: var(--mono);
    }
    .row {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .row > * { flex: 1; min-width: 0; }
    .row-fixed { flex: 0 0 auto; }
    .stack { display: flex; flex-direction: column; gap: 7px; }
    .btn {
      border: 1px solid var(--border);
      background: var(--vscode-button-secondaryBackground, rgba(148, 163, 184, 0.16));
      color: var(--vscode-button-secondaryForeground, var(--vscode-foreground));
      border-radius: 5px;
      padding: 5px 9px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:hover { opacity: 0.92; }
    .btn-primary {
      border-color: transparent;
      background: var(--vscode-button-background, #0284c7);
      color: var(--vscode-button-foreground, #ffffff);
    }
    .btn-danger {
      border-color: rgba(244, 63, 94, 0.4);
      background: var(--danger-soft);
      color: var(--danger);
    }
    .chip-group {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .chip {
      border: 1px solid var(--border);
      background: transparent;
      color: var(--vscode-foreground);
      border-radius: 999px;
      padding: 3px 8px;
      font-size: 10.5px;
      cursor: pointer;
    }
    .chip:hover {
      border-color: var(--accent);
      background: var(--accent-soft);
    }
    .chip.selected {
      border-color: var(--accent);
      background: var(--accent-soft);
      font-weight: 700;
    }
    .explain-box {
      font-size: 13px;
      font-weight: 600;
      color: var(--vscode-foreground);
      padding: 8px;
      border-radius: 6px;
      background: var(--accent-soft);
      border: 1px solid rgba(56, 189, 248, 0.3);
      margin-bottom: 8px;
    }
    .field-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(54px, 1fr));
      gap: 4px;
    }
    .field-pill {
      background: var(--input-bg);
      border: 1px solid var(--border);
      border-radius: 5px;
      padding: 4px 5px;
      text-align: center;
    }
    .field-pill-label {
      font-size: 9px;
      text-transform: uppercase;
      color: var(--muted);
      letter-spacing: 0.04em;
    }
    .field-pill-val {
      font-family: var(--mono);
      font-size: 11px;
      font-weight: 700;
      margin-top: 2px;
      word-break: break-all;
    }
    .alert {
      border-radius: 6px;
      padding: 7px 8px;
      margin-bottom: 6px;
      border: 1px solid var(--border);
      font-size: 11px;
    }
    .alert:last-child { margin-bottom: 0; }
    .alert-ok {
      background: var(--ok-soft);
      border-color: rgba(16, 185, 129, 0.35);
    }
    .alert-info {
      background: var(--accent-soft);
      border-color: rgba(56, 189, 248, 0.35);
    }
    .alert-warn {
      background: var(--warn-soft);
      border-color: rgba(245, 158, 11, 0.38);
    }
    .alert-error {
      background: var(--danger-soft);
      border-color: rgba(244, 63, 94, 0.42);
    }
    .alert-title {
      font-weight: 700;
      margin-bottom: 2px;
    }
    .alert-sub {
      color: var(--muted);
      margin-top: 3px;
    }
    .runs-list {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .run-row {
      border: 1px solid var(--border);
      border-radius: 5px;
      padding: 6px 7px;
      background: var(--input-bg);
    }
    .run-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      font-family: var(--mono);
      font-size: 11px;
      font-weight: 600;
    }
    .run-rel {
      color: var(--accent);
      font-size: 10.5px;
      white-space: nowrap;
    }
    .run-utc {
      font-family: var(--mono);
      font-size: 10px;
      color: var(--muted);
      margin-top: 2px;
    }
    .code-box {
      margin: 0;
      padding: 8px;
      border-radius: 6px;
      border: 1px solid var(--border);
      background: var(--input-bg);
      font-family: var(--mono);
      font-size: 11px;
      overflow-x: auto;
      white-space: pre;
      line-height: 1.45;
    }
    .builder-row {
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 7px;
      margin-bottom: 6px;
      background: var(--input-bg);
    }
    .builder-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 6px;
    }
    .builder-head strong { font-size: 11px; }
    .checkbox-row {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      cursor: pointer;
    }
    .hb-item {
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 8px;
      margin-bottom: 6px;
      background: var(--input-bg);
    }
    .hb-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
    }
    .status-badge {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--ok-soft);
      color: var(--ok);
    }
    .status-badge.down {
      background: var(--danger-soft);
      color: var(--danger);
    }
    .status-badge.pending {
      background: var(--warn-soft);
      color: var(--warn);
    }
    .link-btn {
      background: none;
      border: none;
      padding: 0;
      color: var(--accent);
      font-size: 11px;
      cursor: pointer;
      text-decoration: underline;
      text-align: left;
    }
    .hidden { display: none !important; }
    .muted { color: var(--muted); font-size: 11px; }
    .status-line {
      font-size: 11px;
      margin-top: 6px;
      min-height: 15px;
    }
    .w-82 { max-width: 82px; }
    .w-110 { max-width: 110px; }
    .w-auto { width: auto; }
    .m-0 { margin: 0; }
    .mb-2 { margin-bottom: 2px; }
    .mt-6 { margin-top: 6px; }
    .row-between { justify-content: space-between; }
    .checkout-details {
      margin-top: 6px;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 7px 8px;
      background: var(--input-bg);
    }
    .checkout-summary {
      cursor: pointer;
      font-size: 11px;
      font-weight: 700;
      color: var(--accent);
      list-style: none;
    }
    .checkout-body { margin-top: 8px; display: flex; flex-direction: column; gap: 6px; }
    .checkout-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .quote-box {
      margin-top: 4px;
      border: 1px solid var(--accent);
      border-radius: 6px;
      padding: 7px 8px;
      background: var(--accent-soft);
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .quote-amount {
      font-family: var(--mono);
      font-size: 13.5px;
      font-weight: 700;
      color: var(--accent);
    }
    .quote-addr {
      font-family: var(--mono);
      font-size: 10.5px;
      word-break: break-all;
    }
    .quote-note {
      font-size: 10.5px;
      color: var(--muted);
    }
    .action-bar {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 10.5px;
      color: var(--muted);
    }
    .action-bar-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }
    .companion-link-btn {
      appearance: none;
      background: transparent;
      border: none;
      padding: 0;
      margin: 0;
      color: var(--accent, var(--vscode-textLink-foreground, #4ea1ff));
      font: inherit;
      cursor: pointer;
      text-decoration: underline;
    }
    .companion-link-btn:hover {
      opacity: 0.85;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">Cron &amp; Heartbeat DevKit</div>
      <div class="subtitle">5/6-field parser, timezones, linter &amp; exporters</div>
    </div>
  </div>

  <div class="tabs" role="tablist">
    <button type="button" class="tab-btn active" data-tab="parse" role="tab" aria-selected="true">Parse &amp; Next Runs</button>
    <button type="button" class="tab-btn" data-tab="builder" role="tab" aria-selected="false">Visual Builder</button>
    <button type="button" class="tab-btn" data-tab="export" role="tab" aria-selected="false">Platform Export</button>
    <button type="button" class="tab-btn" data-tab="heartbeat" role="tab" aria-selected="false">
      <span>Heartbeat Watch</span>
      <span class="pro-pill">Pro</span>
    </button>
  </div>

  <!-- TAB 1: PARSE & NEXT RUNS (100% FREE LOCAL) -->
  <section id="panel-parse" class="panel active" data-panel="parse">
    <div class="card stack">
      <div>
        <label for="cron-input">Cron Expression (5-field, 6-field with seconds, or @macro)</label>
        <div class="row">
          <input id="cron-input" class="mono" type="text" value="30 2 * * 1-5" placeholder="*/15 * * * *" />
          <button id="btn-analyze" type="button" class="btn btn-primary row-fixed">Analyze</button>
        </div>
      </div>
      <div id="preset-chips" class="chip-group"></div>
      <div class="row">
        <div>
          <label for="tz-select">Display Timezone</label>
          <select id="tz-select"></select>
        </div>
        <div class="w-82">
          <label for="count-select">Next Runs</label>
          <select id="count-select">
            <option value="5">5</option>
            <option value="10" selected>10</option>
            <option value="20">20</option>
            <option value="50">50</option>
          </select>
        </div>
      </div>
    </div>

    <div id="parse-error" class="alert alert-error hidden"></div>

    <div id="parse-results">
      <div class="card">
        <div class="section-title">
          <span>Plain-English Schedule</span>
          <button id="btn-copy-expr" type="button" class="btn">Copy Expr</button>
        </div>
        <div id="explain-text" class="explain-box">At 02:30 UTC every Monday through Friday</div>
        <div id="field-breakdown" class="field-grid"></div>
      </div>

      <div class="card">
        <div class="section-title">
          <span>Production Footgun Linter</span>
          <span id="lint-count" class="muted">0 warnings</span>
        </div>
        <div id="lint-list"></div>
      </div>

      <div class="card">
        <div class="section-title">
          <span>Next Executions</span>
          <button id="btn-copy-runs" type="button" class="btn">Copy Runs</button>
        </div>
        <div id="runs-list" class="runs-list"></div>
      </div>
    </div>
  </section>

  <!-- TAB 2: VISUAL BUILDER (100% FREE LOCAL) -->
  <section id="panel-builder" class="panel" data-panel="builder">
    <div class="card stack">
      <div class="section-title">
        <span>Generated Expression</span>
        <label class="checkbox-row m-0">
          <input id="builder-six-field" type="checkbox" />
          <span>6-field (seconds)</span>
        </label>
      </div>
      <div id="builder-output" class="explain-box mono mb-2">30 2 * * 1-5</div>
      <div id="builder-explain" class="muted">At 02:30 UTC every Monday through Friday</div>
      <div class="row">
        <button id="btn-builder-copy" type="button" class="btn">Copy</button>
        <button id="btn-builder-analyze" type="button" class="btn btn-primary">Parse &amp; Simulate</button>
        <button id="btn-builder-export" type="button" class="btn">Export</button>
      </div>
    </div>

    <div id="builder-second-row" class="builder-row hidden">
      <div class="builder-head">
        <strong>Second (0-59)</strong>
        <select id="b-sec-mode" class="w-auto">
          <option value="specific" selected>Specific</option>
          <option value="every">Every (*)</option>
          <option value="step">Every N (*/N)</option>
          <option value="range">Range (A-B)</option>
        </select>
      </div>
      <div id="b-sec-inputs" class="row"></div>
    </div>

    <div class="builder-row">
      <div class="builder-head">
        <strong>Minute (0-59)</strong>
        <select id="b-min-mode" class="w-auto">
          <option value="every">Every (*)</option>
          <option value="step">Every N (*/N)</option>
          <option value="range">Range (A-B)</option>
          <option value="specific" selected>Specific</option>
        </select>
      </div>
      <div id="b-min-inputs" class="row"></div>
    </div>

    <div class="builder-row">
      <div class="builder-head">
        <strong>Hour (0-23 UTC)</strong>
        <select id="b-hour-mode" class="w-auto">
          <option value="every">Every (*)</option>
          <option value="step">Every N (*/N)</option>
          <option value="range">Range (A-B)</option>
          <option value="specific" selected>Specific</option>
        </select>
      </div>
      <div id="b-hour-inputs" class="row"></div>
    </div>

    <div class="builder-row">
      <div class="builder-head">
        <strong>Day of Month (1-31)</strong>
        <select id="b-dom-mode" class="w-auto">
          <option value="every" selected>Every (*)</option>
          <option value="step">Every N (*/N)</option>
          <option value="range">Range (A-B)</option>
          <option value="specific">Specific</option>
        </select>
      </div>
      <div id="b-dom-inputs" class="row"></div>
    </div>

    <div class="builder-row">
      <div class="builder-head">
        <strong>Month (JAN-DEC)</strong>
        <select id="b-month-mode" class="w-auto">
          <option value="every" selected>Every (*)</option>
          <option value="specific">Selected Months</option>
        </select>
      </div>
      <div id="b-month-chips" class="chip-group hidden"></div>
    </div>

    <div class="builder-row">
      <div class="builder-head">
        <strong>Day of Week (SUN-SAT)</strong>
        <select id="b-dow-mode" class="w-auto">
          <option value="every">Every (*)</option>
          <option value="weekdays" selected>Weekdays (1-5)</option>
          <option value="weekends">Weekends (0,6)</option>
          <option value="specific">Selected Days</option>
        </select>
      </div>
      <div id="b-dow-chips" class="chip-group hidden"></div>
    </div>
  </section>

  <!-- TAB 3: PLATFORM EXPORT (100% FREE LOCAL) -->
  <section id="panel-export" class="panel" data-panel="export">
    <div class="card stack">
      <div>
        <label for="export-cron">Cron Expression</label>
        <input id="export-cron" class="mono" type="text" value="30 2 * * 1-5" />
      </div>
      <div class="row">
        <div>
          <label for="export-job">Job Name</label>
          <input id="export-job" type="text" value="nightly-db-backup" placeholder="nightly-db-backup" />
        </div>
        <div>
          <label for="export-slug">Heartbeat Slug</label>
          <input id="export-slug" class="mono" type="text" value="nightly-db-backup" placeholder="nightly-db-backup" />
        </div>
      </div>
      <div id="platform-pills" class="chip-group"></div>
    </div>

    <div id="export-error" class="alert alert-error hidden"></div>

    <div id="export-card" class="card">
      <div class="section-title">
        <span id="export-filename" class="mono">.github/workflows/nightly-db-backup.yml</span>
        <div class="row row-fixed">
          <button id="btn-export-copy" type="button" class="btn">Copy</button>
          <button id="btn-export-insert" type="button" class="btn btn-primary">Insert</button>
        </div>
      </div>
      <pre id="export-code" class="code-box"></pre>
    </div>
  </section>

  <!-- TAB 4: HEARTBEAT WATCH (OPTIONAL CLOUD PRO) -->
  <section id="panel-heartbeat" class="panel" data-panel="heartbeat">
    <div class="card stack">
      <div class="section-title">
        <span>Dead Man's Switch Monitoring</span>
        <span class="pro-pill">Pro</span>
      </div>
      <div class="muted">
        Get alerted if a scheduled cron job misses its check-in or exits non-zero. Powered by monitor.monis.dpdns.org.
      </div>
      <div>
        <label for="hb-apikey">Pro API Key (mcpw_...)</label>
        <input id="hb-apikey" class="mono" type="password" placeholder="mcpw_..." autocomplete="off" />
      </div>
      <div class="row">
        <button id="btn-hb-save-key" type="button" class="btn btn-primary">Save &amp; Sync</button>
        <button id="btn-hb-refresh" type="button" class="btn">Refresh</button>
        <button id="btn-hb-clear-key" type="button" class="btn">Clear</button>
      </div>
      <div class="row row-between">
        <span id="hb-key-status" class="muted">Not connected</span>
        <button id="btn-hb-pro-link" type="button" class="link-btn row-fixed">Web Checkout</button>
      </div>
      <div id="pro-active-badge" class="status-line hidden"></div>
      <details id="pro-checkout-details" class="checkout-details">
        <summary class="checkout-summary">Get Pro Key ($2/7d · $5/30d · $12/90d USDC) — In-IDE 2-Step Checkout</summary>
        <div class="checkout-body">
          <div class="checkout-grid">
            <div>
              <label for="pro-checkout-chain">Chain</label>
              <select id="pro-checkout-chain">
                <option value="base">Base USDC</option>
                <option value="arbitrum">Arbitrum USDC</option>
                <option value="solana">Solana USDC</option>
              </select>
            </div>
            <div>
              <label for="pro-checkout-plan">Plan</label>
              <select id="pro-checkout-plan">
                <option value="7d">$2 / 7d Sprint</option>
                <option value="30d" selected>$5 / 30d Pro</option>
                <option value="90d">$12 / 90d Pro</option>
              </select>
            </div>
          </div>
          <div>
            <label for="pro-checkout-payer">Optional Sender Wallet Address</label>
            <input id="pro-checkout-payer" class="mono" type="text" placeholder="Optional 0x... (Base/Arbitrum) or Base58 (Solana)" />
          </div>
          <div class="row">
            <button id="btn-pro-quote" type="button" class="btn btn-primary">1. Generate Exact USDC Amount</button>
            <button id="btn-pro-clear-quote" type="button" class="btn row-fixed hidden">New Quote</button>
          </div>
          <div id="pro-quote-status" class="status-line muted"></div>
          <div id="pro-quote-box" class="quote-box hidden">
            <div class="row row-between">
              <span class="quote-amount" id="pro-quote-amount"></span>
              <button id="btn-pro-copy-amount" type="button" class="btn row-fixed">Copy Amount</button>
            </div>
            <div class="row row-between">
              <span class="muted" id="pro-quote-chain-label">Receiver Address</span>
              <button id="btn-pro-copy-receiver" type="button" class="btn row-fixed">Copy Receiver</button>
            </div>
            <div class="quote-addr" id="pro-quote-receiver"></div>
            <div class="row">
              <button id="btn-pro-pay-wallet" type="button" class="btn btn-primary">Pay Exact USDC in Browser Wallet →</button>
            </div>
            <div class="quote-note" id="pro-quote-expiry">Send the exact 6-decimal amount to cryptographically bind your session.</div>
            <div>
              <label for="pro-checkout-tx">Transaction Hash / Signature</label>
              <input id="pro-checkout-tx" class="mono" type="text" placeholder="0x... (Base/Arbitrum txHash) or Solana signature" />
            </div>
            <button id="btn-pro-activate" type="button" class="btn btn-primary">2. Verify &amp; Auto-Activate Key</button>
            <div id="pro-activate-status" class="status-line muted"></div>
          </div>
        </div>
      </details>
    </div>

    <div class="card stack">
      <div class="section-title"><span>Create Heartbeat Monitor</span></div>
      <div>
        <label for="hb-name">Monitor Name</label>
        <input id="hb-name" type="text" placeholder="Nightly DB Backup" />
      </div>
      <div class="row">
        <div>
          <label for="hb-cron">Cron Expression</label>
          <input id="hb-cron" class="mono" type="text" value="30 2 * * 1-5" />
        </div>
        <div class="w-110">
          <label for="hb-interval">Interval (sec)</label>
          <input id="hb-interval" type="number" min="10" value="86400" />
        </div>
      </div>
      <div class="row">
        <div class="w-110">
          <label for="hb-grace">Grace (sec)</label>
          <input id="hb-grace" type="number" min="0" value="300" />
        </div>
        <div>
          <label for="hb-webhook">Alert Webhook (optional https://)</label>
          <input id="hb-webhook" type="text" placeholder="https://hooks.slack.com/..." />
        </div>
      </div>
      <button id="btn-hb-create" type="button" class="btn btn-primary">Create Heartbeat</button>
      <div id="hb-status" class="status-line muted"></div>
    </div>

    <div class="card">
      <div class="section-title">
        <span>Active Heartbeats</span>
        <span id="hb-count" class="muted">0</span>
      </div>
      <div id="hb-list" class="muted">Connect a Pro key above to list and manage cloud heartbeats.</div>
    </div>

    <div class="card stack">
      <div class="section-title"><span>Quick Test Ping</span></div>
      <div>
        <label for="hb-ping-slug">Heartbeat Slug (/ping/:slug)</label>
        <input id="hb-ping-slug" class="mono" type="text" placeholder="nightly-db-backup" />
      </div>
      <div class="row">
        <button id="btn-hb-ping-ok" type="button" class="btn btn-primary">Send OK Ping</button>
        <button id="btn-hb-ping-fail" type="button" class="btn btn-danger">Send Fail Ping</button>
      </div>
      <div id="hb-ping-status" class="status-line muted"></div>
    </div>
  </section>

  <footer class="action-bar" aria-label="Companion DeFi rails and MCP suite">
    <div class="action-bar-row">
      <span>Cloud Cron &amp; DevTools:</span>
      <button class="companion-link-btn" data-companion-url="https://monitor.monis.dpdns.org/" type="button">Moni Watch Cloud</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://monitor.monis.dpdns.org/#pro" type="button">Pro mcpw_ Upgrade</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://monitor.monis.dpdns.org/status/moni-demo" type="button">Live Status Demo</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://tools.monis.dpdns.org/cron-regex" type="button">Online Cron Evaluator</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://tools.monis.dpdns.org/" type="button">Moni DevTools</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://monis.dpdns.org/" type="button">Ecosystem Hub</button>
    </div>
    <div class="action-bar-row">
      <span>Live DeFi &amp; MCP Suite:</span>
      <button class="companion-link-btn" data-companion-url="https://sharp.monis.dpdns.org/" type="button">Sharp Terminal v2.4.0</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://sharp.monis.dpdns.org/perps" type="button">Sharp Perps (89)</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://sharp.monis.dpdns.org/copy-whales" type="button">Copy Whales</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://swap.monis.dpdns.org/" type="button">MoniSwap Top-50 Rug-Shield</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://route.monis.dpdns.org/" type="button">AgentRoute 40 Corridors (59 Chains)</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://adityawirawan002.github.io/defi-agent-tools/" type="button">DeFi AI-Agent Tool Playground</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-url="https://huggingface.co/Moni73" type="button">7 HF Spaces + Open Dataset</button>
    </div>
    <div class="action-bar-row">
      <button class="companion-link-btn" data-companion-copy="npx @moni73/sharp-poly-cli@1.4.0" type="button">Copy npx @moni73/sharp-poly-cli@1.4.0</button>
      <span>&middot;</span>
      <button class="companion-link-btn" data-companion-copy="npx @moni73/defi-agent-tools@1.3.1" type="button">Copy npx @moni73/defi-agent-tools@1.3.1</button>
    </div>
  </footer>

  <script nonce="${nonce}">
    (function () {
      const vscode = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : { postMessage: function () {} };
      const BOOTSTRAP = ${bootstrapJson};

      const state = {
        activeTab: "parse",
        currentExpr: "30 2 * * 1-5",
        currentTz: "UTC",
        currentCount: 10,
        lastRuns: [],
        exportData: null,
        activePlatformId: "githubActions",
        builder: {
          sixField: false,
          second: { mode: "specific", val: "0", step: "30", start: "0", end: "30" },
          minute: { mode: "specific", val: "30", step: "15", start: "0", end: "30" },
          hour: { mode: "specific", val: "2", step: "4", start: "9", end: "17" },
          dom: { mode: "every", val: "1", step: "2", start: "1", end: "15" },
          month: { mode: "every", selected: [1] },
          dow: { mode: "weekdays", selected: [1, 2, 3, 4, 5] }
        },
        hasProKey: false,
        pendingCheckout: null
      };

      function $(id) {
        return document.getElementById(id);
      }

      function isSafeExternalUrl(raw) {
        if (typeof raw !== "string") return false;
        const trimmed = raw.trim();
        if (!trimmed) return false;
        try {
          const parsed = new URL(trimmed);
          return parsed.protocol === "https:" && Boolean(parsed.hostname);
        } catch {
          return false;
        }
      }

      function openSafeExternal(rawUrl) {
        if (!isSafeExternalUrl(rawUrl)) return;
        const parsed = new URL(rawUrl.trim());
        vscode.postMessage({ type: "openExternal", url: parsed.toString() });
      }

      function el(tag, attrs, text) {
        const node = document.createElement(tag);
        if (attrs) {
          Object.keys(attrs).forEach(function (k) {
            if (k === "className") {
              node.className = attrs[k];
            } else if (k === "dataset") {
              Object.keys(attrs[k]).forEach(function (dk) {
                node.dataset[dk] = attrs[k][dk];
              });
            } else {
              node.setAttribute(k, attrs[k]);
            }
          });
        }
        if (text !== undefined && text !== null) {
          node.textContent = String(text);
        }
        return node;
      }

      function switchTab(tabName) {
        state.activeTab = tabName;
        document.querySelectorAll(".tab-btn").forEach(function (btn) {
          const active = btn.dataset.tab === tabName;
          btn.classList.toggle("active", active);
          btn.setAttribute("aria-selected", active ? "true" : "false");
        });
        document.querySelectorAll(".panel").forEach(function (panel) {
          panel.classList.toggle("active", panel.dataset.panel === tabName);
        });
        if (tabName === "export") {
          requestExport();
        }
      }

      document.querySelectorAll(".tab-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          switchTab(btn.dataset.tab);
        });
      });

      function initTimeZones() {
        const select = $("tz-select");
        select.replaceChildren();
        BOOTSTRAP.timeZones.forEach(function (tz) {
          const opt = el("option", { value: tz }, tz);
          if (tz === state.currentTz) opt.selected = true;
          select.appendChild(opt);
        });
      }

      function initPresets() {
        const container = $("preset-chips");
        container.replaceChildren();
        BOOTSTRAP.presets.forEach(function (preset) {
          const btn = el("button", { type: "button", className: "chip", title: preset.expr }, preset.label);
          btn.addEventListener("click", function () {
            $("cron-input").value = preset.expr;
            syncExprAcrossTabs(preset.expr);
            requestAnalyze();
          });
          container.appendChild(btn);
        });
      }

      function syncExprAcrossTabs(expr) {
        state.currentExpr = expr;
        if ($("cron-input").value !== expr) $("cron-input").value = expr;
        if ($("export-cron").value !== expr) $("export-cron").value = expr;
        if ($("hb-cron").value !== expr) $("hb-cron").value = expr;
      }

      function requestAnalyze() {
        const expr = $("cron-input").value.trim();
        const timeZone = $("tz-select").value || "UTC";
        const count = Number($("count-select").value) || 10;
        state.currentExpr = expr;
        state.currentTz = timeZone;
        state.currentCount = count;
        syncExprAcrossTabs(expr);
        vscode.postMessage({ type: "analyzeCron", expr: expr, timeZone: timeZone, count: count });
      }

      function renderAnalyzeResult(data) {
        $("parse-error").classList.add("hidden");
        $("parse-results").classList.remove("hidden");
        $("explain-text").textContent = data.explanation;

        if (data.estimatedIntervalSec && !$("hb-interval").dataset.userEdited) {
          $("hb-interval").value = String(data.estimatedIntervalSec);
        }

        // Render field breakdown pills
        const breakdown = $("field-breakdown");
        breakdown.replaceChildren();
        const fieldOrder = data.parsed.hasSeconds
          ? [
              ["SEC", data.parsed.fields.second.raw],
              ["MIN", data.parsed.fields.minute.raw],
              ["HOUR", data.parsed.fields.hour.raw],
              ["DOM", data.parsed.fields.dom.raw],
              ["MON", data.parsed.fields.month.raw],
              ["DOW", data.parsed.fields.dow.raw]
            ]
          : [
              ["MIN", data.parsed.fields.minute.raw],
              ["HOUR", data.parsed.fields.hour.raw],
              ["DOM", data.parsed.fields.dom.raw],
              ["MON", data.parsed.fields.month.raw],
              ["DOW", data.parsed.fields.dow.raw]
            ];

        fieldOrder.forEach(function (pair) {
          const pill = el("div", { className: "field-pill" });
          pill.appendChild(el("div", { className: "field-pill-label" }, pair[0]));
          pill.appendChild(el("div", { className: "field-pill-val" }, pair[1]));
          breakdown.appendChild(pill);
        });

        // Render lint warnings
        const lintList = $("lint-list");
        lintList.replaceChildren();
        const warnings = data.lint && Array.isArray(data.lint.warnings) ? data.lint.warnings : [];
        $("lint-count").textContent = warnings.length === 1 ? "1 warning" : warnings.length + " warnings";
        if (warnings.length === 0) {
          const okBox = el("div", { className: "alert alert-ok" });
          okBox.appendChild(el("div", { className: "alert-title" }, "No production footguns detected"));
          okBox.appendChild(el("div", null, "Schedule passes cadence, calendar, and portability checks."));
          lintList.appendChild(okBox);
        } else {
          warnings.forEach(function (w) {
            const cls = w.severity === "error" ? "alert-error" : w.severity === "warn" ? "alert-warn" : "alert-info";
            const box = el("div", { className: "alert " + cls });
            box.appendChild(el("div", { className: "alert-title" }, "[" + w.severity.toUpperCase() + "] " + w.title));
            box.appendChild(el("div", null, w.message));
            if (w.suggestion) {
              box.appendChild(el("div", { className: "alert-sub" }, "Tip: " + w.suggestion));
            }
            lintList.appendChild(box);
          });
        }

        // Render next runs
        const runsList = $("runs-list");
        runsList.replaceChildren();
        const runs = data.nextRuns && Array.isArray(data.nextRuns.runs) ? data.nextRuns.runs : [];
        state.lastRuns = runs;
        if (runs.length === 0) {
          runsList.appendChild(
            el("div", { className: "alert alert-error" }, (data.nextRuns && data.nextRuns.note) || "No upcoming runs found.")
          );
        } else {
          runs.forEach(function (run) {
            const row = el("div", { className: "run-row" });
            const top = el("div", { className: "run-top" });
            top.appendChild(el("span", null, "#" + run.index + "  " + run.formatted));
            top.appendChild(el("span", { className: "run-rel" }, run.relative));
            row.appendChild(top);
            row.appendChild(el("div", { className: "run-utc" }, "UTC: " + run.isoUtc));
            runsList.appendChild(row);
          });
        }
      }

      function renderAnalyzeError(errText) {
        const box = $("parse-error");
        box.textContent = errText || "Invalid cron expression.";
        box.classList.remove("hidden");
        $("parse-results").classList.add("hidden");
      }

      // Visual Builder helpers
      function renderNumericInputs(containerId, fieldKey, minVal, maxVal) {
        const box = $(containerId);
        box.replaceChildren();
        const cfg = state.builder[fieldKey];
        if (cfg.mode === "every") {
          box.appendChild(el("span", { className: "muted" }, "Matches every value (" + minVal + "-" + maxVal + ")"));
          return;
        }
        if (cfg.mode === "step") {
          const inp = el("input", { type: "number", min: "1", max: String(maxVal || 59), value: cfg.step });
          inp.addEventListener("input", function () {
            cfg.step = inp.value || "1";
            updateBuilderExpression();
          });
          box.appendChild(el("span", { className: "muted row-fixed" }, "Every"));
          box.appendChild(inp);
          return;
        }
        if (cfg.mode === "range") {
          const a = el("input", { type: "number", min: String(minVal), max: String(maxVal), value: cfg.start });
          const b = el("input", { type: "number", min: String(minVal), max: String(maxVal), value: cfg.end });
          a.addEventListener("input", function () {
            cfg.start = a.value;
            updateBuilderExpression();
          });
          b.addEventListener("input", function () {
            cfg.end = b.value;
            updateBuilderExpression();
          });
          box.appendChild(a);
          box.appendChild(el("span", { className: "muted row-fixed" }, "to"));
          box.appendChild(b);
          return;
        }
        const spec = el("input", { type: "text", className: "mono", value: cfg.val, placeholder: "e.g. 0,15,30,45" });
        spec.addEventListener("input", function () {
          cfg.val = spec.value;
          updateBuilderExpression();
        });
        box.appendChild(spec);
      }

      function fieldToken(cfg, minVal, maxVal) {
        if (cfg.mode === "every") return "*";
        if (cfg.mode === "step") {
          const n = Math.max(1, parseInt(cfg.step, 10) || 1);
          return "*/" + n;
        }
        if (cfg.mode === "range") {
          const s = Math.max(minVal, Math.min(maxVal, parseInt(cfg.start, 10) || minVal));
          const e = Math.max(s, Math.min(maxVal, parseInt(cfg.end, 10) || maxVal));
          return s + "-" + e;
        }
        const cleaned = String(cfg.val || "").trim();
        return cleaned || String(minVal);
      }

      function buildBuilderCron() {
        const b = state.builder;
        const minTok = fieldToken(b.minute, 0, 59);
        const hrTok = fieldToken(b.hour, 0, 23);
        const domTok = fieldToken(b.dom, 1, 31);
        let moTok = "*";
        if (b.month.mode === "specific") {
          moTok = b.month.selected.length > 0 ? b.month.selected.slice().sort(function (a, c) { return a - c; }).join(",") : "*";
        }
        let dowTok = "*";
        if (b.dow.mode === "weekdays") dowTok = "1-5";
        else if (b.dow.mode === "weekends") dowTok = "0,6";
        else if (b.dow.mode === "specific") {
          dowTok = b.dow.selected.length > 0 ? b.dow.selected.slice().sort(function (a, c) { return a - c; }).join(",") : "*";
        }
        if (b.sixField) {
          const secTok = fieldToken(b.second, 0, 59);
          return [secTok, minTok, hrTok, domTok, moTok, dowTok].join(" ");
        }
        return [minTok, hrTok, domTok, moTok, dowTok].join(" ");
      }

      function updateBuilderExpression() {
        const expr = buildBuilderCron();
        $("builder-output").textContent = expr;
        vscode.postMessage({ type: "previewBuilderCron", expr: expr });
      }

      function initBuilder() {
        const monthChips = $("b-month-chips");
        monthChips.replaceChildren();
        BOOTSTRAP.months.forEach(function (label, idx) {
          const monthNum = idx + 1;
          const chip = el("button", { type: "button", className: "chip" }, label);
          if (state.builder.month.selected.includes(monthNum)) chip.classList.add("selected");
          chip.addEventListener("click", function () {
            const arr = state.builder.month.selected;
            const pos = arr.indexOf(monthNum);
            if (pos >= 0) arr.splice(pos, 1);
            else arr.push(monthNum);
            chip.classList.toggle("selected", pos < 0);
            updateBuilderExpression();
          });
          monthChips.appendChild(chip);
        });

        const dowChips = $("b-dow-chips");
        dowChips.replaceChildren();
        BOOTSTRAP.weekdays.forEach(function (label, idx) {
          const chip = el("button", { type: "button", className: "chip" }, label);
          if (state.builder.dow.selected.includes(idx)) chip.classList.add("selected");
          chip.addEventListener("click", function () {
            const arr = state.builder.dow.selected;
            const pos = arr.indexOf(idx);
            if (pos >= 0) arr.splice(pos, 1);
            else arr.push(idx);
            chip.classList.toggle("selected", pos < 0);
            updateBuilderExpression();
          });
          dowChips.appendChild(chip);
        });

        $("builder-six-field").addEventListener("change", function (ev) {
          state.builder.sixField = Boolean(ev.target.checked);
          $("builder-second-row").classList.toggle("hidden", !state.builder.sixField);
          updateBuilderExpression();
        });

        [
          ["b-sec-mode", "b-sec-inputs", "second", 0, 59],
          ["b-min-mode", "b-min-inputs", "minute", 0, 59],
          ["b-hour-mode", "b-hour-inputs", "hour", 0, 23],
          ["b-dom-mode", "b-dom-inputs", "dom", 1, 31]
        ].forEach(function (tuple) {
          const sel = $(tuple[0]);
          renderNumericInputs(tuple[1], tuple[2], tuple[3], tuple[4]);
          sel.addEventListener("change", function () {
            state.builder[tuple[2]].mode = sel.value;
            renderNumericInputs(tuple[1], tuple[2], tuple[3], tuple[4]);
            updateBuilderExpression();
          });
        });

        $("b-month-mode").addEventListener("change", function () {
          state.builder.month.mode = $("b-month-mode").value;
          $("b-month-chips").classList.toggle("hidden", state.builder.month.mode !== "specific");
          updateBuilderExpression();
        });

        $("b-dow-mode").addEventListener("change", function () {
          state.builder.dow.mode = $("b-dow-mode").value;
          $("b-dow-chips").classList.toggle("hidden", state.builder.dow.mode !== "specific");
          updateBuilderExpression();
        });

        $("btn-builder-copy").addEventListener("click", function () {
          vscode.postMessage({ type: "copyText", text: $("builder-output").textContent });
        });
        $("btn-builder-analyze").addEventListener("click", function () {
          const expr = $("builder-output").textContent;
          syncExprAcrossTabs(expr);
          switchTab("parse");
          requestAnalyze();
        });
        $("btn-builder-export").addEventListener("click", function () {
          const expr = $("builder-output").textContent;
          syncExprAcrossTabs(expr);
          switchTab("export");
          requestExport();
        });
      }

      // Platform Export helpers
      function requestExport() {
        const expr = $("export-cron").value.trim() || state.currentExpr;
        const jobName = $("export-job").value.trim() || "scheduled-job";
        const heartbeatSlug = $("export-slug").value.trim() || "";
        vscode.postMessage({
          type: "exportSnippets",
          expr: expr,
          jobName: jobName,
          heartbeatSlug: heartbeatSlug
        });
      }

      function renderExportResult(data) {
        state.exportData = data;
        $("export-error").classList.add("hidden");
        $("export-card").classList.remove("hidden");

        const pills = $("platform-pills");
        pills.replaceChildren();
        data.platforms.forEach(function (plat) {
          const btn = el(
            "button",
            { type: "button", className: "chip" + (plat.id === state.activePlatformId ? " selected" : "") },
            plat.title.replace(" YAML", "").replace(" wrangler.toml", "").replace(" curl Wrapper", "")
          );
          btn.addEventListener("click", function () {
            state.activePlatformId = plat.id;
            renderExportResult(state.exportData);
          });
          pills.appendChild(btn);
        });

        const active = data.byId[state.activePlatformId] || data.platforms[0];
        if (active) {
          $("export-filename").textContent = active.filename;
          $("export-code").textContent = active.snippet;
        }
      }

      // Heartbeat Watch helpers
      function renderHeartbeatList(items) {
        const container = $("hb-list");
        container.replaceChildren();
        const list = Array.isArray(items) ? items : [];
        $("hb-count").textContent = String(list.length);
        if (list.length === 0) {
          container.appendChild(el("div", { className: "muted" }, "No heartbeat monitors yet. Create one above to get a unique /ping/:slug URL."));
          return;
        }
        list.forEach(function (hb) {
          const card = el("div", { className: "hb-item" });
          const top = el("div", { className: "hb-top" });
          top.appendChild(el("strong", null, hb.name || hb.id || "Heartbeat"));
          const st = String(hb.status || "pending").toLowerCase();
          const badgeCls = st === "down" || st === "missed" || st === "failing" ? "status-badge down" : st === "up" || st === "ok" ? "status-badge" : "status-badge pending";
          top.appendChild(el("span", { className: badgeCls }, st));
          card.appendChild(top);

          const slug = hb.slug || hb.id || "";
          const pingUrl = hb.pingUrl || (BOOTSTRAP.baseUrl + "/ping/" + slug);
          card.appendChild(el("div", { className: "mono muted", style: "word-break:break-all;margin-bottom:6px;" }, pingUrl));

          const actions = el("div", { className: "row" });
          const copyBtn = el("button", { type: "button", className: "btn" }, "Copy URL");
          copyBtn.addEventListener("click", function () {
            vscode.postMessage({ type: "copyText", text: pingUrl });
          });
          const pingBtn = el("button", { type: "button", className: "btn btn-primary" }, "Test Ping");
          pingBtn.addEventListener("click", function () {
            $("hb-ping-slug").value = slug;
            vscode.postMessage({ type: "sendTestPing", slug: slug, fail: false });
          });
          const delBtn = el("button", { type: "button", className: "btn btn-danger" }, "Delete");
          delBtn.addEventListener("click", function () {
            vscode.postMessage({ type: "deleteHeartbeat", id: hb.id || slug });
          });
          actions.appendChild(copyBtn);
          actions.appendChild(pingBtn);
          actions.appendChild(delBtn);
          card.appendChild(actions);
          container.appendChild(card);
        });
      }

      // Event listeners
      $("btn-analyze").addEventListener("click", requestAnalyze);
      $("cron-input").addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") requestAnalyze();
      });
      $("tz-select").addEventListener("change", requestAnalyze);
      $("count-select").addEventListener("change", requestAnalyze);

      $("btn-copy-expr").addEventListener("click", function () {
        vscode.postMessage({ type: "copyText", text: $("cron-input").value.trim() });
      });
      $("btn-copy-runs").addEventListener("click", function () {
        const lines = state.lastRuns.map(function (r) {
          return "#" + r.index + " " + r.formatted + " (" + r.isoUtc + ") [" + r.relative + "]";
        });
        vscode.postMessage({ type: "copyText", text: lines.join("\\n") });
      });

      $("export-cron").addEventListener("input", requestExport);
      $("export-job").addEventListener("input", requestExport);
      $("export-slug").addEventListener("input", requestExport);
      $("btn-export-copy").addEventListener("click", function () {
        vscode.postMessage({ type: "copyText", text: $("export-code").textContent });
      });
      $("btn-export-insert").addEventListener("click", function () {
        vscode.postMessage({ type: "insertSnippet", text: $("export-code").textContent });
      });

      $("hb-interval").addEventListener("input", function () {
        $("hb-interval").dataset.userEdited = "1";
      });
      $("btn-hb-save-key").addEventListener("click", function () {
        const apiKey = $("hb-apikey").value.trim();
        $("hb-status").textContent = "Saving key and syncing heartbeats...";
        vscode.postMessage({ type: "saveProKey", apiKey: apiKey });
      });
      $("btn-hb-refresh").addEventListener("click", function () {
        $("hb-status").textContent = "Loading heartbeats...";
        vscode.postMessage({ type: "listHeartbeats" });
      });
      $("btn-hb-clear-key").addEventListener("click", function () {
        $("hb-apikey").value = "";
        vscode.postMessage({ type: "clearProKey" });
      });
      $("btn-hb-pro-link").addEventListener("click", function () {
        openSafeExternal(BOOTSTRAP.proUrl);
      });

      function renderProActiveBadge(status) {
        const badge = $("pro-active-badge");
        if (!badge) return;
        if (!status || !status.active) {
          badge.textContent = "";
          badge.classList.add("hidden");
          return;
        }
        const plan = String(status.plan || "Pro");
        const chain = String(status.chain || "usdc");
        const days = Number.isFinite(Number(status.daysRemaining)) ? Number(status.daysRemaining) : 0;
        badge.textContent = "Pro Active: " + plan + " (" + chain + ") — " + days + "d left";
        badge.classList.remove("hidden");
      }

      function renderProPendingCheckout(intent) {
        state.pendingCheckout = intent || null;
        const box = $("pro-quote-box");
        const clearBtn = $("btn-pro-clear-quote");
        if (!intent) {
          box.classList.add("hidden");
          clearBtn.classList.add("hidden");
          return;
        }
        $("pro-checkout-chain").value = intent.chain || "base";
        $("pro-checkout-plan").value = intent.plan || "30d";
        $("pro-quote-amount").textContent = String(intent.exactAmountUsdc || "") + " USDC";
        const chainName = intent.chain === "solana" ? "Solana" : intent.chain === "arbitrum" ? "Arbitrum" : "Base";
        $("pro-quote-chain-label").textContent = chainName + " USDC Receiver";
        $("pro-quote-receiver").textContent = String(intent.receiver || "");
        const expText = intent.expiresAt ? " Expires " + String(intent.expiresAt).slice(11, 19) + " UTC." : "";
        $("pro-quote-expiry").textContent = "Send the exact 6-decimal amount to cryptographically bind your session." + expText;
        box.classList.remove("hidden");
        clearBtn.classList.remove("hidden");
        $("pro-checkout-details").open = true;
      }

      $("btn-pro-quote").addEventListener("click", function () {
        $("btn-pro-quote").disabled = true;
        $("pro-quote-status").textContent = "Generating bound 6-decimal USDC quote...";
        vscode.postMessage({
          type: "proCheckout",
          chain: $("pro-checkout-chain").value,
          plan: $("pro-checkout-plan").value,
          payerAddress: $("pro-checkout-payer").value.trim()
        });
      });
      $("btn-pro-clear-quote").addEventListener("click", function () {
        $("pro-checkout-tx").value = "";
        $("pro-quote-status").textContent = "";
        $("pro-activate-status").textContent = "";
        renderProPendingCheckout(null);
        vscode.postMessage({ type: "proClearCheckout" });
      });
      $("btn-pro-copy-amount").addEventListener("click", function () {
        if (state.pendingCheckout && state.pendingCheckout.exactAmountUsdc) {
          vscode.postMessage({ type: "copyText", text: String(state.pendingCheckout.exactAmountUsdc) });
        }
      });
      $("btn-pro-copy-receiver").addEventListener("click", function () {
        if (state.pendingCheckout && state.pendingCheckout.receiver) {
          vscode.postMessage({ type: "copyText", text: String(state.pendingCheckout.receiver) });
        }
      });
      $("btn-pro-pay-wallet").addEventListener("click", function () {
        const c = state.pendingCheckout;
        if (!c || !c.receiver) return;
        const micros = c.exactAmountMicros || Math.round(Number(c.exactAmountUsdc || 0) * 1e6);
        const qs = new URLSearchParams({
          payChain: String(c.chain || "base"),
          payMicros: String(micros),
          payTo: String(c.receiver),
          payAmount: String(c.exactAmountUsdc || ""),
          payPlan: String(c.plan || "30d"),
          payIntent: String(c.intentId || "ide_handoff")
        });
        openSafeExternal("https://monitor.monis.dpdns.org/?" + qs.toString());
      });
      $("btn-pro-activate").addEventListener("click", function () {
        const txHash = $("pro-checkout-tx").value.trim();
        if (!txHash) {
          $("pro-activate-status").textContent = "Error: Paste your on-chain txHash / transaction signature.";
          return;
        }
        $("btn-pro-activate").disabled = true;
        $("pro-activate-status").textContent = "Verifying on-chain USDC transfer...";
        vscode.postMessage({
          type: "proActivate",
          intentId: state.pendingCheckout ? state.pendingCheckout.intentId : "",
          txHash: txHash
        });
      });
      $("btn-hb-create").addEventListener("click", function () {
        $("hb-status").textContent = "Creating heartbeat monitor...";
        vscode.postMessage({
          type: "createHeartbeat",
          payload: {
            name: $("hb-name").value.trim(),
            cronExpression: $("hb-cron").value.trim(),
            expectedIntervalSec: Number($("hb-interval").value) || 3600,
            gracePeriodSec: Number($("hb-grace").value) || 300,
            webhookUrl: $("hb-webhook").value.trim(),
            timeZone: state.currentTz
          }
        });
      });
      $("btn-hb-ping-ok").addEventListener("click", function () {
        $("hb-ping-status").textContent = "Sending OK ping...";
        vscode.postMessage({ type: "sendTestPing", slug: $("hb-ping-slug").value.trim(), fail: false });
      });
      $("btn-hb-ping-fail").addEventListener("click", function () {
        $("hb-ping-status").textContent = "Sending fail ping...";
        vscode.postMessage({ type: "sendTestPing", slug: $("hb-ping-slug").value.trim(), fail: true });
      });

      window.addEventListener("message", function (event) {
        const msg = event.data;
        if (!msg || typeof msg !== "object") return;

        if (msg.type === "analyzeResult") {
          renderAnalyzeResult(msg.data);
          return;
        }
        if (msg.type === "analyzeError") {
          renderAnalyzeError(msg.error);
          return;
        }
        if (msg.type === "builderPreview") {
          $("builder-explain").textContent = msg.error ? ("Invalid: " + msg.error) : msg.explanation;
          return;
        }
        if (msg.type === "exportResult") {
          renderExportResult(msg.data);
          return;
        }
        if (msg.type === "exportError") {
          $("export-error").textContent = msg.error || "Export failed.";
          $("export-error").classList.remove("hidden");
          $("export-card").classList.add("hidden");
          return;
        }
        if (msg.type === "loadSelection") {
          if (msg.expr) {
            syncExprAcrossTabs(msg.expr);
          }
          switchTab(msg.tab || "parse");
          requestAnalyze();
          return;
        }
        if (msg.type === "proKeyState") {
          state.hasProKey = Boolean(msg.connected);
          $("hb-key-status").textContent = msg.connected
            ? ("Connected (" + (msg.maskedKey || "mcpw_...") + ")")
            : "Not connected";
          if (msg.pendingCheckout !== undefined) {
            renderProPendingCheckout(msg.pendingCheckout || null);
          }
          if (!msg.connected) {
            renderProActiveBadge(null);
            $("hb-list").replaceChildren(
              el("div", { className: "muted" }, "Connect a Pro key above to list and manage cloud heartbeats.")
            );
            $("hb-count").textContent = "0";
          }
          return;
        }
        if (msg.type === "proStatusResult") {
          if (msg.data && msg.data.active) {
            renderProActiveBadge(msg.data);
          } else {
            renderProActiveBadge(null);
          }
          return;
        }
        if (msg.type === "proCheckoutResult") {
          $("btn-pro-quote").disabled = false;
          if (msg.error) {
            $("pro-quote-status").textContent = "Error: " + msg.error;
            return;
          }
          $("pro-quote-status").textContent = "Exact quote bound & saved locally.";
          renderProPendingCheckout(msg.data);
          return;
        }
        if (msg.type === "proCheckoutCleared") {
          renderProPendingCheckout(null);
          return;
        }
        if (msg.type === "proActivateResult") {
          $("btn-pro-activate").disabled = false;
          if (msg.error) {
            $("pro-activate-status").textContent = "Error: " + msg.error;
            return;
          }
          const act = msg.activated || {};
          if (act.apiKey) {
            $("hb-apikey").value = act.apiKey;
          }
          $("pro-checkout-tx").value = "";
          renderProPendingCheckout(null);
          $("pro-checkout-details").open = false;
          $("hb-status").textContent = "Pro key activated & saved (" + (act.plan || "Pro") + ")!";
          if (Array.isArray(msg.heartbeats)) {
            renderHeartbeatList(msg.heartbeats);
          }
          return;
        }
        if (msg.type === "heartbeatsLoaded") {
          $("hb-status").textContent = msg.message || "Heartbeats synced.";
          renderHeartbeatList(msg.heartbeats);
          return;
        }
        if (msg.type === "heartbeatError") {
          $("hb-status").textContent = "Error: " + (msg.error || "Request failed.");
          return;
        }
        if (msg.type === "pingResult") {
          $("hb-ping-status").textContent =
            "HTTP " + msg.data.status + " (" + msg.data.latencyMs + "ms) -> " + msg.data.pingUrl;
          return;
        }
        if (msg.type === "pingError") {
          $("hb-ping-status").textContent = "Ping failed: " + (msg.error || "Unknown error");
          return;
        }
      });

      initTimeZones();
      initPresets();
      initBuilder();
      document.querySelectorAll("[data-companion-url]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var url = btn.getAttribute("data-companion-url");
          if (url) {
            openSafeExternal(url);
          }
        });
      });
      document.querySelectorAll("[data-companion-copy]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var text = btn.getAttribute("data-companion-copy");
          if (text) {
            vscode.postMessage({ type: "copyText", text: text, label: "CLI command" });
          }
        });
      });
      vscode.postMessage({ type: "webviewReady" });
      requestAnalyze();
    })();
  </script>
</body>
</html>`;
}

module.exports = {
  createNonce,
  renderWebviewHtml
};
