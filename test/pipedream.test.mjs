import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import apiclayApp, { MCP_TOOL_NAMES, signMonitorPayload } from "../apiclay.app.mjs";
import searchApisAction from "../actions/search-apis/search-apis.mjs";
import describeApiAction from "../actions/describe-api/describe-api.mjs";
import callApiAction from "../actions/call-api/call-api.mjs";
import extractUrlAction from "../actions/extract-url/extract-url.mjs";
import extractUrlMcpAction from "../actions/extract-url-mcp/extract-url-mcp.mjs";
import listClientAppsAction from "../actions/list-client-apps/list-client-apps.mjs";
import createClientAppAction from "../actions/create-client-app/create-client-app.mjs";
import addClientAppAction from "../actions/add-client-app/add-client-app.mjs";
import updateClientAppAction from "../actions/update-client-app/update-client-app.mjs";
import callClientAppAction from "../actions/call-client-app/call-client-app.mjs";
import manageMonitorsAction from "../actions/manage-monitors/manage-monitors.mjs";
import manageWebsetsAction from "../actions/manage-websets/manage-websets.mjs";
import getAccountStatusAction from "../actions/get-account-status/get-account-status.mjs";
import getPricingCatalogAction from "../actions/get-pricing-catalog/get-pricing-catalog.mjs";
import manageAutomationsAction from "../actions/manage-automations/manage-automations.mjs";
import importSpecAction from "../actions/import-spec/import-spec.mjs";
import createApiAction from "../actions/create-api/create-api.mjs";
import monitorChangedSource from "../sources/monitor-changed/monitor-changed.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeBoundApp(fetchImpl, auth = { api_key: "apiclay_pd_test", base_url: "https://api.apiclay.com" }) {
  const bound = { $auth: auth };
  for (const [k, fn] of Object.entries(apiclayApp.methods)) {
    bound[k] = fn.bind(bound);
  }
  const origMakeRequest = bound._makeRequest;
  bound._makeRequest = (opts) => origMakeRequest({ ...opts, fetchImpl });
  return bound;
}

function makeDollar() {
  const exports = {};
  return {
    exports,
    export(k, v) {
      exports[k] = v;
    },
  };
}

test("all 17 actions + instant source have valid Pipedream metadata and zero dead /docs URLs", () => {
  assert.equal(MCP_TOOL_NAMES.length, 18);
  assert.ok(fs.existsSync(path.join(ROOT, "LICENSE")), "MIT LICENSE must exist");
  assert.ok(fs.existsSync(path.join(ROOT, "PRIVACY.md")), "PRIVACY.md must exist");
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.match(pkg.author, /ApiClay Team/);
  assert.match(pkg.author, /hello@apiclay\.com/);

  const allActions = [
    searchApisAction,
    describeApiAction,
    callApiAction,
    extractUrlAction,
    extractUrlMcpAction,
    listClientAppsAction,
    createClientAppAction,
    addClientAppAction,
    updateClientAppAction,
    callClientAppAction,
    manageMonitorsAction,
    manageWebsetsAction,
    getAccountStatusAction,
    getPricingCatalogAction,
    manageAutomationsAction,
    importSpecAction,
    createApiAction,
  ];
  for (const act of allActions) {
    assert.ok(act.key.startsWith("apiclay-"), `${act.key} must start with apiclay-`);
    assert.equal(act.type, "action");
    assert.match(act.version, /^\d+\.\d+\.\d+$/);
    assert.match(act.description, /https:\/\/apiclay\.com\//, `${act.key} description should include docs URL`);
    assert.doesNotMatch(act.description, /https:\/\/apiclay\.com\/docs\)/, `${act.key} must not link to dead /docs`);
    assert.ok(act.props && act.props.apiclay);
  }
  assert.equal(typeof monitorChangedSource.hooks.activate, "function");
  assert.equal(typeof monitorChangedSource.hooks.deactivate, "function");
});

