import crypto from "node:crypto";

export const DEFAULT_BASE_URL = "https://api.apiclay.com";
export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const WEBHOOK_EVENT = "monitor.changed";

// UI dropdown suggestion lists (never enforced as client-side hard throws; the ApiClay API gateway is authoritative).
export const VALID_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
export const VALID_DATASOURCE_TYPES = [
  "swagger",
  "mongodb",
  "mysql",
  "postgresql",
  "file",
  "excel/csv",
  "airtable",
  "custom_http_api",
  "api_aggregator",
];
export const VALID_EXTRACT_OUTPUT_MODES = [
  "json",
  "page_json",
  "markdown",
  "semantic_tree",
  "text",
  "links",
  "xhr_json",
];
export const VALID_HTML_OUTPUT_MODES = [
  "json",
  "page_json",
  "raw",
  "markdown",
  "semantic_tree",
  "text",
  "links",
  "assets",
  "screenshot",
  "screenshot_full",
  "pdf",
  "xhr_json",
];
export const VALID_RENDER_MODES = ["static", "js", "auto", "networkidle0", "done"];
export const VALID_WAIT_UNTIL_MODES = [
  "load",
  "domcontentloaded",
  "networkidle0",
  "networkidle2",
  "done",
];
export const VALID_APICLAY_PROXY_TYPES = ["residential", "mobile", "isp", "datacenter"];
export const VALID_CLIENT_APP_PLATFORMS = ["web", "ios", "android"];
export const VALID_IMPORT_KINDS = ["auto", "curl", "postman", "openapi", "har", "recorder"];
export const VALID_API_STATUSES = ["public", "private"];
export const VALID_WEBSET_KINDS = ["route", "extract"];
export const VALID_WEBSET_EXPORTS = ["jsonl", "csv"];
export const VALID_WEBSET_ACTIONS = ["pause", "resume", "cancel", "delete"];
export const MCP_TOOL_NAMES = [
  "apiclay_search_apis",
  "apiclay_describe_api",
  "apiclay_call_api",
  "apiclay_client_apps_list",
  "apiclay_client_app_create",
  "apiclay_client_app_add",
  "apiclay_client_app_update",
  "apiclay_client_app_call",
  "apiclay_monitor_list",
  "apiclay_monitor_create",
  "apiclay_monitor_update",
  "apiclay_monitor_delete",
  "apiclay_webset_create",
  "apiclay_webset_status",
  "apiclay_webset_results",
  "apiclay_extract_url",
  "apiclay_import_spec",
  "apiclay_api_create",
];

const FORBIDDEN_HEADERS = new Set([
  "authorization",
  "token",
  "host",
  "cookie",
  "proxy-authorization",
  "content-length",
  "connection",
  "transfer-encoding",
]);

const CONTROL_CHAR_RE = /[\r\n\0-\x1f\x7f]/;
const ENCODED_TRAVERSAL_RE = /%(?:2e|2f|5c)/i;
const HTTP_METHOD_RE = /^[A-Z][A-Z0-9!#$%&'*+.^_`|~-]*$/;
const STRICT_INT_RE = /^\d+$/;

export function assertNoControlChars(value, label) {
  const str = String(value);
  if (CONTROL_CHAR_RE.test(str)) {
    throw new Error(`${label} contains invalid control characters`);
  }
  return str;
}

export function normalizeBaseUrl(baseUrl) {
  const rawStr = String(baseUrl || DEFAULT_BASE_URL);
  assertNoControlChars(rawStr, "ApiClay Base URL");
  const raw = rawStr.trim();
  if (!raw) return DEFAULT_BASE_URL;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid ApiClay Base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("ApiClay Base URL must use https:// or http://");
  }
  if (parsed.username || parsed.password) {
    throw new Error("ApiClay Base URL must not embed credentials");
  }
  return parsed.origin + parsed.pathname.replace(/\/+$/, "");
}

