"use strict";

const vscode = require("vscode");
const {
  extractCronFromSelection,
  parseCron,
  explainCron,
  getNextRuns,
  estimateIntervalSeconds,
  lintCron,
  exportPlatformSnippets,
  validateProApiKey,
  sanitizeExternalUrl,
  listHeartbeats,
  createHeartbeat,
  deleteHeartbeat,
  sendTestPing,
  createProCheckout,
  activateProCheckout,
  getProStatus
} = require("./core");
const { renderWebviewHtml } = require("./webview");

const PRO_KEY_STATE_ID = "cronDevkit.proApiKey";
const PENDING_CHECKOUT_STATE_ID = "cronDevkit.pendingProCheckout";

function isUnexpiredCheckout(intent) {
  if (!intent || typeof intent !== "object" || !intent.intentId || !intent.claimSecret) {
    return false;
  }
  const expMs = typeof intent.expiresAtUnix === "number"
    ? intent.expiresAtUnix * 1000
    : Date.parse(intent.expiresAt || "");
  return Number.isFinite(expMs) ? expMs > Date.now() + 5000 : true;
}

function publicCheckoutView(intent) {
  if (!isUnexpiredCheckout(intent)) return null;
  return {
    intentId: intent.intentId,
    chain: intent.chain,
    plan: intent.plan,
    receiver: intent.receiver,
    usdcContract: intent.usdcContract || "",
    exactAmountUsdc: intent.exactAmountUsdc,
    exactAmountMicros: intent.exactAmountMicros,
    payerAddress: intent.payerAddress || null,
    createdAt: intent.createdAt || "",
    expiresAt: intent.expiresAt || "",
    expiresAtUnix: intent.expiresAtUnix || null
  };
}

function maskApiKey(apiKey) {
  const s = String(apiKey || "");
  if (s.length <= 10) return "mcpw_***";
  return `${s.slice(0, 8)}...${s.slice(-4)}`;
}

function extractHeartbeatList(response) {
  if (Array.isArray(response)) return response;
  if (response && Array.isArray(response.heartbeats)) return response.heartbeats;
  if (response && Array.isArray(response.items)) return response.items;
  if (response && Array.isArray(response.data)) return response.data;
  return [];
}

class CronDevkitViewProvider {
  constructor(context) {
    this._context = context;
    this._view = null;
    this._pending = [];
  }