test("search, describe, call-api (with X-ApiClay-Async), extract-url, and extract-url-mcp actions work cleanly", async () => {
  const seen = [];
  const mockFetch = async (url, init) => {
    seen.push({ url, method: init.method, headers: init.headers, body: init.body });
    if (url.endsWith("/v1/mcp")) {
      const rpc = JSON.parse(init.body);
      const name = rpc.params.name;
      const data =
        name === "apiclay_search_apis"
          ? { count: 1, results: [{ vendor: "acme-data" }] }
          : name === "apiclay_describe_api"
            ? { vendor: "acme-data", routes: [{ method: "GET", path: "/items" }] }
            : { status: 200, body: "# MCP Extract", body_encoding: "text" };
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: data, isError: false } }),
      };
    }
    if (url.includes("/v1/api/apiclay/extract") && init.method === "POST") {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/x-ndjson" }),
        text: async () => '{"index":0,"url":"https://a.example","status":200,"charged":true,"result":"A"}\n',
      };
    }
    if (url.includes("/v1/api/apiclay/extract")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "text/markdown" }),
        text: async () => "# REST Extract",
      };
    }
    return {
      ok: true,
      status: 202,
      headers: new Headers({ "content-type": "application/json", "x-request-id": "req_pd_1" }),
      text: async () => '{"run_id":"r1"}',
    };
  };

  const apiclay = makeBoundApp(mockFetch);
  const $ = makeDollar();
  assert.equal((await searchApisAction.run.call({ apiclay, query: "acme", limit: 10 }, { $ })).count, 1);
  assert.equal((await describeApiAction.run.call({ apiclay, vendor: "acme-data" }, { $ })).vendor, "acme-data");
  const callRes = await callApiAction.run.call(
    { apiclay, vendor: "acme-data", path: "/v1/search", method: "POST", body: { q: "x" }, asyncMode: true },
    { $ },
  );
  assert.equal(callRes.status, 202);
  assert.equal(seen[2].headers["X-ApiClay-Async"], "true");

  assert.equal(
    (await extractUrlAction.run.call({ apiclay, url: "https://example.com", outputMode: "markdown", renderMode: "auto" }, { $ })).content,
    "# REST Extract",
  );
  assert.equal(
    (await extractUrlAction.run.call({ apiclay, urls: ["https://a.example"], outputMode: "text", renderMode: "static" }, { $ })).count,
    1,
  );
  const mcpExt = await extractUrlMcpAction.run.call(
    { apiclay, url: "https://example.com", format: "markdown", render: "auto", proxyType: "residential", country: "US", capBytes: 2000000 },
    { $ },
  );
  assert.equal(mcpExt.body, "# MCP Extract");
  assert.equal(JSON.parse(seen.at(-1).body).params.name, "apiclay_extract_url");
});

test("monitor-changed source auto-registers/deletes via /v1/monitors hooks and verifies HMAC-SHA256", async () => {
  const hookCalls = [];
  const apiclay = makeBoundApp(async (url, init) => {
    hookCalls.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined });
    if (init.method === "POST") {
      return { ok: true, status: 201, headers: new Headers({ "content-type": "application/json" }), text: async () => JSON.stringify({ monitor_id: "monPd123" }) };
    }
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => JSON.stringify({ deleted: true }) };
  });

  const store = new Map();
  const secret = "whsec_pipedream_secret_123";
  const emitted = [];
  const responses = [];
  const ctx = {
    apiclay,
    db: { get: (k) => store.get(k), set: (k, v) => store.set(k, v) },
    http: { endpoint: "https://eo123.m.pipedream.net", respond: async (r) => responses.push(r) },
    autoManageMonitor: true,
    monitorName: "PD Monitor",
    vendor: "acme-data",
    path: "/prices",
    method: "GET",
    intervalSeconds: 600,
    webhookSecret: secret,
    toleranceSeconds: 300,
    expectedEvent: "monitor.changed",
    $emit: (data, meta) => emitted.push({ data, meta }),
  };

  await monitorChangedSource.hooks.activate.call(ctx);
  assert.equal(hookCalls[0].method, "POST");
  assert.equal(hookCalls[0].url, "https://api.apiclay.com/v1/monitors");
  assert.equal(hookCalls[0].body.webhook.url, "https://eo123.m.pipedream.net");
  assert.equal(store.get("monitorId"), "monPd123");

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    event: "monitor.changed",
    monitor_id: "monPd123",
    name: "PD Monitor",
    vendor: "acme-data",
    path: "prices",
    changed_at: now,
    previous_hash: "h1",
    current_hash: "h2",
    sample: '{"price":19}',
  };
  const bodyRaw = JSON.stringify(payload);
  const sig = signMonitorPayload(secret, now, bodyRaw);

  await monitorChangedSource.run.call(ctx, {
    body: payload,
    bodyRaw,
    headers: {
      "X-ApiClay-Event": "monitor.changed",
      "X-ApiClay-Delivery": "deliv-pd-1",
      "X-ApiClay-Timestamp": String(now),
      "X-ApiClay-Signature-256": sig,
    },
  });
  assert.equal(responses[0].status, 200);
  assert.equal(emitted.length, 1);

  await monitorChangedSource.run.call(ctx, {
    body: { ...payload, vendor: "tampered" },
    bodyRaw: JSON.stringify({ ...payload, vendor: "tampered" }),
    headers: {
      "X-ApiClay-Event": "monitor.changed",
      "X-ApiClay-Delivery": "deliv-pd-2",
      "X-ApiClay-Timestamp": String(now),
      "X-ApiClay-Signature-256": sig,
    },
  });
  assert.equal(responses[1].status, 401);
  assert.equal(emitted.length, 1);

  await monitorChangedSource.hooks.deactivate.call(ctx);
  assert.equal(hookCalls[1].method, "DELETE");
  assert.equal(hookCalls[1].url, "https://api.apiclay.com/v1/monitors/monPd123");
});