export function validateUrlSegment(value, label = "segment") {
  const raw = String(value ?? "");
  if (CONTROL_CHAR_RE.test(raw)) {
    throw new Error(`Invalid ${label}; contains unsafe control characters`);
  }
  const clean = raw.trim();
  if (!clean) {
    throw new Error(`${label} is required`);
  }
  if (
    /\s/.test(clean) ||
    clean.includes("/") ||
    clean.includes("\\") ||
    clean.includes("?") ||
    clean.includes("#") ||
    clean === "." ||
    clean === ".." ||
    clean.includes("..") ||
    ENCODED_TRAVERSAL_RE.test(clean) ||
    clean.includes("://")
  ) {
    throw new Error(`Invalid ${label}; contains unsafe URL path characters`);
  }
  let decoded;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    throw new Error(`Invalid ${label}; malformed percent-encoding`);
  }
  if (decoded === "." || decoded === ".." || decoded.includes("..") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Invalid ${label}; contains unsafe encoded path characters`);
  }
  return clean;
}

export function validateVendor(vendor) {
  return validateUrlSegment(vendor, "vendor");
}

export function validateClientAppVendor(vendor) {
  return validateUrlSegment(vendor, "vendor");
}

export function validateBridgeId(id, label = "id") {
  return validateUrlSegment(id, label);
}

export function validateAppId(appId) {
  const raw = String(appId ?? "");
  if (CONTROL_CHAR_RE.test(raw)) {
    throw new Error("Invalid app_id; contains control characters");
  }
  const clean = raw.trim();
  if (!clean) throw new Error("app_id is required");
  if (/^apiclay_/i.test(clean)) {
    throw new Error("Do not pass a secret apiclay_* API key where a public app_* Client App ID is expected");
  }
  validateUrlSegment(clean, "app_id");
  if (!clean.startsWith("app_") || clean.length <= 4) {
    throw new Error("Invalid app_id; expected a public Client App ID starting with app_");
  }
  return clean;
}

export function validateClientAppRequestId(requestId) {
  if (requestId === undefined || requestId === null || String(requestId).trim() === "") {
    return `req_${crypto.randomBytes(12).toString("hex")}`;
  }
  const raw = String(requestId);
  assertNoControlChars(raw, "request_id");
  return raw.trim();
}

export function validateHttpMethod(method) {
  const clean = String(method || "GET").trim().toUpperCase();
  if (!clean || !HTTP_METHOD_RE.test(clean)) {
    throw new Error(`Invalid HTTP method "${method}"`);
  }
  return clean;
}

export function parseOptionalInt(value, fieldName) {
  if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
    return undefined;
  }
  if (typeof value === "boolean") {
    throw new Error(`${fieldName} must be an integer, not a boolean`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new Error(`${fieldName} must be a finite integer`);
  }
  return num;
}

export function parseOptionalNumber(value, fieldName) {
  if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
    return undefined;
  }
  if (typeof value === "boolean") {
    throw new Error(`${fieldName} must be a number, not a boolean`);
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new Error(`${fieldName} must be a finite number`);
  }
  return num;
}

export function validateImportKind(kind) {
  if (kind === undefined || kind === null || String(kind).trim() === "") return "auto";
  const raw = String(kind);
  assertNoControlChars(raw, "kind");
  return raw.trim();
}

export function validateApiCreatePayload(payload) {
  const obj = parseJsonObject(payload, "apiPayload");
  if (!obj) throw new Error("API listing JSON payload is required");
  const out = { ...obj };
  if (typeof out.status === "string") out.status = out.status.trim();
  return out;
}

export function parseJsonArray(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`${fieldName} must be valid JSON`);
    }
    if (!Array.isArray(parsed)) throw new Error(`${fieldName} must be a JSON array`);
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON array`);
}

export function normalizeRoutePath(routePath) {
  const rawStr = String(routePath ?? "");
  if (CONTROL_CHAR_RE.test(rawStr)) {
    throw new Error("Route path must not contain control characters");
  }
  const raw = rawStr.trim();
  if (!raw) throw new Error("Route path is required");
  if (/\s/.test(raw) || raw.includes("?") || raw.includes("#") || raw.includes("\\")) {
    throw new Error("Route path must not contain query strings, fragments, backslashes, or whitespace");
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) {
    throw new Error("Route path must be relative to /v1/api/<vendor>/");
  }
  const clean = raw.replace(/^\/+/, "");
  if (!clean) throw new Error("Route path must not be empty");
  for (const seg of clean.split("/")) {
    if (!seg || seg === "." || seg === ".." || ENCODED_TRAVERSAL_RE.test(seg)) {
      throw new Error("Route path contains invalid traversal segment");
    }
    let decoded;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      throw new Error("Route path contains malformed percent-encoding");
    }
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      throw new Error("Route path contains invalid encoded traversal segment");
    }
  }
  return clean;
}

export function normalizeClientAppRoutes(routes, required = false) {
  const arr = parseJsonArray(routes, "routes");
  if (!arr || arr.length === 0) {
    if (required) throw new Error("routes must be a non-empty array of {vendor, method, path} objects");
    return undefined;
  }
  return arr.map((item, idx) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new Error(`routes[${idx}] must be an object with vendor, method, and path`);
    }
    const vendor = validateClientAppVendor(item.vendor);
    const method = validateHttpMethod(item.method);
    const routePath = normalizeRoutePath(item.path);
    return { vendor, method, path: routePath };
  });
}

export function normalizeWebOrigins(origins) {
  if (origins === undefined || origins === null || origins === "") return undefined;
  let arr;
  if (Array.isArray(origins)) {
    arr = origins;
  } else if (typeof origins === "string") {
    const trimmed = origins.trim();
    if (!trimmed) return undefined;
    arr = trimmed.startsWith("[")
      ? parseJsonArray(trimmed, "web_origins")
      : trimmed.split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
  } else {
    throw new Error("web_origins must be an array or newline/comma-separated list");
  }
  if (!arr || arr.length === 0) return undefined;
  return arr.map((origin, idx) => {
    const rawStr = String(origin ?? "");
    assertNoControlChars(rawStr, `web_origins[${idx}]`);
    const clean = rawStr.trim().replace(/\/+$/, "");
    if (!clean) throw new Error(`web_origins[${idx}] must be a non-empty origin string`);
    return clean;
  });
}