  resolveWebviewView(webviewView) {
    this._view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this._context.extensionUri]
    };
    webviewView.webview.html = renderWebviewHtml(webviewView.webview);
    webviewView.webview.onDidReceiveMessage((msg) => {
      this._handleMessage(msg).catch((err) => {
        vscode.window.showErrorMessage(`Cron & Heartbeat DevKit: ${err.message}`);
      });
    });
    webviewView.onDidDispose(() => {
      this._view = null;
    });

    if (this._pending.length > 0) {
      const queued = this._pending.splice(0, this._pending.length);
      for (const item of queued) {
        webviewView.webview.postMessage(item);
      }
    }
  }

  postToWebview(payload) {
    if (this._view && this._view.webview) {
      this._view.webview.postMessage(payload);
    } else {
      this._pending.push(payload);
    }
  }

  _getStoredProKey() {
    return String(this._context.globalState.get(PRO_KEY_STATE_ID, "") || "").trim();
  }

  _getPendingCheckout() {
    const raw = this._context.globalState.get(PENDING_CHECKOUT_STATE_ID, null);
    return isUnexpiredCheckout(raw) ? raw : null;
  }

  async _setPendingCheckout(intent) {
    await this._context.globalState.update(PENDING_CHECKOUT_STATE_ID, intent || null);
  }

  _sendKeyState() {
    const key = this._getStoredProKey();
    this.postToWebview({
      type: "proKeyState",
      connected: Boolean(key),
      maskedKey: key ? maskApiKey(key) : "",
      pendingCheckout: publicCheckoutView(this._getPendingCheckout())
    });
  }

  async _pushProStatus(apiKey) {
    const key = String(apiKey !== undefined ? apiKey : this._getStoredProKey() || "").trim();
    if (!key) {
      this.postToWebview({ type: "proStatusResult", data: null });
      return;
    }
    try {
      const data = await getProStatus({ apiKey: key });
      this.postToWebview({ type: "proStatusResult", data });
    } catch (err) {
      this.postToWebview({ type: "proStatusResult", error: err.message });
    }
  }

  async _handleMessage(msg) {
    if (!msg || typeof msg !== "object") return;

    if (msg.type === "webviewReady") {
      this._sendKeyState();
      const key = this._getStoredProKey();
      if (key) {
        this._pushProStatus(key).catch(() => {});
      }
      return;
    }

    if (msg.type === "proStatus") {
      await this._pushProStatus(msg.apiKey);
      return;
    }

    if (msg.type === "analyzeCron") {
      try {
        const parsed = parseCron(String(msg.expr || ""));
        const explanation = explainCron(parsed.expression);
        const lint = lintCron(parsed.expression);
        const nextRuns = getNextRuns(parsed.expression, {
          count: Number(msg.count) || 10,
          timeZone: msg.timeZone || "UTC"
        });
        const estimatedIntervalSec = estimateIntervalSeconds(parsed.canonical);
        this.postToWebview({
          type: "analyzeResult",
          data: {
            parsed,
            explanation,
            lint,
            nextRuns,
            estimatedIntervalSec
          }
        });
      } catch (err) {
        this.postToWebview({ type: "analyzeError", error: err.message });
      }
      return;
    }

    if (msg.type === "previewBuilderCron") {
      try {
        const explanation = explainCron(String(msg.expr || ""));
        this.postToWebview({ type: "builderPreview", explanation });
      } catch (err) {
        this.postToWebview({ type: "builderPreview", error: err.message });
      }
      return;
    }

    if (msg.type === "exportSnippets") {
      try {
        const data = exportPlatformSnippets(
          String(msg.expr || ""),
          String(msg.jobName || "scheduled-job"),
          { heartbeatSlug: msg.heartbeatSlug || "" }
        );
        this.postToWebview({ type: "exportResult", data });
      } catch (err) {
        this.postToWebview({ type: "exportError", error: err.message });
      }
      return;
    }

    if (msg.type === "copyText") {
      const text = String(msg.text || "");
      await vscode.env.clipboard.writeText(text);
      vscode.window.showInformationMessage("Copied to clipboard.");
      return;
    }

    if (msg.type === "insertSnippet") {
      const text = String(msg.text || "");
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        await vscode.env.clipboard.writeText(text);
        vscode.window.showInformationMessage("No active editor — snippet copied to clipboard.");
        return;
      }
      await editor.edit((editBuilder) => {
        editBuilder.replace(editor.selection, text);
      });
      vscode.window.showInformationMessage("Inserted cron snippet into active editor.");
      return;
    }

    if (msg.type === "openExternal") {
      try {
        const cleanUrl = sanitizeExternalUrl(msg.url);
        await vscode.env.openExternal(vscode.Uri.parse(cleanUrl));
      } catch {
        // ignore unsafe or non-https external URLs
      }
      return;
    }

    if (msg.type === "saveProKey") {
      try {
        const cleanKey = validateProApiKey(msg.apiKey);
        await this._context.globalState.update(PRO_KEY_STATE_ID, cleanKey);
        this._sendKeyState();
        const res = await listHeartbeats(cleanKey);
        this.postToWebview({
          type: "heartbeatsLoaded",
          heartbeats: extractHeartbeatList(res),
          message: "Pro key saved and heartbeats synced."
        });
        await this._pushProStatus(cleanKey);
      } catch (err) {
        this.postToWebview({ type: "heartbeatError", error: err.message });
      }
      return;
    }

    if (msg.type === "clearProKey") {
      await this._context.globalState.update(PRO_KEY_STATE_ID, "");
      this._sendKeyState();
      this.postToWebview({ type: "proStatusResult", data: null });
      this.postToWebview({
        type: "heartbeatsLoaded",
        heartbeats: [],
        message: "Pro API key cleared."
      });
      return;
    }

    if (msg.type === "proCheckout") {
      try {
        const quote = await createProCheckout({
          chain: msg.chain,
          plan: msg.plan,
          payerAddress: msg.payerAddress
        });
        const record = {
          intentId: quote.intentId,
          claimSecret: quote.claimSecret,
          chain: quote.chain,
          plan: quote.plan,
          receiver: quote.receiver,
          usdcContract: quote.usdcContract || "",
          exactAmountUsdc: quote.exactAmountUsdc,
          exactAmountMicros: quote.exactAmountMicros,
          payerAddress: quote.payerAddress || null,
          createdAt: quote.createdAt || "",
          expiresAt: quote.expiresAt || "",
          expiresAtUnix: quote.expiresAtUnix || null
        };
        await this._setPendingCheckout(record);
        this.postToWebview({
          type: "proCheckoutResult",
          data: publicCheckoutView(record)
        });
      } catch (err) {
        this.postToWebview({
          type: "proCheckoutResult",
          error: err.message
        });
      }
      return;
    }

    if (msg.type === "proClearCheckout") {
      await this._setPendingCheckout(null);
      this.postToWebview({ type: "proCheckoutCleared" });
      return;
    }

    if (msg.type === "proActivate") {
      const pending = this._getPendingCheckout();
      const intentId = String((pending && pending.intentId) || msg.intentId || "").trim();
      const claimSecret = String((pending && pending.claimSecret) || msg.claimSecret || "").trim();
      try {
        const activated = await activateProCheckout({
          intentId,
          claimSecret,
          txHash: msg.txHash
        });
        const cleanKey = validateProApiKey(activated.apiKey);
        await this._context.globalState.update(PRO_KEY_STATE_ID, cleanKey);
        await this._setPendingCheckout(null);
        this._sendKeyState();
        let heartbeats = [];
        try {
          const res = await listHeartbeats(cleanKey);
          heartbeats = extractHeartbeatList(res);
        } catch {
          heartbeats = [];
        }
        this.postToWebview({
          type: "proActivateResult",
          ok: true,
          activated: {
            apiKey: cleanKey,
            plan: activated.plan,
            chain: activated.chain,
            expiresAt: activated.expiresAt,
            maxMonitors: activated.maxMonitors
          },
          heartbeats
        });
        await this._pushProStatus(cleanKey);
      } catch (err) {
        this.postToWebview({
          type: "proActivateResult",
          error: err.message
        });
      }
      return;
    }

    if (msg.type === "listHeartbeats") {
      try {
        const key = this._getStoredProKey();
        if (!key) {
          throw new Error("Save a Pro API key (mcpw_...) first.");
        }
        const res = await listHeartbeats(key);
        this.postToWebview({
          type: "heartbeatsLoaded",
          heartbeats: extractHeartbeatList(res),
          message: "Heartbeats refreshed."
        });
        await this._pushProStatus(key);
      } catch (err) {
        this.postToWebview({ type: "heartbeatError", error: err.message });
      }
      return;
    }

    if (msg.type === "createHeartbeat") {
      try {
        const key = this._getStoredProKey();
        if (!key) {
          throw new Error("Save a Pro API key (mcpw_...) first.");
        }
        await createHeartbeat(key, msg.payload || {});
        const res = await listHeartbeats(key);
        this.postToWebview({
          type: "heartbeatsLoaded",
          heartbeats: extractHeartbeatList(res),
          message: "Heartbeat monitor created."
        });
      } catch (err) {
        this.postToWebview({ type: "heartbeatError", error: err.message });
      }
      return;
    }

    if (msg.type === "deleteHeartbeat") {
      try {
        const key = this._getStoredProKey();
        if (!key) {
          throw new Error("Save a Pro API key (mcpw_...) first.");
        }
        await deleteHeartbeat(key, msg.id);
        const res = await listHeartbeats(key);
        this.postToWebview({
          type: "heartbeatsLoaded",
          heartbeats: extractHeartbeatList(res),
          message: "Heartbeat monitor deleted."
        });
      } catch (err) {
        this.postToWebview({ type: "heartbeatError", error: err.message });
      }
      return;
    }

    if (msg.type === "sendTestPing") {
      try {
        const key = this._getStoredProKey() || undefined;
        const result = await sendTestPing(msg.slug, {
          fail: Boolean(msg.fail),
          apiKey: key
        });
        this.postToWebview({ type: "pingResult", data: result });
      } catch (err) {
        this.postToWebview({ type: "pingError", error: err.message });
      }
    }
  }
}

