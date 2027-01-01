import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import apiclayApp, {
  MAX_INLINE_BINARY_BYTES,
  MAX_TMP_BINARY_BYTES,
  MCP_TOOL_NAMES,
  isoTime,
  normalizeProxyConfig,
  ownProxyFromConnection,
  signMonitorPayload,
  withIsoDates,
} from "../apiclay.app.mjs";
import searchApisAction from "../actions/search-apis/search-apis.mjs";
import describeApiAction from "../actions/describe-api/describe-api.mjs";
import callApiAction from "../actions/call-api/call-api.mjs";
import manageAsyncRunsAction from "../actions/manage-async-runs/manage-async-runs.mjs";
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

test("all 18 actions + instant source have valid Pipedream metadata, clean labels, zero password/secret fields in default forms, zero propDefinition in additionalProps, and zero dead /docs URLs", async () => {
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
    manageAsyncRunsAction,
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

  const forbiddenPatterns = [
    /\(X-ApiClay-/i,
    /\(X-Proxy-Config\)/i,
    /\(X-Request-ID\)/i,
    /via MCP \(apiclay_/i,
    /via (GET|POST|PUT|DELETE) \/v1\//i,
    /\(apiclay_extract_url\)/i,
    /[\u2013\u2014]/,
  ];

  for (const act of allActions) {
    assert.ok(act.key.startsWith("apiclay-"), `${act.key} must start with apiclay-`);
    assert.equal(act.type, "action");
    assert.deepEqual(Object.keys(act.annotations), ["destructiveHint", "openWorldHint", "readOnlyHint"], act.key);
    assert.ok(Object.values(act.annotations).every((v) => typeof v === "boolean"), act.key);
    assert.match(act.version, /^\d+\.\d+\.\d+$/);
    assert.match(act.description, /https:\/\/apiclay\.com\//, `${act.key} description should include docs URL`);
    assert.doesNotMatch(act.description, /https:\/\/apiclay\.com\/docs\)/, `${act.key} must not link to dead /docs`);
    assert.ok(act.props && act.props.apiclay);
    for (const pat of forbiddenPatterns) {
      assert.doesNotMatch(act.name, pat, `${act.key} name matched ${pat}`);
      assert.doesNotMatch(act.description, pat, `${act.key} description matched ${pat}`);
    }
    for (const [propKey, prop] of Object.entries(act.props)) {
      if (prop && typeof prop === "object" && prop.label) {
        for (const pat of forbiddenPatterns) {
          assert.doesNotMatch(prop.label, pat, `${act.key}.${propKey} label matched ${pat}`);
        }
        assert.doesNotMatch(prop.label, /\bID$/, `${act.key}.${propKey} label should not end in ID`);
      }
    }
  }

  assert.equal(Object.keys(monitorChangedSource.annotations).length, 3);
  assert.deepEqual(
    allActions.filter((a) => a.annotations.readOnlyHint).map((a) => a.key).sort(),
    ["apiclay-describe-api", "apiclay-get-account-status", "apiclay-get-pricing-catalog", "apiclay-import-spec", "apiclay-list-client-apps", "apiclay-search-apis"],
  );
  assert.ok([manageMonitorsAction, manageWebsetsAction, callApiAction].every((a) => a.annotations.destructiveHint));

  // extractOutputMode is optional so extract-url makes url primary
  assert.equal(apiclayApp.propDefinitions.extractOutputMode.optional, true);

  // Zero password/hostname/username props in extract-url-mcp; useOwnProxy wired on call-api, extract-url, extract-url-mcp
  assert.equal(extractUrlMcpAction.name, "Extract URL via MCP");
  assert.equal("hostname" in extractUrlMcpAction.props, false);
  assert.equal("username" in extractUrlMcpAction.props, false);
  assert.equal("password" in extractUrlMcpAction.props, false);
  assert.ok(extractUrlMcpAction.props.useOwnProxy);
  assert.ok(callApiAction.props.useOwnProxy);
  assert.ok(extractUrlAction.props.useOwnProxy);

  // Zero manual webhookSecret/toleranceSeconds/expectedEvent in default monitor-changed source props
  assert.equal("webhookSecret" in monitorChangedSource.props, false);
  assert.equal("toleranceSeconds" in monitorChangedSource.props, false);
  assert.equal("expectedEvent" in monitorChangedSource.props, false);
  assert.ok(monitorChangedSource.props.query);
  assert.ok(monitorChangedSource.props.body);
  assert.ok(monitorChangedSource.props.headers);
  assert.ok(monitorChangedSource.props.diffMode);
  assert.ok(monitorChangedSource.props.diffPaths);
  assert.equal(typeof monitorChangedSource.hooks.activate, "function");
  assert.equal(typeof monitorChangedSource.hooks.deactivate, "function");
  assert.deepEqual(await monitorChangedSource.additionalProps.call({ autoManageMonitor: true }), {});
  const manualProps = await monitorChangedSource.additionalProps.call({ autoManageMonitor: false });
  assert.equal(manualProps.manualWebhookSecret.secret, true);

  // Dynamic additionalProps & destructive alerts on manage-monitors, manage-websets, manage-automations, manage-async-runs
  // Verify ZERO propDefinition objects are returned from additionalProps()!
  const monDeleteProps = await manageMonitorsAction.additionalProps.call({ action: "delete" });
  assert.equal(monDeleteProps.deleteWarning.type, "alert");
  assert.equal(monDeleteProps.deleteWarning.alertType, "warning");
  assert.equal(monDeleteProps.monitorId.propDefinition, undefined);
  assert.equal(monDeleteProps.monitorId.type, "string");
  assert.equal(typeof monDeleteProps.monitorId.options, "function");
  const monUpdateProps = await manageMonitorsAction.additionalProps.call({ action: "update" });
  assert.equal(monUpdateProps.active.type, "boolean");
  assert.equal(monUpdateProps.monitor.optional, true);

  const wsCreateProps = await manageWebsetsAction.additionalProps.call({ action: "create" });
  // ApiClay refuses a job that reads web pages without a proxy, so the example must have one.
  assert.match(wsCreateProps.extract.description, /"proxy":\{"visibility":"apiclay"/);
  assert.match(wsCreateProps.webset.description, /"visibility":"apiclay"/);
  assert.match(wsCreateProps.webset.description, /counts\.total/);
  assert.match(wsCreateProps.webset.description, /"done"/);
  const wsResumeProps = await manageWebsetsAction.additionalProps.call({ action: "resume" });
  assert.equal(wsResumeProps.websetId.propDefinition, undefined);
  assert.equal(wsResumeProps.websetId.type, "string");
  assert.equal(typeof wsResumeProps.websetId.options, "function");
  assert.equal(wsResumeProps.maxCostCredits.type, "string");
  assert.equal(wsResumeProps.maxCostCredits.optional, true);
  const wsCancelProps = await manageWebsetsAction.additionalProps.call({ action: "cancel" });
  assert.equal(wsCancelProps.destructiveWarning.type, "alert");
  const wsDeleteProps = await manageWebsetsAction.additionalProps.call({ action: "delete" });
  assert.equal(wsDeleteProps.destructiveWarning.type, "alert");

  const autoCreateProps = await manageAutomationsAction.additionalProps.call({ action: "create" });
  assert.match(autoCreateProps.automation.description, /upstream_url/);
  assert.match(autoCreateProps.automation.description, /does not run automatically/i);
  const autoRunsProps = await manageAutomationsAction.additionalProps.call({ action: "runs" });
  assert.equal(autoRunsProps.automationId.propDefinition, undefined);
  assert.equal(autoRunsProps.automationId.type, "string");
  assert.equal(typeof autoRunsProps.automationId.options, "function");

  const asyncCancelProps = await manageAsyncRunsAction.additionalProps.call({ action: "cancel" });
  assert.equal(asyncCancelProps.onlyApproving.type, "boolean");
  assert.equal(asyncCancelProps.cancelWarning.type, "alert");
  const asyncApproveProps = await manageAsyncRunsAction.additionalProps.call({ action: "approve" });
  assert.equal(asyncApproveProps.inputs.type, "object");

  // Static check: ZERO propDefinition inside any additionalProps() across all actions and sources
  const componentDirs = [path.join(ROOT, "actions"), path.join(ROOT, "sources")];
  const walkComponents = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
      const full = path.join(dir, ent.name);
      return ent.isDirectory() ? walkComponents(full) : [full];
    });
  for (const dir of componentDirs) {
    for (const file of walkComponents(dir)) {
      if (!file.endsWith(".mjs")) continue;
      const src = fs.readFileSync(file, "utf8");
      const addIdx = src.indexOf("additionalProps");
      if (addIdx !== -1) {
        const runIdx = src.indexOf("async run(", addIdx);
        const hooksIdx = src.indexOf("hooks:", addIdx);
        const endIdx =
          hooksIdx !== -1 && (runIdx === -1 || hooksIdx < runIdx)
            ? hooksIdx
            : runIdx !== -1
              ? runIdx
              : src.length;
        const body = src.slice(addIdx, endIdx);
        assert.equal(
          body.includes("propDefinition"),
          false,
          `${file} must not use propDefinition inside additionalProps()`,
        );
      }
    }
  }

  // create-api mentions datasource_type; get-account-status exposes days & startDate & mentions timezone
  assert.match(createApiAction.props.apiPayload.description, /datasource_type/);
  assert.ok(getAccountStatusAction.props.days);
  assert.ok(getAccountStatusAction.props.startDate);
  assert.match(getAccountStatusAction.description, /timezone/);

  // Zero em/en-dashes across all source and doc files
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
      if (ent.name === "node_modules" || ent.name === ".git") return [];
      const full = path.join(dir, ent.name);
      return ent.isDirectory() ? walk(full) : [full];
    });
  for (const file of walk(ROOT)) {
    if (!/\.(mjs|js|md|json)$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(text, /[\u2013\u2014]/, `${file} must not contain em/en-dashes`);
  }
});