export function parseJsonObject(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error(`${fieldName} must be valid JSON`);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`${fieldName} must be a JSON object`);
    }
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON object`);
}

export function sanitizeCustomHeaders(headers) {
  const out = {};
  if (!headers || typeof headers !== "object") return out;
  for (const [k, v] of Object.entries(headers)) {
    const name = String(k || "").trim();
    if (!name || v === undefined || v === null || v === "") continue;
    if (FORBIDDEN_HEADERS.has(name.toLowerCase())) continue;
    const strVal = String(v);
    if (CONTROL_CHAR_RE.test(name) || CONTROL_CHAR_RE.test(strVal)) {
      throw new Error(`Header "${name}" contains control characters`);
    }
    out[name] = strVal;
  }
  return out;
}

export function normalizeProxyConfig(proxyConfig) {
  const obj = parseJsonObject(proxyConfig, "proxyConfig");
  if (!obj) return undefined;
  const clean = { ...obj };
  if (clean.apiclay !== undefined) {
    const proxyType = String(clean.apiclay).trim();
    if (!proxyType) throw new Error("proxy.apiclay must be a non-empty string");
    assertNoControlChars(proxyType, "proxy.apiclay");
    clean.apiclay = proxyType;
  }
  if (clean.cap_bytes !== undefined) {
    const cap = parseOptionalInt(clean.cap_bytes, "cap_bytes");
    if (cap === undefined) delete clean.cap_bytes;
    else clean.cap_bytes = cap;
  }
  if (clean.country !== undefined) {
    const c = String(clean.country).trim();
    if (!c) delete clean.country;
    else {
      assertNoControlChars(c, "proxy.country");
      clean.country = c;
    }
  }
  if (clean.hostname !== undefined) {
    const h = String(clean.hostname).trim();
    assertNoControlChars(h, "proxy.hostname");
    clean.hostname = h;
  }
  assertNoControlChars(JSON.stringify(clean), "proxyConfig");
  return clean;
}

export function parseNdjson(rawText) {
  return String(rawText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, i) => {
      try {
        return JSON.parse(line);
      } catch {
        throw new Error(`Malformed NDJSON at line ${i + 1}`);
      }
    });
}

function getHeaderCaseInsensitive(headers, targetName) {
  if (!headers || typeof headers !== "object") return "";
  const needle = targetName.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === needle) {
      return Array.isArray(v) ? String(v[0] || "") : String(v || "");
    }
  }
  return "";
}

export function signMonitorPayload(secret, timestamp, rawBody) {
  const secretBuf = Buffer.isBuffer(secret) ? secret : Buffer.from(String(secret || ""), "utf8");
  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody || ""), "utf8");
  const prefixBuf = Buffer.from(`${String(timestamp)}.`, "utf8");
  const hex = crypto.createHmac("sha256", secretBuf).update(Buffer.concat([prefixBuf, bodyBuf])).digest("hex");
  return `sha256=${hex}`;
}

export function verifyMonitorWebhook({
  secret,
  headers,
  rawBody,
  toleranceSeconds = 300,
  expectedEvent = WEBHOOK_EVENT,
  nowSeconds = Math.floor(Date.now() / 1000),
}) {
  const cleanSecret = String(secret || "");
  if (!cleanSecret) {
    return { valid: false, reason: "Webhook secret is not configured" };
  }

  const event = getHeaderCaseInsensitive(headers, "x-apiclay-event").trim();
  const deliveryId = getHeaderCaseInsensitive(headers, "x-apiclay-delivery").trim();
  const tsRaw = getHeaderCaseInsensitive(headers, "x-apiclay-timestamp").trim();
  const signature = getHeaderCaseInsensitive(headers, "x-apiclay-signature-256").trim();

  if (expectedEvent && event && event !== expectedEvent) {
    return { valid: false, reason: `Unexpected event "${event}"; expected "${expectedEvent}"`, event, deliveryId };
  }
  if (!tsRaw || !STRICT_INT_RE.test(tsRaw)) {
    return { valid: false, reason: "Missing or invalid X-ApiClay-Timestamp header", event, deliveryId };
  }
  const timestamp = Number.parseInt(tsRaw, 10);
  if (typeof toleranceSeconds === "number" && toleranceSeconds > 0 && Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    return { valid: false, reason: `Webhook timestamp outside ${toleranceSeconds}s tolerance window`, event, deliveryId, timestamp };
  }
  if (!signature || !signature.startsWith("sha256=")) {
    return { valid: false, reason: "Missing or malformed X-ApiClay-Signature-256 header", event, deliveryId, timestamp };
  }

  const bodyBuf = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(typeof rawBody === "string" ? rawBody : JSON.stringify(rawBody ?? {}), "utf8");
  const expected = signMonitorPayload(cleanSecret, tsRaw, bodyBuf);
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signature, "utf8");

  if (expectedBuf.length !== receivedBuf.length || !crypto.timingSafeEqual(expectedBuf, receivedBuf)) {
    return { valid: false, reason: "Webhook HMAC-SHA256 signature mismatch", event, deliveryId, timestamp };
  }

  return {
    valid: true,
    reason: "",
    event: event || WEBHOOK_EVENT,
    deliveryId,
    timestamp,
  };
}

function readHeadersMap(headers) {
  const out = {};
  if (!headers) return out;
  const entries = typeof headers.entries === "function" ? Array.from(headers.entries()) : Object.entries(headers);
  for (const [k, v] of entries) {
    out[k.toLowerCase()] = String(v);
  }
  return out;
}

export default {
  type: "app",
  app: "apiclay",
  propDefinitions: {
    vendor: {
      type: "string",
      label: "Vendor Username",
      description: "Vendor slug returned by Search ApiClay APIs (e.g. `acme-data`).",
    },
    path: {
      type: "string",
      label: "Route Path",
      description: "Route path after `/v1/api/<vendor>/`, or the table name for database/spreadsheet APIs. No query string.",
    },
    method: {
      type: "string",
      label: "HTTP Method",
      description: "HTTP method declared by the route.",
      options: VALID_METHODS,
      default: "GET",
    },
    datasourceType: {
      type: "string",
      label: "Datasource Type",
      description: "Optional ApiClay datasource filter.",
      options: VALID_DATASOURCE_TYPES,
      optional: true,
    },
    htmlMode: {
      type: "string",
      label: "HTML Output Mode (X-ApiClay-Html)",
      description: "Optional HTML conversion format.",
      options: VALID_HTML_OUTPUT_MODES,
      optional: true,
    },
    extractOutputMode: {
      type: "string",
      label: "Output Mode (X-ApiClay-Html)",
      description: "Output representation for URL extraction.",
      options: VALID_EXTRACT_OUTPUT_MODES,
      default: "markdown",
    },
    renderMode: {
      type: "string",
      label: "Render Mode (X-ApiClay-Render)",
      description: "Static HTTP, Headless Browser (JS), or Auto escalation.",
      options: ["auto", "static", "js"],
      default: "auto",
      optional: true,
    },
    waitUntil: {
      type: "string",
      label: "Wait Until (X-ApiClay-Wait-Until)",
      description: "Optional browser wait condition.",
      options: VALID_WAIT_UNTIL_MODES,
      optional: true,
    },
    htmlSelector: {
      type: "string",
      label: "CSS Selector (X-ApiClay-Html-Selector)",
      description: "Optional CSS selector to scope HTML extraction.",
      optional: true,
    },
    proxyConfig: {
      type: "string",
      label: "Proxy Config JSON (X-Proxy-Config)",
      description: 'JSON object such as `{"apiclay":"residential","country":"US","cap_bytes":2000000}` or `{"hostname":"host:port","username":"","password":""}`.',
      optional: true,
    },
    appId: {
      type: "string",
      label: "Client App ID",
      description: "Public Client App ID such as `app_1234abcd`.",
    },
    platform: {
      type: "string",
      label: "Platform",
      description: "Target Client App platform.",
      options: VALID_CLIENT_APP_PLATFORMS,
      default: "web",
    },
    webOrigins: {
      type: "string[]",
      label: "Web Origins",
      description: "Allowed `https://` origins for web apps (localhost works automatically).",
      optional: true,
    },
  },
  methods: {
    _baseUrl() {
      return normalizeBaseUrl(this.$auth?.base_url || DEFAULT_BASE_URL);
    },
    _apiKey() {
      const raw = String(this.$auth?.api_key || "");
      if (CONTROL_CHAR_RE.test(raw)) {
        throw new Error("ApiClay API key contains invalid characters");
      }
      const key = raw.trim();
      if (!key) {
        throw new Error("ApiClay API key is missing in connected account ($auth.api_key)");
      }
      return key;
    },
    _headers(extra = {}) {
      return {
        ...sanitizeCustomHeaders(extra),
        Authorization: `Bearer ${this._apiKey()}`,
      };
    },
    async _makeRequest({ url, method = "GET", headers = {}, body, fetchImpl = globalThis.fetch }) {
      const resp = await fetchImpl(url, {
        method,
        headers,
        body,
      });
      const respHeaders = readHeadersMap(resp.headers);
      const text = await resp.text();
      if (!resp.ok) {
        let message = `HTTP ${resp.status}`;
        try {
          const parsed = JSON.parse(text);
          const code = parsed?.code || parsed?.error?.code || "";
          const detail = parsed?.message || parsed?.error?.message || (typeof parsed?.error === "string" ? parsed.error : "");
          if (code || detail) message = `HTTP ${resp.status}${code ? ` (${code})` : ""}: ${detail}`;
        } catch {
          if (text) message = `HTTP ${resp.status}: ${text.slice(0, 300)}`;
        }
        const err = new Error(message);
        err.status = resp.status;
        throw err;
      }
      return { status: resp.status, headers: respHeaders, text };
    },
    async _mcpRpc(payload, fetchImpl) {
      const { text } = await this._makeRequest({
        url: `${this._baseUrl()}/v1/mcp`,
        method: "POST",
        headers: this._headers({
          "Content-Type": "application/json",
          Accept: "application/json",
          "MCP-Protocol-Version": MCP_PROTOCOL_VERSION,
        }),
        body: JSON.stringify(payload),
        fetchImpl,
      });
      const rpc = JSON.parse(text || "{}");
      if (rpc.error) {
        throw new Error(`ApiClay MCP error (${rpc.error.code}): ${rpc.error.message}`);
      }
      return rpc;
    },
    _unwrapMcpTool(rpc) {
      const result = rpc?.result;
      if (!result || typeof result !== "object") return result;
      let data = result.structuredContent;
      if (data === undefined && Array.isArray(result.content)) {
        const textBlock = result.content.find((b) => b && b.type === "text" && typeof b.text === "string");
        if (textBlock) {
          try {
            data = JSON.parse(textBlock.text);
          } catch {
            data = { text: textBlock.text };
          }
        }
      }
      if (result.isError) {
        const err = data?.error;
        throw new Error(err ? `${err.code || "ERROR"}: ${err.message || "MCP tool failed"}` : "MCP tool error");
      }
      return data !== undefined ? data : result;
    },
    async ping({ fetchImpl } = {}) {
      return this._mcpRpc({ jsonrpc: "2.0", id: 1, method: "ping" }, fetchImpl);
    },
    async searchApis({ query, category, datasourceType, limit = 20, fetchImpl } = {}) {
      const args = {};
      if (query && String(query).trim()) args.query = String(query).trim();
      if (category && String(category).trim()) args.category = String(category).trim();
      if (datasourceType && String(datasourceType).trim()) {
        args.datasource_type = assertNoControlChars(String(datasourceType).trim(), "datasource_type");
      }
      const lim = parseOptionalInt(limit, "limit");
      if (lim !== undefined) args.limit = lim;
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_search_apis", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async describeApi({ vendor, fetchImpl } = {}) {
      const cleanVendor = validateVendor(vendor);
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_describe_api", arguments: { vendor: cleanVendor } },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async callApiViaMcp({ vendor, path, method = "GET", query, body, headers, fetchImpl } = {}) {
      const upperMethod = validateHttpMethod(method);
      const args = {
        vendor: validateVendor(vendor),
        path: normalizeRoutePath(path),
        method: upperMethod,
      };
      const queryObj = parseJsonObject(query, "query");
      if (queryObj && Object.keys(queryObj).length > 0) {
        const strQuery = {};
        for (const [k, v] of Object.entries(queryObj)) {
          if (v !== undefined && v !== null) strQuery[k] = String(v);
        }
        args.query = strQuery;
      }
      if (upperMethod !== "GET") {
        const bodyObj = parseJsonObject(body, "body");
        if (bodyObj !== undefined) args.body = bodyObj;
      }
      const cleanHeaders = sanitizeCustomHeaders(parseJsonObject(headers, "headers"));
      if (Object.keys(cleanHeaders).length > 0) args.headers = cleanHeaders;
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_call_api", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async listClientApps({ appId, cursor, fetchImpl } = {}) {
      const args = {};
      if (appId && String(appId).trim()) args.app_id = validateAppId(appId);
      if (cursor && String(cursor).trim()) args.cursor = String(cursor).trim();
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_client_apps_list", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async createClientApp({ name, platform = "web", routes, webOrigins, requestId, fetchImpl } = {}) {
      const cleanName = String(name || "").trim();
      if (!cleanName) throw new Error("Client App name is required");
      const cleanPlatform = String(platform || "web").trim();
      const args = {
        request_id: validateClientAppRequestId(requestId),
        name: cleanName,
        platform: cleanPlatform,
        routes: normalizeClientAppRoutes(routes, true),
      };
      const origins = normalizeWebOrigins(webOrigins);
      if (origins) args.web_origins = origins;
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_client_app_create", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async addClientApp({ appId, routes, webOrigins, fetchImpl } = {}) {
      const args = { app_id: validateAppId(appId) };
      const cleanRoutes = normalizeClientAppRoutes(routes, false);
      const cleanOrigins = normalizeWebOrigins(webOrigins);
      if (cleanRoutes) args.routes = cleanRoutes;
      if (cleanOrigins) args.web_origins = cleanOrigins;
      if (!cleanRoutes && !cleanOrigins) {
        throw new Error("Provide at least one route or web_origin to add");
      }
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_client_app_add", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async updateClientApp({
      appId,
      paused,
      localCallsPerHour,
      spendAlertCreditsPerDay,
      removeRoutes,
      removeWebOrigins,
      fetchImpl,
    } = {}) {
      const args = { app_id: validateAppId(appId) };
      if (paused !== undefined && paused !== null && paused !== "") {
        if (typeof paused !== "boolean") throw new Error("paused must be a boolean");
        args.paused = paused;
      }
      const lph = parseOptionalInt(localCallsPerHour, "localCallsPerHour");
      if (lph !== undefined) args.local_calls_per_hour = lph;
      const sac = parseOptionalNumber(spendAlertCreditsPerDay, "spendAlertCreditsPerDay");
      if (sac !== undefined) args.spend_alert_credits_per_day = sac;
      const remRoutes = normalizeClientAppRoutes(removeRoutes, false);
      const remOrigins = normalizeWebOrigins(removeWebOrigins);
      if (remRoutes) args.remove_routes = remRoutes;
      if (remOrigins) args.remove_web_origins = remOrigins;
      const hasChange =
        args.paused !== undefined ||
        args.local_calls_per_hour !== undefined ||
        args.spend_alert_credits_per_day !== undefined ||
        args.remove_routes !== undefined ||
        args.remove_web_origins !== undefined;
      if (!hasChange) {
        throw new Error(
          "Provide at least one field to update (paused, localCallsPerHour, spendAlertCreditsPerDay, removeRoutes, or removeWebOrigins)",
        );
      }
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_client_app_update", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async callClientApp({ appId, vendor, path, method = "GET", query, body, fetchImpl } = {}) {
      const upperMethod = validateHttpMethod(method);
      const cleanVendor = validateClientAppVendor(vendor);
      const args = {
        app_id: validateAppId(appId),
        vendor: cleanVendor,
        path: normalizeRoutePath(path),
        method: upperMethod,
      };
      const queryObj = parseJsonObject(query, "query");
      if (queryObj && Object.keys(queryObj).length > 0) {
        const strQuery = {};
        for (const [k, v] of Object.entries(queryObj)) {
          if (v !== undefined && v !== null) strQuery[k] = String(v);
        }
        args.query = strQuery;
      }
      if (upperMethod !== "GET") {
        const bodyObj = parseJsonObject(body, "body");
        if (bodyObj !== undefined) args.body = bodyObj;
      }
      const rpc = await this._mcpRpc(
        {
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "apiclay_client_app_call", arguments: args },
        },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async callRoute({
      vendor,
      path,
      method = "GET",
      query,
      body,
      headers,
      htmlMode,
      renderMode,
      htmlSelector,
      proxyConfig,
      requestId,
      asyncMode,
      fetchImpl,
    } = {}) {
      const cleanVendor = validateVendor(vendor);
      const cleanPath = normalizeRoutePath(path);
      const upperMethod = validateHttpMethod(method);

      const reqHeaders = this._headers({
        ...parseJsonObject(headers, "headers"),
        Accept: "application/json, text/plain;q=0.9, */*;q=0.5",
      });
      if (asyncMode === true) {
        reqHeaders["X-ApiClay-Async"] = "true";
      }
      if (htmlMode && String(htmlMode).trim()) {
        reqHeaders["X-ApiClay-Html"] = assertNoControlChars(String(htmlMode).trim(), "X-ApiClay-Html");
      }
      if (renderMode && String(renderMode).trim()) {
        reqHeaders["X-ApiClay-Render"] = assertNoControlChars(String(renderMode).trim(), "X-ApiClay-Render");
      }
      if (htmlSelector && String(htmlSelector).trim()) {
        reqHeaders["X-ApiClay-Html-Selector"] = assertNoControlChars(String(htmlSelector).trim(), "X-ApiClay-Html-Selector");
      }
      const proxy = normalizeProxyConfig(proxyConfig);
      if (proxy) reqHeaders["X-Proxy-Config"] = JSON.stringify(proxy);
      if (requestId && String(requestId).trim()) {
        reqHeaders["X-Request-ID"] = assertNoControlChars(String(requestId).trim(), "X-Request-ID");
      }

      let url = `${this._baseUrl()}/v1/api/${encodeURIComponent(cleanVendor)}/${cleanPath}`;
      const queryObj = parseJsonObject(query, "query");
      if (queryObj && Object.keys(queryObj).length > 0) {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(queryObj)) {
          if (v !== undefined && v !== null) qs.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
        }
        const enc = qs.toString();
        if (enc) url += `?${enc}`;
      }

      let serializedBody;
      if (upperMethod !== "GET") {
        const bodyObj = parseJsonObject(body, "body");
        if (bodyObj !== undefined) {
          reqHeaders["Content-Type"] = "application/json";
          serializedBody = JSON.stringify(bodyObj);
        }
      }

      const { status, headers: respHeaders, text } = await this._makeRequest({
        url,
        method: upperMethod,
        headers: reqHeaders,
        body: serializedBody,
        fetchImpl,
      });
      const ct = respHeaders["content-type"] || "";
      const data = ct.toLowerCase().includes("json") && text ? JSON.parse(text) : text;
      return {
        vendor: cleanVendor,
        path: cleanPath,
        method: upperMethod,
        status,
        contentType: ct,
        requestId: respHeaders["x-request-id"] || "",
        data,
      };
    },
    async extractUrl({
      url,
      urls,
      outputMode = "markdown",
      renderMode = "auto",
      waitUntil,
      htmlSelector,
      proxyConfig,
      extractSpec,
      fetchImpl,
    } = {}) {
      const cleanOutput = assertNoControlChars(String(outputMode || "markdown").trim(), "X-ApiClay-Html");
      const cleanRender = assertNoControlChars(String(renderMode || "auto").trim(), "X-ApiClay-Render");
      const cleanWait = waitUntil && String(waitUntil).trim()
        ? assertNoControlChars(String(waitUntil).trim(), "X-ApiClay-Wait-Until")
        : "";
      const proxy = normalizeProxyConfig(
        proxyConfig || { apiclay: "residential", country: "US", cap_bytes: 2000000 },
      );
      const specObj = parseJsonObject(extractSpec, "extractSpec");
      const validateTarget = (u) => {
        const rawStr = String(u || "");
        assertNoControlChars(rawStr, "Target URL");
        const s = rawStr.trim();
        const parsed = new URL(s);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error(`Target URL must use http:// or https://: ${s}`);
        }
        return s;
      };

      if (urls !== undefined && urls !== null && urls !== "" && (!Array.isArray(urls) || urls.length > 0)) {
        const list = Array.isArray(urls)
          ? urls
          : String(urls).trim().startsWith("[")
            ? JSON.parse(String(urls).trim())
            : String(urls).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error("Batch extraction requires a non-empty list of URLs");
        }
        const payload = {
          urls: list.map(validateTarget),
          output_mode: cleanOutput,
          render_mode: cleanRender,
          proxy,
        };
        if (cleanWait) payload.wait_until = cleanWait;
        if (htmlSelector && String(htmlSelector).trim()) {
          payload.html_selector = assertNoControlChars(String(htmlSelector).trim(), "htmlSelector");
        }
        if (specObj) payload.extract = specObj;

        const { status, text } = await this._makeRequest({
          url: `${this._baseUrl()}/v1/api/apiclay/extract`,
          method: "POST",
          headers: this._headers({
            "Content-Type": "application/json",
            Accept: "application/x-ndjson, application/json",
          }),
          body: JSON.stringify(payload),
          fetchImpl,
        });
        const results = parseNdjson(text);
        return { batched: true, status, count: results.length, results };
      }

      const target = validateTarget(url);
      const reqHeaders = this._headers({
        "X-ApiClay-Html": cleanOutput,
        "X-ApiClay-Render": cleanRender,
        "X-Proxy-Config": JSON.stringify(proxy),
        Accept: "application/json, text/markdown, text/plain;q=0.9, */*;q=0.5",
      });
      if (cleanWait) reqHeaders["X-ApiClay-Wait-Until"] = cleanWait;
      if (htmlSelector && String(htmlSelector).trim()) {
        reqHeaders["X-ApiClay-Html-Selector"] = assertNoControlChars(String(htmlSelector).trim(), "X-ApiClay-Html-Selector");
      }
      if (specObj) reqHeaders["X-ApiClay-Extract"] = assertNoControlChars(JSON.stringify(specObj), "X-ApiClay-Extract");

      const qs = new URLSearchParams({ url: target });
      const { status, headers: respHeaders, text } = await this._makeRequest({
        url: `${this._baseUrl()}/v1/api/apiclay/extract?${qs.toString()}`,
        method: "GET",
        headers: reqHeaders,
        fetchImpl,
      });
      const ct = respHeaders["content-type"] || "";
      const content = ct.toLowerCase().includes("json") && text ? JSON.parse(text) : text;
      return {
        batched: false,
        url: target,
        outputMode: cleanOutput,
        renderMode: cleanRender,
        status,
        contentType: ct,
        extractCost: respHeaders["x-apiclay-extract-cost"] || "",
        content,
      };
    },
    async _bridgeRequest({ method = "GET", path, query, body, fetchImpl } = {}) {
      assertNoControlChars(path, "API path");
      let url = `${this._baseUrl()}${path}`;
      if (query && typeof query === "object") {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(query)) {
          if (v !== undefined && v !== null && String(v) !== "") qs.set(k, String(v));
        }
        const enc = qs.toString();
        if (enc) url += `?${enc}`;
      }
      const headers = this._headers({ Accept: "application/json" });
      let serialized;
      if ((method === "POST" || method === "PUT" || method === "PATCH") && body !== undefined) {
        headers["Content-Type"] = "application/json";
        serialized = typeof body === "string" ? body : JSON.stringify(body);
      }
      const { status, text } = await this._makeRequest({ url, method, headers, body: serialized, fetchImpl });
      if (!text) return { ok: true, status };
      try {
        return JSON.parse(text);
      } catch {
        return { text, status };
      }
    },
    async extractUrlViaMcp({
      url,
      urls,
      format = "markdown",
      render = "auto",
      selector,
      proxyType,
      country,
      capBytes,
      hostname,
      username,
      password,
      fetchImpl,
    } = {}) {
      const hasUrl = Boolean(url && String(url).trim());
      const hasUrls = Boolean(urls !== undefined && urls !== null && urls !== "" && (!Array.isArray(urls) || urls.length > 0));
      if (hasUrl === hasUrls) throw new Error("Provide either url (single) or urls (batch), not both");
      const args = {};
      if (hasUrl) {
        assertNoControlChars(String(url), "url");
        args.url = String(url).trim();
      } else {
        const list = Array.isArray(urls)
          ? urls
          : String(urls).trim().startsWith("[")
            ? JSON.parse(String(urls).trim())
            : String(urls).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        if (!Array.isArray(list) || list.length === 0) throw new Error("urls must be a non-empty list of URLs");
        args.urls = list.map((u) => {
          assertNoControlChars(String(u), "url");
          return String(u).trim();
        });
      }
      if (format && String(format).trim()) args.format = assertNoControlChars(String(format).trim(), "format");
      if (render && String(render).trim()) args.render = assertNoControlChars(String(render).trim(), "render");
      if (selector && String(selector).trim()) args.selector = assertNoControlChars(String(selector).trim(), "selector");
      if (proxyType && String(proxyType).trim()) {
        args.proxy_type = assertNoControlChars(String(proxyType).trim(), "proxyType");
        if (country && String(country).trim()) args.country = assertNoControlChars(String(country).trim(), "country");
        const cap = parseOptionalInt(capBytes, "capBytes");
        if (cap !== undefined) args.cap_bytes = cap;
      } else if (hostname && String(hostname).trim()) {
        args.hostname = assertNoControlChars(String(hostname).trim(), "hostname");
        args.username = username || "";
        args.password = password || "";
      }
      const rpc = await this._mcpRpc(
        { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "apiclay_extract_url", arguments: args } },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async listMonitors({ fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: "/v1/monitors", fetchImpl });
    },
    async getMonitor({ monitorId, fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}`, fetchImpl });
    },
    async createMonitor({ monitor, fetchImpl } = {}) {
      const obj = parseJsonObject(monitor, "monitor");
      if (!obj) throw new Error("Monitor JSON payload is required");
      return this._bridgeRequest({ method: "POST", path: "/v1/monitors", body: obj, fetchImpl });
    },
    async updateMonitor({ monitorId, monitor, fetchImpl } = {}) {
      const obj = parseJsonObject(monitor, "monitor");
      if (!obj) throw new Error("Monitor JSON payload is required");
      return this._bridgeRequest({
        method: "PUT",
        path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}`,
        body: obj,
        fetchImpl,
      });
    },
    async deleteMonitor({ monitorId, fetchImpl } = {}) {
      return this._bridgeRequest({ method: "DELETE", path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}`, fetchImpl });
    },
    async runMonitor({ monitorId, fetchImpl } = {}) {
      return this._bridgeRequest({ method: "POST", path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}/run`, fetchImpl });
    },
    async listMonitorDeliveries({ monitorId, fetchImpl } = {}) {
      return this._bridgeRequest({
        method: "GET",
        path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}/deliveries`,
        fetchImpl,
      });
    },
    async listWebsets({ fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: "/v1/websets", fetchImpl });
    },
    async createWebset({ webset, fetchImpl } = {}) {
      const obj = parseJsonObject(webset, "webset");
      if (!obj) throw new Error("Webset JSON payload is required");
      if (obj.rows !== undefined && (!Array.isArray(obj.rows) || obj.rows.length === 0)) {
        throw new Error("Webset rows must be a non-empty array");
      }
      return this._bridgeRequest({ method: "POST", path: "/v1/websets", body: obj, fetchImpl });
    },
    async getWebset({ websetId, fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}`, fetchImpl });
    },
    async getWebsetRows({ websetId, offset, limit, fetchImpl } = {}) {
      const off = parseOptionalInt(offset, "offset");
      const lim = parseOptionalInt(limit, "limit");
      return this._bridgeRequest({
        method: "GET",
        path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}/rows`,
        query: { offset: off, limit: lim },
        fetchImpl,
      });
    },
    async exportWebset({ websetId, format = "jsonl", fetchImpl } = {}) {
      const fmt = validateUrlSegment(String(format || "jsonl").trim().toLowerCase(), "format");
      return this._bridgeRequest({
        method: "GET",
        path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}/export.${encodeURIComponent(fmt)}`,
        fetchImpl,
      });
    },
    async controlWebset({ websetId, action, fetchImpl } = {}) {
      const id = validateBridgeId(websetId, "websetId");
      const act = validateUrlSegment(String(action || "").trim().toLowerCase(), "action");
      if (act === "delete") return this._bridgeRequest({ method: "DELETE", path: `/v1/websets/${encodeURIComponent(id)}`, fetchImpl });
      return this._bridgeRequest({ method: "POST", path: `/v1/websets/${encodeURIComponent(id)}/${encodeURIComponent(act)}`, fetchImpl });
    },
    async getAccountStatus({ tz, includeAnalytics, fetchImpl } = {}) {
      return this._bridgeRequest({
        method: "GET",
        path: "/v1/account/status",
        query: { tz, include_analytics: includeAnalytics ? "true" : undefined },
        fetchImpl,
      });
    },
    async getPricingCatalog({ fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: "/v1/pricing/catalog", fetchImpl });
    },
    async listAutomations({ fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: "/v1/automations", fetchImpl });
    },
    async createAutomation({ automation, fetchImpl } = {}) {
      const obj = parseJsonObject(automation, "automation");
      if (!obj) throw new Error("Automation JSON payload is required");
      return this._bridgeRequest({ method: "POST", path: "/v1/automations", body: obj, fetchImpl });
    },
    async listAutomationRuns({ automationId, limit, fetchImpl } = {}) {
      const lim = parseOptionalInt(limit, "limit");
      return this._bridgeRequest({
        method: "GET",
        path: "/v1/automations/runs",
        query: {
          automation_id: automationId ? validateBridgeId(automationId, "automationId") : undefined,
          limit: lim,
        },
        fetchImpl,
      });
    },
    async importSpec({ content, kind = "auto", fetchImpl } = {}) {
      const text = String(content || "").trim();
      if (!text) throw new Error("Spec content is required");
      return this._bridgeRequest({
        method: "POST",
        path: "/v1/import",
        body: { content: text, kind: validateImportKind(kind) },
        fetchImpl,
      });
    },
    async createApi({ apiPayload, fetchImpl } = {}) {
      return this._bridgeRequest({
        method: "POST",
        path: "/v1/apis",
        body: validateApiCreatePayload(apiPayload),
        fetchImpl,
      });
    },
    signMonitorPayload,
    verifyMonitorWebhook,
    parseNdjson,
  },
};