function getActiveSelectionText() {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return "";
  const sel = editor.selection;
  if (!sel || sel.isEmpty) {
    return editor.document.lineAt(sel.active.line).text.trim();
  }
  return editor.document.getText(sel).trim();
}

function activate(context) {
  const provider = new CronDevkitViewProvider(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider("cronDevkit.sidebarView", provider, {
      webviewOptions: { retainContextWhenHidden: true }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("cronDevkit.open", async () => {
      await vscode.commands.executeCommand("cronDevkit.sidebarView.focus");
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("cronDevkit.explainSelection", async () => {
      const raw = getActiveSelectionText();
      const expr = extractCronFromSelection(raw);
      await vscode.commands.executeCommand("cronDevkit.sidebarView.focus");
      if (!expr) {
        vscode.window.showWarningMessage("Select a cron expression (e.g. '30 2 * * 1-5' or '@daily') first.");
        return;
      }
      provider.postToWebview({ type: "loadSelection", expr, tab: "parse" });
      try {
        const explanation = explainCron(expr);
        const lint = lintCron(expr);
        const suffix = lint.warningCount > 0 ? ` (${lint.warningCount} lint note${lint.warningCount === 1 ? "" : "s"})` : "";
        vscode.window.showInformationMessage(`Cron: ${explanation}${suffix}`);
      } catch (err) {
        vscode.window.showErrorMessage(`Invalid cron expression "${expr}": ${err.message}`);
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("cronDevkit.nextRunsSelection", async () => {
      const raw = getActiveSelectionText();
      const expr = extractCronFromSelection(raw);
      await vscode.commands.executeCommand("cronDevkit.sidebarView.focus");
      if (!expr) {
        vscode.window.showWarningMessage("Select a cron expression (e.g. '*/15 * * * *') first.");
        return;
      }
      provider.postToWebview({ type: "loadSelection", expr, tab: "parse" });
      try {
        const res = getNextRuns(expr, { count: 3, timeZone: "UTC" });
        if (res.runs.length === 0) {
          vscode.window.showWarningMessage(`Cron "${expr}": ${res.note}`);
          return;
        }
        const first = res.runs[0];
        vscode.window.showInformationMessage(`Next run: ${first.formatted} (${first.relative})`);
      } catch (err) {
        vscode.window.showErrorMessage(`Invalid cron expression "${expr}": ${err.message}`);
      }
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
  CronDevkitViewProvider
};