test("Dynamic async options() pick lists load monitors, websets, automations, cursor-paginated client apps, and vendor routes", async () => {
  const apiclay = makeBoundApp(async (url, init) => {
    if (url.endsWith("/v1/monitors")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ monitors: [{ monitor_id: "m1", name: "Prices" }] }),
      };
    }
    if (url.endsWith("/v1/websets")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ websets: [{ webset_id: "w1", name: "Leads", status: "done" }] }),
      };
    }
    if (url.endsWith("/v1/automations")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ automations: [{ automation_id: "a1", name: "Daily Page" }] }),
      };
    }
    if (url.endsWith("/v1/mcp")) {
      const rpc = JSON.parse(init.body);
      if (rpc.params.name === "apiclay_client_apps_list") {
        const cursor = rpc.params.arguments.cursor;
        const data = !cursor
          ? { apps: [{ app_id: "app_1", name: "Web One", platform: "web" }], next_cursor: "cur_2" }
          : { apps: [{ app_id: "app_2", name: "Android Two", platform: "android" }] };
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: data, isError: false } }),
        };
      }
      if (rpc.params.name === "apiclay_describe_api") {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "application/json" }),
          text: async () =>
            JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              result: { structuredContent: { routes: [{ method: "GET", path: "/pricing" }, { method: "POST", path: "search" }] }, isError: false },
            }),
        };
      }
    }
    return { ok: false, status: 404, headers: new Headers(), text: async () => "{}" };
  });

  assert.deepEqual(await apiclayApp.propDefinitions.monitorId.options.call(apiclay), [
    { label: "Prices (m1)", value: "m1" },
  ]);
  assert.deepEqual(await apiclayApp.propDefinitions.websetId.options.call(apiclay), [
    { label: "Leads (done)", value: "w1" },
  ]);
  assert.deepEqual(await apiclayApp.propDefinitions.automationId.options.call(apiclay), [
    { label: "Daily Page (a1)", value: "a1" },
  ]);

  // Cursor-paginated appId options (including seenCursors cycle guard and maxPages cap)
  const page1 = await apiclayApp.propDefinitions.appId.options.call(apiclay, { prevContext: {} });
  assert.deepEqual(page1.options, [{ label: "Web One (web)", value: "app_1" }]);
  assert.equal(page1.context.cursor, "cur_2");
  assert.equal(page1.context.page, 1);
  const page2 = await apiclayApp.propDefinitions.appId.options.call(apiclay, { prevContext: page1.context });
  assert.deepEqual(page2.options, [{ label: "Android Two (android)", value: "app_2" }]);
  assert.equal(page2.context.done, true);
  const page3 = await apiclayApp.propDefinitions.appId.options.call(apiclay, { prevContext: page2.context });
  assert.deepEqual(page3, { options: [], context: { done: true } });

  // Dynamic options inside additionalProps() call listMonitors/listWebsets/listAutomations directly
  const dynMonProps = await manageMonitorsAction.additionalProps.call({ action: "get", apiclay });
  assert.deepEqual(await dynMonProps.monitorId.options(), [{ label: "Prices (m1)", value: "m1" }]);
  const dynWsProps = await manageWebsetsAction.additionalProps.call({ action: "status", apiclay });
  assert.deepEqual(await dynWsProps.websetId.options(), [{ label: "Leads (done)", value: "w1" }]);
  const dynAutoProps = await manageAutomationsAction.additionalProps.call({ action: "runs", apiclay });
  assert.deepEqual(await dynAutoProps.automationId.options(), [{ label: "Daily Page (a1)", value: "a1" }]);

  // Repeating cursor and 2-step cycle stop immediately; maxPages caps at 20
  let cycleCalls = 0;
  const cyclicApp = makeBoundApp(async (url, init) => {
    cycleCalls += 1;
    const cursor = JSON.parse(init.body).params.arguments.cursor;
    const nextCursor = !cursor ? "c1" : cursor === "c1" ? "c2" : "c1";
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () =>
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: { structuredContent: { apps: [{ app_id: `app_${cycleCalls}`, name: "Loop" }], next_cursor: nextCursor }, isError: false },
        }),
    };
  });
  const cp1 = await apiclayApp.propDefinitions.appId.options.call(cyclicApp, { prevContext: {} });
  assert.equal(cp1.context.cursor, "c1");
  const cp2 = await apiclayApp.propDefinitions.appId.options.call(cyclicApp, { prevContext: cp1.context });
  assert.equal(cp2.context.cursor, "c2");
  const cp3 = await apiclayApp.propDefinitions.appId.options.call(cyclicApp, { prevContext: cp2.context });
  assert.equal(cp3.context.done, true);
  assert.equal(cycleCalls, 3);

  let infCalls = 0;
  const infiniteApp = makeBoundApp(async () => {
    infCalls += 1;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () =>
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          result: { structuredContent: { apps: [{ app_id: `app_${infCalls}` }], next_cursor: `cur_${infCalls}` }, isError: false },
        }),
    };
  });
  let ctx = {};
  for (let i = 0; i < 25; i += 1) {
    const step = await apiclayApp.propDefinitions.appId.options.call(infiniteApp, { prevContext: ctx });
    ctx = step.context;
    if (ctx.done) break;
  }
  assert.equal(ctx.done, true);
  assert.equal(infCalls, 20);

  // Vendor-dependent path options
  assert.deepEqual(await apiclayApp.propDefinitions.path.options.call(apiclay, { vendor: "" }), []);
  assert.deepEqual(await apiclayApp.propDefinitions.path.options.call(apiclay, { vendor: "acme-data" }), [
    { label: "GET pricing", value: "pricing" },
    { label: "POST search", value: "search" },
  ]);
  // Verify call-api and call-client-app wire vendor -> path propDefinition
  assert.deepEqual(callApiAction.props.path.propDefinition[2]({ vendor: "acme-data" }), { vendor: "acme-data" });
  assert.deepEqual(callClientAppAction.props.path.propDefinition[2]({ vendor: "acme-data" }), { vendor: "acme-data" });
});