test("all ApiClay /v1/ REST actions and Client App validations work cleanly", async () => {
  const seen = [];
  const apiclay = makeBoundApp(async (url, init) => {
    seen.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined });
    if (url.endsWith("/v1/mcp")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: true, status: 200 }, isError: false } }),
      };
    }
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => '{"ok":true,"balance":10.5,"kind_detected":"curl","username":"demo"}' };
  });
  const $ = makeDollar();

  await manageMonitorsAction.run.call({ apiclay, action: "list" }, { $ });
  await manageMonitorsAction.run.call({ apiclay, action: "run", monitorId: "mon1" }, { $ });
  await manageMonitorsAction.run.call({ apiclay, action: "deliveries", monitorId: "mon1" }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "create", webset: { name: "W1", rows: [{ q: "x" }] } }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "rows", websetId: "ws1", offset: 0, limit: 25 }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws1", format: "csv" }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "pause", websetId: "ws1" }, { $ });
  await getAccountStatusAction.run.call({ apiclay, tz: "UTC", includeAnalytics: true }, { $ });
  await getPricingCatalogAction.run.call({ apiclay }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "list" }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "create", automation: { name: "A1" } }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "runs", automationId: "a1", limit: 10 }, { $ });
  await importSpecAction.run.call({ apiclay, content: "curl https://example.com", kind: "curl" }, { $ });
  await createApiAction.run.call({ apiclay, apiPayload: { name: "Demo", status: "PRIVATE", is_active: true } }, { $ });

  assert.ok(seen.some((r) => r.method === "POST" && r.url.endsWith("/v1/monitors/mon1/run")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/websets/ws1/export.csv")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/account/status?tz=UTC&include_analytics=true")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/pricing/catalog")));
  assert.ok(seen.some((r) => r.method === "POST" && r.url.endsWith("/v1/apis") && r.body.status === "PRIVATE" && r.body.is_active === true));
});