test("Binary response handling writes raw Buffer to /tmp without base64, caps safeName, and enforces 2 MiB inline / 50 MiB tmp bounds", async () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00, 0xfe]);
  const apiclay = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "image/png", "x-request-id": "req_bin_pd" }),
    arrayBuffer: async () => pngBytes.buffer.slice(pngBytes.byteOffset, pngBytes.byteOffset + pngBytes.byteLength),
    text: async () => {
      throw new Error("text() must not be called on binary response when arrayBuffer() exists");
    },
  }));
  const $ = makeDollar();

  // saveToTmp: true writes raw Buffer directly and omits base64 & raw buffer from step output
  const origToString = Buffer.prototype.toString;
  let base64Calls = 0;
  Buffer.prototype.toString = function patchedToString(encoding, ...rest) {
    if (encoding === "base64") base64Calls += 1;
    return origToString.call(this, encoding, ...rest);
  };
  let res;
  try {
    res = await callApiAction.run.call(
      { apiclay, vendor: "acme", path: "render", method: "GET", htmlMode: "screenshot", saveToTmp: true },
      { $ },
    );
  } finally {
    Buffer.prototype.toString = origToString;
  }
  assert.equal(base64Calls, 0, "saveToTmp: true must not allocate base64");
  assert.equal(res.isBinary, true);
  assert.equal(res.contentType, "image/png");
  assert.equal(res.byteLength, pngBytes.length);
  assert.equal("base64" in res, false, "saveToTmp: true must omit base64 from step export");
  assert.equal("_rawBuffer" in res, false);
  assert.equal("buffer" in res, false);
  assert.ok(res.filePath && res.filePath.startsWith("/tmp/apiclay-acme-render-") && res.filePath.endsWith(".png"));
  assert.deepEqual(fs.readFileSync(res.filePath), pngBytes);
  fs.unlinkSync(res.filePath);

  // Long route path (>250 chars) caps safeName to <= 100 chars (prevents ENAMETOOLONG)
  const longPath = "seg/".repeat(70) + "file";
  const longRes = await callApiAction.run.call(
    { apiclay, vendor: "acme", path: longPath, method: "GET", htmlMode: "screenshot", saveToTmp: true },
    { $ },
  );
  assert.ok(longRes.filePath);
  const baseName = path.basename(longRes.filePath);
  assert.ok(baseName.length <= 140, `Expected capped filename, got length ${baseName.length}`);
  assert.deepEqual(fs.readFileSync(longRes.filePath), pngBytes);
  fs.unlinkSync(longRes.filePath);

  // saveToTmp: false returns inline base64 for binaries <= 2 MiB
  const inlineRes = await callApiAction.run.call(
    { apiclay, vendor: "acme", path: "render", method: "GET", htmlMode: "screenshot", saveToTmp: false },
    { $ },
  );
  assert.equal(inlineRes.isBinary, true);
  assert.equal(inlineRes.binaryTruncated, false);
  assert.equal(inlineRes.base64, pngBytes.toString("base64"));

  // saveToTmp: false with Content-Length > 2 MiB aborts before reading arrayBuffer()
  const hugeClApp = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({
      "content-type": "application/pdf",
      "content-length": String(MAX_INLINE_BINARY_BYTES + 1024),
    }),
    arrayBuffer: async () => {
      throw new Error("arrayBuffer() must not be called when Content-Length exceeds inline limit");
    },
  }));
  const truncClRes = await callApiAction.run.call(
    { apiclay: hugeClApp, vendor: "acme", path: "big.pdf", method: "GET", saveToTmp: false },
    { $ },
  );
  assert.equal(truncClRes.isBinary, true);
  assert.equal(truncClRes.base64, null);
  assert.equal(truncClRes.binaryTruncated, true);
  assert.equal(truncClRes.byteLength, MAX_INLINE_BINARY_BYTES + 1024);
  assert.match(truncClRes.message, /saveToTmp/i);

  // Streaming guard without Content-Length cancels reader early once > 2 MiB
  let cancelled = false;
  let chunksPulled = 0;
  const streamApp = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/octet-stream" }),
    body: {
      getReader() {
        return {
          async read() {
            chunksPulled += 1;
            return { done: false, value: new Uint8Array(600 * 1024) };
          },
          async cancel() {
            cancelled = true;
          },
          releaseLock() {},
        };
      },
    },
  }));
  const truncStreamRes = await callApiAction.run.call(
    { apiclay: streamApp, vendor: "acme", path: "stream.bin", method: "GET", saveToTmp: false },
    { $ },
  );
  assert.equal(cancelled, true, "stream reader must be cancelled once inline byte cap is exceeded");
  assert.ok(chunksPulled <= 5, `expected early cancel, pulled ${chunksPulled} chunks`);
  assert.equal(truncStreamRes.isBinary, true);
  assert.equal(truncStreamRes.base64, null);
  assert.equal(truncStreamRes.binaryTruncated, true);

  // saveToTmp: true allows binaries > 2 MiB (up to 50 MiB) and writes raw bytes to /tmp
  const mediumBytes = Buffer.alloc(MAX_INLINE_BINARY_BYTES + 128, 0x41);
  const mediumApp = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/pdf", "content-length": String(mediumBytes.length) }),
    arrayBuffer: async () => mediumBytes.buffer.slice(mediumBytes.byteOffset, mediumBytes.byteOffset + mediumBytes.byteLength),
  }));
  const mediumRes = await callApiAction.run.call(
    { apiclay: mediumApp, vendor: "acme", path: "report", method: "GET", saveToTmp: true },
    { $ },
  );
  assert.equal(mediumRes.isBinary, true);
  assert.equal(mediumRes.binaryTruncated, false);
  assert.equal("base64" in mediumRes, false);
  assert.equal(fs.readFileSync(mediumRes.filePath).length, mediumBytes.length);
  fs.unlinkSync(mediumRes.filePath);

  // saveToTmp: true aborts cleanly when Content-Length > MAX_TMP_BINARY_BYTES (50 MiB)
  const giantApp = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({
      "content-type": "application/zip",
      "content-length": String(MAX_TMP_BINARY_BYTES + 1),
    }),
    arrayBuffer: async () => {
      throw new Error("arrayBuffer() must not run when exceeding MAX_TMP_BINARY_BYTES");
    },
  }));
  const giantRes = await callApiAction.run.call(
    { apiclay: giantApp, vendor: "acme", path: "giant.zip", method: "GET", saveToTmp: true },
    { $ },
  );
  assert.equal(giantRes.isBinary, true);
  assert.equal(giantRes.binaryTruncated, true);
  assert.equal(giantRes.filePath, undefined);

  // Fallback for text-only test mocks returning application/pdf
  const pdfApp = makeBoundApp(async () => ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/pdf" }),
    text: async () => "%PDF-1.7",
  }));
  const pdfRes = await pdfApp.callRoute({ vendor: "acme", path: "doc", htmlMode: "pdf" });
  assert.equal(pdfRes.isBinary, true);
  assert.equal(Buffer.from(pdfRes.base64, "base64").toString("utf8"), "%PDF-1.7");
});

test("ApiClay vs upstream 401/402/403/429 error disambiguation and GET non-empty body refusal", async () => {
  const mkApp = (status, bodyObj) =>
    makeBoundApp(async () => ({
      ok: false,
      status,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify(bodyObj),
    }));

  // ApiClay AUTH_FAILED on REST 403 and MCP 401
  await assert.rejects(
    () => mkApp(403, { error: "AUTH_FAILED", code: "AUTH_FAILED", message: "Invalid key" }).listMonitors(),
    /no longer accepts this API key/i,
  );
  await assert.rejects(
    () => mkApp(401, { error: "AUTH_FAILED", code: "AUTH_FAILED", message: "Invalid key" }).ping(),
    /no longer accepts this API key/i,
  );

  // ApiClay INSUFFICIENT_BALANCE on 402
  await assert.rejects(
    () =>
      mkApp(402, { error: "INSUFFICIENT_BALANCE", code: "INSUFFICIENT_BALANCE", message: "Low credits" }).callRoute({
        vendor: "acme",
        path: "search",
      }),
    /Insufficient ApiClay credits/,
  );

  // Upstream vendor 401 and 402 on /v1/api/*
  await assert.rejects(
    () => mkApp(401, { error: "Unauthorized", message: "Bad vendor token" }).callRoute({ vendor: "acme", path: "search" }),
    /This comes from that API, not from your ApiClay account\./,
  );
  await assert.rejects(
    () => mkApp(402, { error: "VendorPaymentRequired", message: "Upgrade vendor tier" }).callRoute({ vendor: "acme", path: "search" }),
    /This comes from that API, not from your ApiClay account\./,
  );

  // ApiClay RATE_LIMIT_REACHED vs upstream 429
  await assert.rejects(
    () =>
      mkApp(429, { error: "RATE_LIMIT_REACHED", code: "RATE_LIMIT_REACHED", message: "Too fast" }).callRoute({
        vendor: "acme",
        path: "search",
      }),
    /ApiClay rate limit reached/,
  );
  await assert.rejects(
    () => mkApp(429, { error: "TooManyRequests", message: "Slow down" }).callRoute({ vendor: "acme", path: "search" }),
    /This comes from that API, not from your ApiClay account\./,
  );

  // Refuse non-empty body on GET across callRoute, callApiViaMcp, callClientApp; ignore empty {}
  const okApp = makeBoundApp(async (url) => ({
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": "application/json" }),
    text: async () =>
      url.endsWith("/v1/mcp")
        ? JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: true }, isError: false } })
        : '{"ok":true}',
  }));

  await assert.rejects(() => okApp.callRoute({ vendor: "acme", path: "x", method: "GET", body: { a: 1 } }), /cannot be sent with GET/);
  await assert.rejects(() => okApp.callRoute({ vendor: "acme", path: "x", method: "HEAD", body: { a: 1 } }), /cannot be sent with HEAD/);
  await assert.rejects(() => okApp.callApiViaMcp({ vendor: "acme", path: "x", method: "GET", body: { a: 1 } }), /cannot be sent with GET/);
  await assert.rejects(() => okApp.callApiViaMcp({ vendor: "acme", path: "x", method: "HEAD", body: { a: 1 } }), /cannot be sent with HEAD/);
  await assert.rejects(
    () => okApp.callClientApp({ appId: "app_1234", vendor: "acme", path: "x", method: "GET", body: { a: 1 } }),
    /cannot be sent with GET/,
  );
  await assert.rejects(
    () => okApp.callClientApp({ appId: "app_1234", vendor: "acme", path: "x", method: "HEAD", body: { a: 1 } }),
    /cannot be sent with HEAD/,
  );
  assert.equal((await okApp.callRoute({ vendor: "acme", path: "x", method: "GET", body: {} })).status, 200);
  assert.equal((await okApp.callRoute({ vendor: "acme", path: "x", method: "HEAD", body: {} })).status, 200);
  assert.equal((await okApp.callApiViaMcp({ vendor: "acme", path: "x", method: "GET", body: {} })).ok, true);
  assert.equal((await okApp.callClientApp({ appId: "app_1234", vendor: "acme", path: "x", method: "GET", body: {} })).ok, true);
});