test("Forward-compatibility & safety guards: future server enums/caps pass through while URL/CRLF/secret-key/blank guards block", async () => {
  const seen = [];
  const apiclay = makeBoundApp(async (url, init) => {
    const parsedBody = init.body ? JSON.parse(init.body) : undefined;
    seen.push({ method: init.method, url, headers: init.headers, body: parsedBody });
    if (url.endsWith("/v1/import") && parsedBody?.kind === "live_url") {
      return {
        ok: false,
        status: 400,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ code: "LIVE_URL_NOT_SUPPORTED", message: "Paste spec text" }),
      };
    }
    if (url.endsWith("/v1/mcp")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: true, results: [] }, isError: false } }),
      };
    }
    if (url.includes("/v1/api/apiclay/extract") && init.method === "POST") {
      return { ok: true, status: 200, headers: new Headers({ "content-type": "application/x-ndjson" }), text: async () => '{"index":0,"status":200}\n' };
    }
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => '{"ok":true}' };
  });
  const $ = makeDollar();

  // No hardcoded server caps in Pipedream props
  assert.equal(searchApisAction.props.limit.max, undefined);
  assert.equal(updateClientAppAction.props.localCallsPerHour.max, undefined);

  // Future datasource + limit > 50
  await searchApisAction.run.call({ apiclay, datasourceType: "clickhouse", limit: 100 }, { $ });
  assert.deepEqual(seen.at(-1).body.params.arguments, { datasource_type: "clickhouse", limit: 100 });

  // Future proxy "satellite", new html/render mode, async on apiclay/extract, HEAD method
  await callApiAction.run.call(
    {
      apiclay,
      vendor: "apiclay",
      path: "extract",
      method: "HEAD",
      htmlMode: "xml_v2",
      renderMode: "stealth",
      proxyConfig: '{"apiclay":"satellite","cap_bytes":4000000}',
      asyncMode: true,
    },
    { $ },
  );
  assert.equal(seen.at(-1).headers["X-ApiClay-Html"], "xml_v2");
  assert.equal(seen.at(-1).headers["X-ApiClay-Async"], "true");
  assert.equal(JSON.parse(seen.at(-1).headers["X-Proxy-Config"]).apiclay, "satellite");

  // >20 batch URLs + future format/render/proxy
  const urls25 = Array.from({ length: 25 }, (_, i) => `https://example.com/p/${i}`);
  await extractUrlAction.run.call(
    { apiclay, urls: urls25, outputMode: "structured_v2", renderMode: "hybrid", proxyConfig: '{"apiclay":"satellite","cap_bytes":2000000}' },
    { $ },
  );
  assert.equal(seen.at(-1).body.urls.length, 25);

  // Future Client App platform, server-owned vendor/path, localCallsPerHour > 10000, blank omission
  await createClientAppAction.run.call(
    { apiclay, name: "Desktop", platform: "desktop", requestId: "r1", routes: '[{"vendor":"apiclay","method":"GET","path":"__internal/x"}]' },
    { $ },
  );
  assert.equal(seen.at(-1).body.params.arguments.platform, "desktop");

  await updateClientAppAction.run.call(
    { apiclay, appId: "app_1234abcd", localCallsPerHour: 50000, spendAlertCreditsPerDay: "" },
    { $ },
  );
  assert.equal(seen.at(-1).body.params.arguments.local_calls_per_hour, 50000);
  assert.equal("spend_alert_credits_per_day" in seen.at(-1).body.params.arguments, false);

  // Future import kind forwards and propagates server 400
  await assert.rejects(
    () => importSpecAction.run.call({ apiclay, content: "https://example.com", kind: "live_url" }, { $ }),
    /HTTP 400 \(LIVE_URL_NOT_SUPPORTED\): Paste spec text/,
  );

  // Future createApi status, webset export/action/limit
  await createApiAction.run.call({ apiclay, apiPayload: { name: "Future", status: "unlisted" } }, { $ });
  assert.equal(seen.at(-1).body.status, "unlisted");
  await manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws_2026-01", format: "parquet" }, { $ });
  assert.ok(seen.at(-1).url.endsWith("/v1/websets/ws_2026-01/export.parquet"));
  await manageWebsetsAction.run.call({ apiclay, action: "retry", websetId: "ws_2026-01" }, { $ });
  assert.ok(seen.at(-1).url.endsWith("/v1/websets/ws_2026-01/retry"));

  // Safety guards STILL strictly enforced:
  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "../evil", path: "x" }, { $ }));
  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "acme", path: "a/%2e%2e/b" }, { $ }));
  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "acme", path: "x", htmlMode: "markdown\r\nX-Inject: 1" }, { $ }));
  await assert.rejects(() => manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws1", format: "../secret" }, { $ }));
  await assert.rejects(() => callClientAppAction.run.call({ apiclay, appId: "apiclay_secret_123", vendor: "acme", path: "x" }, { $ }), /apiclay_\*/);
  await assert.rejects(() => apiclay.updateClientApp({ appId: "app_1234abcd", localCallsPerHour: true }), /not a boolean/);
  await assert.rejects(() => apiclay.updateClientApp({ appId: "app_1234abcd", spendAlertCreditsPerDay: Number.NaN }), /finite number/);
});