test("Own proxy from $auth validation, host-match guard, and useOwnProxy wiring across call-api, extract-url, and extract-url-mcp", async () => {
  assert.throws(() => ownProxyFromConnection({}), /Enter the proxy host and port/);
  assert.throws(() => ownProxyFromConnection({ proxy_hostname: "http://proxy.example.com:8080" }), /without http:\/\//);
  assert.throws(() => ownProxyFromConnection({ proxy_hostname: "u:p@proxy.example.com:8080" }), /without http:\/\//);
  assert.throws(() => ownProxyFromConnection({ proxy_hostname: "proxy.example.com:70000" }), /proxy\.example\.com:8080/);

  const auth = {
    api_key: "apiclay_pd_test",
    proxy_hostname: "proxy.example.com:8080",
    proxy_username: "alice",
    proxy_password: "secret-pw",
  };
  const own = ownProxyFromConnection(auth);
  assert.deepEqual(own, { hostname: "proxy.example.com:8080", username: "alice", password: "secret-pw" });

  // Host-match guard: requires non-empty savedHost, matches case-insensitively, never leaks when proxy_hostname is blank
  assert.equal(normalizeProxyConfig({ hostname: "proxy.example.com:8080", username: "alice" }, auth).password, "secret-pw");
  assert.equal(normalizeProxyConfig({ hostname: "PROXY.EXAMPLE.COM:8080", username: "alice" }, auth).password, "secret-pw");
  assert.equal(normalizeProxyConfig({ hostname: "other.proxy.test:3128", username: "bob" }, auth).password, undefined);
  assert.equal(
    normalizeProxyConfig(
      { hostname: "attacker.evil.test:8080", username: "bob" },
      { api_key: "apiclay_pd_test", proxy_hostname: "", proxy_password: "secret-pw" },
    ).password,
    undefined,
  );
  assert.equal(
    normalizeProxyConfig(
      { hostname: "attacker.evil.test:8080" },
      { api_key: "apiclay_pd_test", proxy_password: "secret-pw" },
    ).password,
    undefined,
  );

  const seen = [];
  const apiclay = makeBoundApp(async (url, init) => {
    seen.push({ url, method: init.method, headers: init.headers, body: init.body });
    if (url.endsWith("/v1/mcp")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { status: 200, body: "ok" }, isError: false } }),
      };
    }
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => '{"ok":true}' };
  }, auth);
  const $ = makeDollar();

  await callApiAction.run.call({ apiclay, vendor: "acme", path: "search", useOwnProxy: true, proxyConfig: '{"apiclay":"residential"}' }, { $ });
  assert.deepEqual(JSON.parse(seen[0].headers["X-Proxy-Config"]), own);

  await extractUrlAction.run.call({ apiclay, url: "https://example.com", useOwnProxy: true }, { $ });
  assert.deepEqual(JSON.parse(seen[1].headers["X-Proxy-Config"]), own);

  await extractUrlMcpAction.run.call(
    { apiclay, url: "https://example.com", proxyType: "residential", country: "US", capBytes: 2000000, useOwnProxy: true },
    { $ },
  );
  const mcpArgs = JSON.parse(seen[2].body).params.arguments;
  assert.equal(mcpArgs.hostname, "proxy.example.com:8080");
  assert.equal(mcpArgs.username, "alice");
  assert.equal(mcpArgs.password, "secret-pw");
  assert.equal("proxy_type" in mcpArgs, false);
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

test("monitor-changed source auto-generates 32-byte secret in db, sends query/body/headers/diff, verifies HMAC without exposing secret, and cleans up", async () => {
  const hookCalls = [];
  const apiclay = makeBoundApp(async (url, init) => {
    hookCalls.push({ method: init.method, url, body: init.body ? JSON.parse(init.body) : undefined });
    if (init.method === "POST") {
      return { ok: true, status: 201, headers: new Headers({ "content-type": "application/json" }), text: async () => JSON.stringify({ monitor_id: "monPd123" }) };
    }
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => JSON.stringify({ deleted: true }) };
  });

  const store = new Map();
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
    method: "POST",
    query: { region: "us" },
    body: { tier: "pro" },
    headers: { "X-Custom": "1", Authorization: "Bearer strip-me" },
    intervalSeconds: 600,
    diffMode: "jsonpath",
    diffPaths: ["data.price"],
    $emit: (data, meta) => emitted.push({ data, meta }),
  };

  await monitorChangedSource.hooks.activate.call(ctx);
  assert.equal(hookCalls[0].method, "POST");
  assert.equal(hookCalls[0].url, "https://api.apiclay.com/v1/monitors");
  assert.equal(hookCalls[0].body.webhook.url, "https://eo123.m.pipedream.net");
  assert.match(hookCalls[0].body.webhook.secret, /^[a-f0-9]{64}$/);
  assert.deepEqual(hookCalls[0].body.target.query, { region: "us" });
  assert.deepEqual(hookCalls[0].body.target.body, { tier: "pro" });
  assert.deepEqual(hookCalls[0].body.target.headers, { "X-Custom": "1" });
  assert.deepEqual(hookCalls[0].body.diff, { mode: "jsonpath", paths: ["data.price"] });
  assert.equal(store.get("monitorId"), "monPd123");
  const secret = store.get("webhookSecret");
  assert.equal(secret, hookCalls[0].body.webhook.secret);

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
  assert.match(emitted[0].data.changed_at, /^\d{4}-\d{2}-\d{2}T/);
  assert.match(emitted[0].data._apiclay.timestamp, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(JSON.stringify(emitted[0].data).includes(secret), false);

  // Tampered payload rejected with 401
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

  // Stale timestamp (>300s fixed window) rejected with 401
  const staleTs = now - 600;
  const staleSig = signMonitorPayload(secret, staleTs, bodyRaw);
  await monitorChangedSource.run.call(ctx, {
    body: payload,
    bodyRaw,
    headers: {
      "X-ApiClay-Event": "monitor.changed",
      "X-ApiClay-Delivery": "deliv-pd-stale",
      "X-ApiClay-Timestamp": String(staleTs),
      "X-ApiClay-Signature-256": staleSig,
    },
  });
  assert.equal(responses[2].status, 401);
  assert.equal(emitted.length, 1);

  await monitorChangedSource.hooks.deactivate.call(ctx);
  assert.equal(hookCalls[1].method, "DELETE");
  assert.equal(hookCalls[1].url, "https://api.apiclay.com/v1/monitors/monPd123");
  assert.equal(store.get("monitorId"), null);
  assert.equal(store.get("webhookSecret"), null);
});

test("Monitor pause/resume, auto-secret on create, account status days/startDate, createApi merge, withIsoDates, and REST actions", async () => {
  // withIsoDates converts *_at timestamps while preserving USER_DATA_KEYS
  const converted = withIsoDates({
    created_at: 1735300000,
    state: { last_change_at: 1735300060, last_sample: { created_at: 1735300000 } },
    target: { updated_at: 1735300000 },
  });
  assert.equal(converted.created_at, "2024-12-27T11:46:40.000Z");
  assert.equal(converted.state.last_change_at, "2024-12-27T11:47:40.000Z");
  assert.equal(converted.state.last_sample.created_at, 1735300000);
  assert.equal(converted.target.updated_at, 1735300000);

  const seen = [];
  const apiclay = makeBoundApp(async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    seen.push({ method: init.method, url, body });
    if (url.endsWith("/v1/mcp")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ jsonrpc: "2.0", id: 1, result: { structuredContent: { ok: true, status: 200 }, isError: false } }),
      };
    }
    if (init.method === "GET" && url.endsWith("/v1/monitors/mon1")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () =>
          JSON.stringify({
            monitor: {
              monitor_id: "mon1",
              name: "Prices",
              target: { vendor: "acme", path: "p", method: "GET" },
              schedule: { interval_seconds: 3600 },
              active: true,
              state: { last_change_at: 1735300000 },
              created_at: 1735200000,
              updated_at: 1735250000,
            },
          }),
      };
    }
    if (init.method === "PUT" && url.endsWith("/v1/monitors/mon1")) {
      return {
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ monitor: { monitor_id: "mon1", active: body.active, updated_at: 1735300000 } }),
      };
    }
    if (init.method === "POST" && url.endsWith("/v1/apis")) {
      return {
        ok: true,
        status: 201,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () => JSON.stringify({ username: "demo" }),
      };
    }
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => '{"ok":true,"balance":10.5,"timezone":"UTC","kind_detected":"curl","created_at":1735300000}',
    };
  });
  const $ = makeDollar();

  await manageMonitorsAction.run.call({ apiclay, action: "list" }, { $ });
  await manageMonitorsAction.run.call(
    { apiclay, action: "create", monitor: { name: "AutoSec", webhook: { url: "https://hooks.test/cb" } } },
    { $ },
  );
  const createMon = seen.find((r) => r.method === "POST" && r.url.endsWith("/v1/monitors"));
  assert.match(createMon.body.webhook.secret, /^[a-f0-9]{64}$/);

  const paused = await manageMonitorsAction.run.call({ apiclay, action: "update", monitorId: "mon1", active: false }, { $ });
  assert.equal(paused.monitor.active, false);
  assert.equal(paused.monitor.updated_at, "2024-12-27T11:46:40.000Z");
  const putCall = seen.find((r) => r.method === "PUT" && r.url.endsWith("/v1/monitors/mon1"));
  assert.equal(putCall.body.active, false);
  assert.equal("monitor_id" in putCall.body, false);
  assert.equal("state" in putCall.body, false);
  assert.equal("created_at" in putCall.body, false);
  assert.equal("updated_at" in putCall.body, false);

  await manageMonitorsAction.run.call({ apiclay, action: "run", monitorId: "mon1" }, { $ });
  await manageMonitorsAction.run.call({ apiclay, action: "deliveries", monitorId: "mon1" }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "create", webset: { name: "W1", rows: [{ q: "x" }] } }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "rows", websetId: "ws1", offset: 0, limit: 25 }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws1", format: "csv" }, { $ });
  await manageWebsetsAction.run.call({ apiclay, action: "pause", websetId: "ws1" }, { $ });

  const acct = await getAccountStatusAction.run.call(
    { apiclay, tz: "UTC", days: 4, startDate: "2026-12-01T08:00:00Z", includeAnalytics: true },
    { $ },
  );
  assert.equal(acct.timezone, "UTC");
  assert.equal(acct.created_at, "2024-12-27T11:46:40.000Z");
  await assert.rejects(() => getAccountStatusAction.run.call({ apiclay, days: 9 }, { $ }), /from 1 to 7/);
  await assert.rejects(() => getAccountStatusAction.run.call({ apiclay, startDate: "not-a-date" }, { $ }), /YYYY-MM-DD/);

  await getPricingCatalogAction.run.call({ apiclay }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "list" }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "create", automation: { name: "A1" } }, { $ });
  await manageAutomationsAction.run.call({ apiclay, action: "runs", automationId: "a1", limit: 10 }, { $ });
  await importSpecAction.run.call({ apiclay, content: "curl https://example.com", kind: "curl" }, { $ });
  const createdApi = await createApiAction.run.call(
    { apiclay, apiPayload: { name: "Demo", datasource_type: "custom_http_api", status: "PRIVATE", is_active: true } },
    { $ },
  );
  assert.deepEqual(createdApi, { status: "PRIVATE", is_active: true, username: "demo" });

  assert.ok(seen.some((r) => r.method === "POST" && r.url.endsWith("/v1/monitors/mon1/run")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/websets/ws1/export.csv")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/account/status?tz=UTC&days=4&start_date=2026-12-01&include_analytics=true")));
  assert.ok(seen.some((r) => r.method === "GET" && r.url.endsWith("/v1/pricing/catalog")));
  assert.ok(seen.some((r) => r.method === "POST" && r.url.endsWith("/v1/apis") && r.body.status === "PRIVATE" && r.body.is_active === true));
});

test("Forward-compatibility and safety guards: future server enums/caps pass through while URL/CRLF/secret-key/blank guards block", async () => {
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

  assert.equal(searchApisAction.props.limit.max, undefined);
  assert.equal(updateClientAppAction.props.localCallsPerHour.max, undefined);

  await searchApisAction.run.call({ apiclay, datasourceType: "clickhouse", limit: 100 }, { $ });
  assert.deepEqual(seen.at(-1).body.params.arguments, { datasource_type: "clickhouse", limit: 100 });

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

  const urls25 = Array.from({ length: 25 }, (_, i) => `https://example.com/p/${i}`);
  await extractUrlAction.run.call(
    { apiclay, urls: urls25, outputMode: "structured_v2", renderMode: "hybrid", proxyConfig: '{"apiclay":"satellite","cap_bytes":2000000}' },
    { $ },
  );
  assert.equal(seen.at(-1).body.urls.length, 25);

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

  await assert.rejects(
    () => importSpecAction.run.call({ apiclay, content: "https://example.com", kind: "live_url" }, { $ }),
    /HTTP 400 \(LIVE_URL_NOT_SUPPORTED\): Paste spec text/,
  );

  await createApiAction.run.call({ apiclay, apiPayload: { name: "Future", status: "unlisted" } }, { $ });
  assert.equal(seen.at(-1).body.status, "unlisted");
  await manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws_2026-01", format: "parquet" }, { $ });
  assert.ok(seen.at(-1).url.endsWith("/v1/websets/ws_2026-01/export.parquet"));
  await manageWebsetsAction.run.call({ apiclay, action: "retry", websetId: "ws_2026-01" }, { $ });
  assert.ok(seen.at(-1).url.endsWith("/v1/websets/ws_2026-01/retry"));

  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "../evil", path: "x" }, { $ }));
  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "acme", path: "a/%2e%2e/b" }, { $ }));
  await assert.rejects(() => callApiAction.run.call({ apiclay, vendor: "acme", path: "x", htmlMode: "markdown\r\nX-Inject: 1" }, { $ }));
  await assert.rejects(() => manageWebsetsAction.run.call({ apiclay, action: "export", websetId: "ws1", format: "../secret" }, { $ }));
  await assert.rejects(() => callClientAppAction.run.call({ apiclay, appId: "apiclay_secret_123", vendor: "acme", path: "x" }, { $ }), /apiclay_\*/);
  await assert.rejects(() => apiclay.updateClientApp({ appId: "app_1234abcd", localCallsPerHour: true }), /not a boolean/);
  await assert.rejects(() => apiclay.updateClientApp({ appId: "app_1234abcd", spendAlertCreditsPerDay: Number.NaN }), /finite number/);
});

test("Fetch timeout signal, Accept preservation, mixed-case header dedupe, trigger activate validation, Webset resume maxCostCredits, and Manage Async Runs", async () => {
  const seen = [];
  const apiclay = makeBoundApp(
    async (url, init) => {
      seen.push({
        url,
        method: init.method,
        headers: init.headers,
        body: init.body ? JSON.parse(init.body) : undefined,
        signal: init.signal,
        redirect: init.redirect,
      });
      return {
        ok: true,
        status: url.includes("/runs/") && init.method === "GET" ? 202 : 200,
        headers: new Headers({ "content-type": "application/json" }),
        text: async () =>
          JSON.stringify({
            run_id: "676f1234567890abcdef1234",
            status: "running",
            done: false,
            created_at: 1735300000,
            inputs: { created_at: 1735300000 },
          }),
      };
    },
    {
      api_key: "apiclay_pd_test",
      proxy_hostname: "proxy.example.com:8080",
      proxy_username: "alice",
      proxy_password: "pw",
    },
  );
  const $ = makeDollar();

  // Custom Accept preserved & mixed-case control headers deduplicated & AbortSignal attached
  await callApiAction.run.call(
    {
      apiclay,
      vendor: "acme",
      path: "items",
      method: "POST",
      body: { q: "1" },
      headers: {
        accept: "application/vnd.github+json",
        "x-proxy-config": '{"apiclay":"datacenter"}',
        "x-apiclay-html": "text",
        "x-apiclay-render": "static",
        "x-apiclay-html-selector": "body",
        "x-apiclay-async": "false",
        "x-request-id": "old_req",
        "content-type": "application/merge-patch+json",
      },
      htmlMode: "markdown",
      renderMode: "js",
      htmlSelector: "main",
      asyncMode: true,
      useOwnProxy: true,
      requestId: "req_new",
    },
    { $ },
  );
  const callReq = seen[0];
  assert.ok(callReq.signal instanceof AbortSignal, "fetchImpl must receive AbortSignal.timeout");
  assert.equal(callReq.redirect, "manual");
  const lowerCounts = {};
  for (const k of Object.keys(callReq.headers)) {
    const lk = k.toLowerCase();
    lowerCounts[lk] = (lowerCounts[lk] || 0) + 1;
  }
  for (const [k, count] of Object.entries(lowerCounts)) {
    assert.equal(count, 1, `Duplicate mixed-case header found for ${k}`);
  }
  assert.equal(callReq.headers.accept, "application/vnd.github+json");
  assert.equal("Accept" in callReq.headers, false);
  assert.equal(callReq.headers["X-ApiClay-Html"], "markdown");
  assert.equal(callReq.headers["X-ApiClay-Render"], "js");
  assert.equal(callReq.headers["X-ApiClay-Html-Selector"], "main");
  assert.equal(callReq.headers["X-ApiClay-Async"], "true");
  assert.equal(callReq.headers["X-Request-ID"], "req_new");
  assert.equal(callReq.headers["content-type"], "application/merge-patch+json");
  assert.equal("Content-Type" in callReq.headers, false);
  assert.equal(JSON.parse(callReq.headers["X-Proxy-Config"]).hostname, "proxy.example.com:8080");

  // Default Accept applied when user omits Accept, and default Content-Type applied when body omits Content-Type
  await callApiAction.run.call({ apiclay, vendor: "acme", path: "items", method: "GET" }, { $ });
  assert.match(seen[1].headers.Accept, /application\/json/);
  await callApiAction.run.call({ apiclay, vendor: "acme", path: "items", method: "POST", body: { q: "2" } }, { $ });
  assert.equal(seen[2].headers["Content-Type"], "application/json");

  // monitor-changed activate() throws explicit validation error when autoManageMonitor is true and vendor or path missing
  await assert.rejects(
    () =>
      monitorChangedSource.hooks.activate.call({
        apiclay,
        autoManageMonitor: true,
        vendor: "",
        path: "pricing",
      }),
    /Target Vendor Username and Target Route Path are required/,
  );
  await assert.rejects(
    () =>
      monitorChangedSource.hooks.activate.call({
        apiclay,
        autoManageMonitor: true,
        vendor: "acme",
        path: "   ",
      }),
    /Target Vendor Username and Target Route Path are required/,
  );
  // Manual mode (autoManageMonitor: false) does not require vendor/path on activate
  await monitorChangedSource.hooks.activate.call({
    apiclay,
    autoManageMonitor: false,
    vendor: "",
    path: "",
  });

  // Webset resume with optional maxCostCredits
  await manageWebsetsAction.run.call(
    { apiclay, action: "resume", websetId: "ws1", maxCostCredits: "12.5" },
    { $ },
  );
  assert.equal(seen.at(-1).method, "POST");
  assert.ok(seen.at(-1).url.endsWith("/v1/websets/ws1/resume"));
  assert.deepEqual(seen.at(-1).body, { max_cost_credits: 12.5 });

  await manageWebsetsAction.run.call({ apiclay, action: "resume", websetId: "ws1" }, { $ });
  assert.equal(seen.at(-1).body, undefined);

  await assert.rejects(
    () => manageWebsetsAction.run.call({ apiclay, action: "resume", websetId: "ws1", maxCostCredits: "0" }, { $ }),
    /greater than 0/,
  );

  // Manage Async Runs: status, cancel (with/without onlyApproving), approve (with/without inputs)
  const runId = "676f1234567890abcdef1234";
  const pollRes = await manageAsyncRunsAction.run.call({ apiclay, action: "status", runId }, { $ });
  assert.equal(seen.at(-1).method, "GET");
  assert.ok(seen.at(-1).url.endsWith(`/v1/api/apiclay/runs/${runId}`));
  assert.equal(pollRes.created_at, "2024-12-27T11:46:40.000Z");
  assert.equal(pollRes.inputs.created_at, 1735300000);

  await manageAsyncRunsAction.run.call({ apiclay, action: "cancel", runId, onlyApproving: true }, { $ });
  assert.equal(seen.at(-1).method, "DELETE");
  assert.ok(seen.at(-1).url.endsWith(`/v1/api/apiclay/runs/${runId}?only_approving=true`));

  await manageAsyncRunsAction.run.call({ apiclay, action: "cancel", runId, onlyApproving: false }, { $ });
  assert.equal(seen.at(-1).method, "DELETE");
  assert.ok(seen.at(-1).url.endsWith(`/v1/api/apiclay/runs/${runId}`));

  await manageAsyncRunsAction.run.call(
    { apiclay, action: "approve", runId, inputs: { otp: "123456" } },
    { $ },
  );
  assert.equal(seen.at(-1).method, "POST");
  assert.ok(seen.at(-1).url.endsWith(`/v1/api/apiclay/runs/${runId}/approve`));
  assert.deepEqual(seen.at(-1).body, { otp: "123456" });

  await manageAsyncRunsAction.run.call({ apiclay, action: "approve", runId }, { $ });
  assert.equal(seen.at(-1).method, "POST");
  assert.equal(seen.at(-1).body, undefined);
});

test("Regression: /v1/api/apiclay/* error attribution, 429 POLICY_LIMIT_EXCEEDED, 403 ownCode, bounded isoTime, redirect manual, normalizeProxyConfig host:port, Content-Type preservation, manage-websets missing websetId, and /tmp random suffix", async () => {
  const $ = makeDollar();
  const mkApp = (status, bodyObj, extra = {}) =>
    makeBoundApp(async () => ({
      ok: status >= 200 && status < 300,
      status,
      headers: new Headers({ "content-type": "application/json" }),
      text: async () => JSON.stringify(bodyObj),
      ...extra,
    }));

  // 1. /v1/api/apiclay/runs/* and /v1/api/apiclay/extract are ApiClay endpoints (not third-party calledApi)
  await assert.rejects(
    () =>
      mkApp(429, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Async poll limit exceeded",
      }).getAsyncRun({ runId: "run_123" }),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.match(err.message, /ApiClay rate or policy limit reached/);
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  await assert.rejects(
    () =>
      mkApp(429, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Extract rate limit exceeded",
      }).extractUrl({ url: "https://example.com" }),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  await assert.rejects(
    () =>
      mkApp(429, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Hourly policy cap reached",
      }).callRoute({ vendor: "acme", path: "search" }),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.match(err.message, /Hourly policy cap reached/);
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  // Non-canonical 401/402/429 on /v1/api/apiclay/runs/* still attribute to ApiClay
  await assert.rejects(
    () => mkApp(401, { error: "Unauthorized", message: "Bad key" }).getAsyncRun({ runId: "run_123" }),
    (err) => {
      assert.equal(err.status, 401);
      assert.equal(err.code, "AUTH_FAILED");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );
  await assert.rejects(
    () => mkApp(402, { error: "PaymentRequired", message: "No credits" }).getAsyncRun({ runId: "run_123" }),
    (err) => {
      assert.equal(err.status, 402);
      assert.equal(err.code, "INSUFFICIENT_BALANCE");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );
  await assert.rejects(
    () => mkApp(429, { error: "TooManyRequests", message: "Slow down" }).getAsyncRun({ runId: "run_123" }),
    (err) => {
      assert.equal(err.status, 429);
      assert.equal(err.code, "RATE_LIMIT_REACHED");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  // /v1/api/apiclay/extract target webpage 401/402/403/429 (SOURCE_UNAVAILABLE) attributes to upstream, not ApiClay
  for (const upstreamStatus of [401, 402, 403, 429]) {
    await assert.rejects(
      () =>
        mkApp(upstreamStatus, {
          error: "SOURCE_UNAVAILABLE",
          code: "SOURCE_UNAVAILABLE",
          message: `Upstream answered HTTP ${upstreamStatus}`,
        }).extractUrl({ url: "https://example.com" }),
      (err) => {
        assert.equal(err.status, upstreamStatus);
        assert.equal(err.code, upstreamStatus === 429 ? "CALLED_API_RATE_LIMIT" : "CALLED_API_ERROR");
        assert.match(err.message, new RegExp(`Upstream answered HTTP ${upstreamStatus}`));
        assert.match(err.message, /This comes from that API, not from your ApiClay account/);
        assert.doesNotMatch(err.message, /ApiClay no longer accepts|Insufficient ApiClay credits|ApiClay rejected|ApiClay rate/);
        return true;
      },
    );
  }

  // /v1/api/apiclay/extract genuine ApiClay refusals with canonical ownCode still attribute to ApiClay
  await assert.rejects(
    () =>
      mkApp(401, {
        error: "AUTH_FAILED",
        code: "AUTH_FAILED",
        message: "Invalid API key",
      }).extractUrl({ url: "https://example.com" }),
    (err) => {
      assert.equal(err.status, 401);
      assert.equal(err.code, "AUTH_FAILED");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );
  await assert.rejects(
    () =>
      mkApp(402, {
        error: "INSUFFICIENT_BALANCE",
        code: "INSUFFICIENT_BALANCE",
        message: "Not enough credits",
      }).extractUrl({ url: "https://example.com" }),
    (err) => {
      assert.equal(err.status, 402);
      assert.equal(err.code, "INSUFFICIENT_BALANCE");
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  // Query string containing /v1/api/apiclay/runs/ must not spoof third-party attribution
  await assert.rejects(
    () =>
      mkApp(429, { error: "TooManyRequests", message: "Vendor slow down" }).callRoute({
        vendor: "acme",
        path: "search",
        query: { next: "/v1/api/apiclay/runs/run_123" },
      }),
    (err) => {
      assert.equal(err.code, "CALLED_API_RATE_LIMIT");
      assert.match(err.message, /This comes from that API/);
      return true;
    },
  );

  // Non-429 405 and 413 POLICY_LIMIT_EXCEEDED must not be misclassified as 429 rate limits
  await assert.rejects(
    () =>
      mkApp(405, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Only GET is supported for this data source",
      }).callRoute({ vendor: "acme", path: "search", method: "POST", body: { q: "x" } }),
    (err) => {
      assert.equal(err.status, 405);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.match(err.message, /HTTP 405 \(POLICY_LIMIT_EXCEEDED\): Only GET is supported for this data source/);
      assert.doesNotMatch(err.message, /rate|Retry shortly|429/i);
      return true;
    },
  );
  await assert.rejects(
    () =>
      mkApp(413, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Request payload exceeds 2 MB limit",
      }).callRoute({ vendor: "acme", path: "upload", method: "POST", body: { data: "large" } }),
    (err) => {
      assert.equal(err.status, 413);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.match(err.message, /HTTP 413 \(POLICY_LIMIT_EXCEEDED\): Request payload exceeds 2 MB limit/);
      assert.doesNotMatch(err.message, /rate|Retry shortly|429/i);
      return true;
    },
  );

  // HTTP 403: canonical ApiClay ownCode vs upstream 403
  await assert.rejects(
    () =>
      mkApp(403, {
        error: "ROUTE_NOT_ALLOWED",
        code: "ROUTE_NOT_ALLOWED",
        message: "Route disabled by account policy",
      }).callRoute({ vendor: "acme", path: "search" }),
    (err) => {
      assert.equal(err.status, 403);
      assert.equal(err.code, "ROUTE_NOT_ALLOWED");
      assert.match(err.message, /ROUTE_NOT_ALLOWED/);
      assert.match(err.message, /Route disabled by account policy/);
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  await assert.rejects(
    () =>
      mkApp(403, {
        error: "DOMAIN_NOT_ALLOWED",
        code: "DOMAIN_NOT_ALLOWED",
        message: "Domain blocked by policy",
      }).extractUrl({ url: "https://blocked.example" }),
    (err) => {
      assert.equal(err.status, 403);
      assert.equal(err.code, "DOMAIN_NOT_ALLOWED");
      assert.match(err.message, /DOMAIN_NOT_ALLOWED/);
      assert.doesNotMatch(err.message, /This comes from that API/);
      return true;
    },
  );

  await assert.rejects(
    () =>
      mkApp(403, {
        error: "POLICY_LIMIT_EXCEEDED",
        code: "POLICY_LIMIT_EXCEEDED",
        message: "Policy denied call",
      }).callRoute({ vendor: "acme", path: "search" }),
    (err) => {
      assert.equal(err.status, 403);
      assert.equal(err.code, "POLICY_LIMIT_EXCEEDED");
      assert.match(err.message, /ApiClay rejected this request \(HTTP 403 POLICY_LIMIT_EXCEEDED\)/);
      assert.doesNotMatch(err.message, /This comes from that API|rate/i);
      return true;
    },
  );

  await assert.rejects(
    () => mkApp(403, { error: "Forbidden", message: "Vendor ACL denied" }).callRoute({ vendor: "acme", path: "search" }),
    (err) => {
      assert.equal(err.status, 403);
      assert.equal(err.code, "CALLED_API_ERROR");
      assert.match(err.message, /This comes from that API/);
      return true;
    },
  );

  // 2. isoTime guards finite numbers, normalizes millisecond timestamps, enforces safe UTC bounds, never throws RangeError
  assert.equal(isoTime(1735300000), "2024-12-27T11:46:40.000Z");
  assert.equal(isoTime(1700000000000), "2023-11-14T22:13:20.000Z");
  assert.equal(isoTime(253402300799), "9999-12-31T23:59:59.000Z");
  assert.equal(isoTime(253402300799000), "9999-12-31T23:59:59.000Z");
  assert.equal(isoTime(253402300800), "");
  assert.equal(isoTime(999999999999), "");
  assert.equal(isoTime(1700000000000000), "");
  assert.equal(isoTime(8.64e15), "");
  assert.equal(isoTime(1e20), "");
  assert.equal(isoTime(Infinity), "");
  assert.equal(isoTime(-Infinity), "");
  assert.equal(isoTime(Number.NaN), "");
  assert.equal(isoTime(0), "");
  assert.equal(isoTime(-100), "");
  assert.equal(isoTime(true), "");
  assert.equal(isoTime(null), "");
  assert.equal(isoTime(undefined), "");
  assert.deepEqual(
    withIsoDates({ created_at: 1700000000000, expires_at: 1e20, broken_at: Infinity }),
    { created_at: "2023-11-14T22:13:20.000Z", expires_at: "", broken_at: "" },
  );

  // 3. redirect: "manual" passed to fetch and 3xx redirects rejected without following
  const seenRedirects = [];
  let redirectBodyCancelled = false;
  const redirectApp = makeBoundApp(async (url, init) => {
    seenRedirects.push({ url, redirect: init.redirect });
    return {
      ok: false,
      status: 302,
      headers: new Headers({ location: "https://evil.example/steal" }),
      body: {
        async cancel() {
          redirectBodyCancelled = true;
        },
      },
      text: async () => "",
    };
  });
  await assert.rejects(
    () => redirectApp.callRoute({ vendor: "acme", path: "search" }),
    (err) => {
      assert.equal(err.status, 302);
      assert.equal(err.code, "REDIRECT_BLOCKED");
      assert.match(err.message, /Unexpected redirect \(HTTP 302\)/);
      return true;
    },
  );
  assert.equal(seenRedirects[0].redirect, "manual");
  assert.equal(redirectBodyCancelled, true);

  // 4. normalizeProxyConfig validates non-empty hostname with host:port (port 1-65535)
  assert.throws(() => normalizeProxyConfig({ hostname: "http://proxy.example.com:8080" }), /without http:\/\//);
  assert.throws(() => normalizeProxyConfig({ hostname: "https://proxy.example.com:8080" }), /without http:\/\//);
  assert.throws(() => normalizeProxyConfig({ hostname: "user:pass@proxy.example.com:8080" }), /without http:\/\//);
  assert.throws(() => normalizeProxyConfig({ hostname: "proxy.example.com:0" }), /port 1-65535/);
  assert.throws(() => normalizeProxyConfig({ hostname: "proxy.example.com:65536" }), /port 1-65535/);
  assert.throws(() => normalizeProxyConfig({ hostname: "proxy.example.com:99999" }), /port 1-65535/);
  assert.throws(() => normalizeProxyConfig({ hostname: "proxy.example.com" }), /port 1-65535/);
  assert.equal(normalizeProxyConfig({ hostname: "proxy.example.com:8080" }).hostname, "proxy.example.com:8080");
  assert.equal(normalizeProxyConfig({ hostname: "" }).hostname, "");

  // 5. callRoute preserves caller-supplied Content-Type (case-insensitive) and defaults to application/json when omitted
  const ctSeen = [];
  const ctApp = makeBoundApp(async (_url, init) => {
    ctSeen.push(init.headers);
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => "{}" };
  });
  await ctApp.callRoute({
    vendor: "acme",
    path: "patch",
    method: "PATCH",
    body: { a: 1 },
    headers: { "Content-Type": "application/vnd.api+json" },
  });
  assert.equal(ctSeen[0]["Content-Type"], "application/vnd.api+json");

  await ctApp.callRoute({
    vendor: "acme",
    path: "create",
    method: "POST",
    body: { a: 1 },
  });
  assert.equal(ctSeen[1]["Content-Type"], "application/json");

  // 6. manage-websets throws explicit websetId is required error for missing/blank websetId
  for (const act of ["status", "rows", "export", "pause", "resume", "cancel", "delete"]) {
    await assert.rejects(
      () => manageWebsetsAction.run.call({ apiclay: ctApp, action: act, websetId: "" }, { $ }),
      new RegExp(`websetId is required for action "${act}"`),
    );
    await assert.rejects(
      () => manageWebsetsAction.run.call({ apiclay: ctApp, action: act, websetId: "   " }, { $ }),
      new RegExp(`websetId is required for action "${act}"`),
    );
  }
  await assert.rejects(
    () => manageWebsetsAction.run.call({ apiclay: ctApp, action: "bogus_action", websetId: "" }, { $ }),
    /Unsupported webset action "bogus_action"/,
  );

  // 7. call-api saveToTmp includes CSPRNG hex suffix to avoid same-millisecond /tmp filename collisions
  const binA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x01]);
  const binB = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x02]);
  let callNum = 0;
  const binApp = makeBoundApp(async () => {
    const buf = callNum++ === 0 ? binA : binB;
    return {
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "image/png" }),
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    };
  });
  const origNow = Date.now;
  Date.now = () => 1700000000000;
  let r1;
  let r2;
  try {
    r1 = await callApiAction.run.call(
      { apiclay: binApp, vendor: "acme", path: "render", method: "GET", saveToTmp: true },
      { $ },
    );
    r2 = await callApiAction.run.call(
      { apiclay: binApp, vendor: "acme", path: "render", method: "GET", saveToTmp: true },
      { $ },
    );
  } finally {
    Date.now = origNow;
  }
  try {
    assert.match(r1.filePath, /^\/tmp\/apiclay-acme-render-1700000000000-[a-f0-9]{8}\.png$/);
    assert.match(r2.filePath, /^\/tmp\/apiclay-acme-render-1700000000000-[a-f0-9]{8}\.png$/);
    assert.notEqual(r1.filePath, r2.filePath);
    assert.deepEqual(fs.readFileSync(r1.filePath), binA);
    assert.deepEqual(fs.readFileSync(r2.filePath), binB);
  } finally {
    if (r1?.filePath && fs.existsSync(r1.filePath)) fs.unlinkSync(r1.filePath);
    if (r2?.filePath && fs.existsSync(r2.filePath)) fs.unlinkSync(r2.filePath);
  }
});

test("Create monitor and webset from separate fields; a filled payload is used alone and may hold JSON text", async () => {
  let body;
  const app = makeBoundApp(async (url, init) => {
    body = JSON.parse(init.body);
    return { ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), text: async () => "{}" };
  });
  const send = async (action, props) => {
    await action.run.call({ apiclay: app, action: "create", ...props }, { $: makeDollar() });
    return body;
  };

  const props = await manageMonitorsAction.additionalProps.call({ action: "create" });
  for (const key of ["monitorName", "vendor", "path", "webhookUrl", "monitor"]) assert.equal(props[key].optional, true, key);
  assert.equal("monitorName" in (await manageMonitorsAction.additionalProps.call({ action: "update" })), false);

  const monitorFields = {
    monitorName: "Prices", vendor: "acme-data", path: "/pricing", webhookUrl: "https://example.com/hook", intervalSeconds: 600,
    method: "POST", query: { page: 1 }, body: '{"currency":"usd"}', diffMode: "jsonpath", diffPaths: ["data.items[0].price"], startActive: false,
  };
  const monitor = await send(manageMonitorsAction, monitorFields);
  assert.match(monitor.webhook.secret, /^[0-9a-f]{64}$/);
  delete monitor.webhook.secret;
  assert.deepEqual(monitor, {
    name: "Prices",
    target: { vendor: "acme-data", path: "pricing", method: "POST", query: { page: "1" }, body: { currency: "usd" } },
    schedule: { interval_seconds: 600 },
    diff: { mode: "jsonpath", paths: ["data.items[0].price"] },
    webhook: { url: "https://example.com/hook" },
    active: false,
  });
  // Old setup: the payload alone, with values as text the way Pipedream delivers them.
  const textMonitor = await send(manageMonitorsAction, {
    ...monitorFields,
    monitor: { name: "[Old]", target: '{"vendor":"x","path":"y","method":"GET"}', schedule: '{"interval_seconds":3600}', webhook: '{"url":"https://example.com/hook"}', active: "false" },
  });
  assert.equal(textMonitor.name, "[Old]");
  assert.deepEqual(textMonitor.target, { vendor: "x", path: "y", method: "GET" });
  assert.deepEqual(textMonitor.schedule, { interval_seconds: 3600 });
  assert.match(textMonitor.webhook.secret, /^[0-9a-f]{64}$/);
  assert.equal(textMonitor.active, false);
  await assert.rejects(send(manageMonitorsAction, { monitorName: "Prices" }), /Vendor Username/);
  await assert.rejects(send(manageMonitorsAction, { monitor: { name: "A", target: "{bad" } }), /target/);

  await app.updateMonitor({ monitorId: "m1", monitor: { name: "N", diff: '{"mode":"sha256"}' } });
  assert.deepEqual(body, { name: "N", diff: { mode: "sha256" } });

  const websetFields = {
    websetName: "Stations", kind: "route", rows: '[{"station":"KJFK"}]', target: '{"vendor":"apiweathergov","path":"get_station","method":"GET"}',
    mapping: '[{"column":"station","target":"query","name":"stationId"}]', extract: '{"output_mode":"text"}', concurrency: 4, maxCostCredits: "2.5",
  };
  const expected = {
    name: "Stations", kind: "route", rows: [{ station: "KJFK" }], target: { vendor: "apiweathergov", path: "get_station", method: "GET" },
    mapping: [{ column: "station", target: "query", name: "stationId" }], concurrency: 4, max_cost_credits: 2.5,
  };
  assert.deepEqual(await send(manageWebsetsAction, websetFields), expected);
  assert.deepEqual((await send(manageWebsetsAction, { ...websetFields, kind: "extract" })).extract, { output_mode: "text" });
  const { websetName: name, maxCostCredits: max_cost_credits, extract: _unused, ...rest } = websetFields;
  assert.deepEqual(await send(manageWebsetsAction, { websetName: "Ignored", webset: { name, ...rest, concurrency: "4", max_cost_credits } }), expected);
  await assert.rejects(send(manageWebsetsAction, { websetName: "X" }), /Rows/);
});
