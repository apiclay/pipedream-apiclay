import crypto from "node:crypto";

export const DEFAULT_BASE_URL = "https://api.apiclay.com";
export const MCP_PROTOCOL_VERSION = "2025-06-18";
export const WEBHOOK_EVENT = "monitor.changed";
export const MAX_INLINE_BINARY_BYTES = 2 * 1024 * 1024;
export const MAX_TMP_BINARY_BYTES = 50 * 1024 * 1024;
export const DEFAULT_REQUEST_TIMEOUT_MS = 120000;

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
export const VALID_DIFF_MODES = ["sha256", "jsonpath"];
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

export const TEXT_TYPE_RE =
  /^(text\/.*|application\/(.*\+)?(json|xml|jsonl|ndjson|x-ndjson|yaml|x-yaml|javascript|x-www-form-urlencoded)|image\/svg\+xml)$/i;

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

const USER_DATA_KEYS = new Set([
  "target",
  "trigger_route",
  "input",
  "inputs",
  "result",
  "output_json",
  "last_sample",
  "extract",
  "browser_actions",
  "variable_defaults",
]);

const CONTROL_CHAR_RE = /[\r\n\0-\x1f\x7f]/;
const ENCODED_TRAVERSAL_RE = /%(?:2e|2f|5c)/i;
const HTTP_METHOD_RE = /^[A-Z][A-Z0-9!#$%&'*+.^_`|~-]*$/;
const STRICT_INT_RE = /^\d+$/;
const HOST_PORT_RE = /^[^\s@/?#\\]+:(\d{1,5})$/;
const MAX_ACCOUNT_STATUS_DAYS = 7;
const MAX_UNIX_SECONDS = 253402300799;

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

export function parseOptionalBoolean(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value;
  const text = String(value).trim().toLowerCase();
  if (text === "true") return true;
  if (text === "false") return false;
  throw new Error(`${fieldName} must be true or false`);
}

export function validateImportKind(kind) {
  if (kind === undefined || kind === null || String(kind).trim() === "") return "auto";
  const raw = String(kind);
  assertNoControlChars(raw, "kind");
  return raw.trim();
}

export function validateApiCreatePayload(payload) {
  const obj = parseJsonObject(payload, "API listing payload");
  if (!obj) throw new Error("API listing JSON payload is required");
  const out = { ...obj };
  if (typeof out.status === "string") out.status = out.status.trim();
  return out;
}

function parseJsonValue(text, fieldName) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `"${fieldName}" is not valid JSON. If you mapped a value from an earlier step, unescaped quotes or line breaks can break the JSON.`,
    );
  }
}

export function parseJsonArray(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = parseJsonValue(trimmed, fieldName);
    if (!Array.isArray(parsed)) throw new Error(`${fieldName} must be a JSON array`);
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON array`);
}

export function parseEntries(value, fieldName) {
  if (value === undefined || value === null || value === "") return undefined;
  const list =
    typeof value === "string" && value.trim().startsWith("[")
      ? parseJsonArray(value, fieldName) || []
      : Array.isArray(value)
        ? value
        : [value];
  const entries = list
    .flatMap((entry) => String(entry ?? "").split(/[\r\n,]+/))
    .map((s) => s.trim())
    .filter(Boolean);
  return entries.length > 0 ? entries : undefined;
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
  const entries = parseEntries(origins, "web_origins");
  if (!entries || entries.length === 0) return undefined;
  return entries.map((origin, idx) => {
    assertNoControlChars(origin, `web_origins[${idx}]`);
    const clean = origin.replace(/\/+$/, "");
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
    const parsed = parseJsonValue(trimmed, fieldName);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error(`${fieldName} must be a JSON object`);
    }
    return parsed;
  }
  throw new Error(`${fieldName} must be a JSON object`);
}

export function parsePairs(value, fieldName) {
  const obj = parseJsonObject(value, fieldName);
  if (!obj) return undefined;
  const rows = Object.entries(obj).filter(([name, v]) => name.trim() && v !== undefined && v !== null);
  return rows.length > 0 ? Object.fromEntries(rows) : undefined;
}

export function parseTextPairs(value, fieldName) {
  const pairs = parsePairs(value, fieldName);
  if (!pairs) return undefined;
  return Object.fromEntries(Object.entries(pairs).map(([name, v]) => [name, String(v)]));
}

export function parseRequestBody(method, value, fieldName = "Request body") {
  const body = parseJsonObject(value, fieldName);
  if (body === undefined || (method !== "GET" && method !== "HEAD")) return body;
  if (Object.keys(body).length === 0) return undefined;
  throw new Error(
    `"${fieldName}" cannot be sent with ${method}. Choose another HTTP method, or leave this field empty.`,
  );
}

// Pipedream object fields hold every value as text, so JSON written in a value arrives as a string.
export function parseJsonValues(obj, fieldName) {
  if (!obj) return obj;
  return Object.fromEntries(
    Object.entries(obj).map(([key, value]) => {
      const text = typeof value === "string" && key !== "name" ? value.trim() : "";
      if (text === "true" || text === "false") return [key, text === "true"];
      return [key, /^[[{]/.test(text) ? parseJsonValue(text, `${fieldName}: ${key}`) : value];
    }),
  );
}

// A filled payload is used alone, so setups made before the separate fields keep working.
function filledJsonObject(value, fieldName) {
  const obj = parseJsonObject(value, fieldName);
  return obj && Object.keys(obj).length > 0 ? obj : undefined;
}

export function monitorPayloadFromFields(payload, fields = {}) {
  const own = filledJsonObject(payload, "Monitor payload");
  if (own) return own;
  const required = (value, label) => {
    const text = String(value ?? "").trim();
    if (!text) throw new Error(`Fill in "${label}", or use the Monitor Payload field.`);
    return text;
  };
  const name = required(fields.name, "Monitor Name");
  const method = validateHttpMethod(fields.method || "GET");
  const target = {
    vendor: validateVendor(required(fields.vendor, "Vendor Username")),
    path: normalizeRoutePath(required(fields.path, "Route Path")),
    method,
  };
  const query = parseTextPairs(fields.query, "Query Parameters");
  if (query) target.query = query;
  const body = parseRequestBody(method, fields.body, "Request Body (JSON)");
  if (body) target.body = body;
  const diff = { mode: String(fields.diffMode || "sha256") };
  const paths = diff.mode === "jsonpath" ? parseEntries(fields.diffPaths, "JSONPath Fields") : undefined;
  if (paths) diff.paths = paths;
  return {
    name,
    target,
    schedule: { interval_seconds: parseOptionalInt(fields.intervalSeconds, "Check Interval (Seconds)") ?? 3600 },
    diff,
    webhook: { url: required(fields.webhookUrl, "Webhook URL") },
    active: parseOptionalBoolean(fields.active, "Start Active") ?? true,
  };
}

export function websetPayloadFromFields(payload, fields = {}) {
  const own = filledJsonObject(payload, "Webset payload");
  if (own) return own;
  const name = String(fields.name ?? "").trim();
  if (!name) throw new Error('Fill in "Webset Name", or use the Webset Payload field.');
  const rows = parseJsonArray(fields.rows, "Rows (JSON Array)");
  if (!rows || rows.length === 0) {
    throw new Error('Fill in "Rows (JSON Array)", or use the Webset Payload field.');
  }
  const kind = String(fields.kind || "route");
  const out = { name, kind, rows };
  if (kind === "extract") {
    const extract = parseJsonObject(fields.extract, "Extract Options (JSON)");
    if (extract) out.extract = extract;
  } else {
    const target = parseJsonObject(fields.target, "Route Target (JSON)");
    if (target) out.target = target;
    const mapping = parseJsonArray(fields.mapping, "Column Mapping (JSON Array)");
    if (mapping) out.mapping = mapping;
  }
  const concurrency = parseOptionalInt(fields.concurrency, "Concurrency");
  if (concurrency !== undefined) out.concurrency = concurrency;
  const maxCost = parseOptionalNumber(fields.maxCostCredits, "Max Cost Credits");
  if (maxCost !== undefined) out.max_cost_credits = maxCost;
  return out;
}

export function isoTime(seconds) {
  if (typeof seconds === "string" && /^\d{4}-\d{2}-\d{2}T/.test(seconds)) {
    return seconds;
  }
  if (seconds === null || seconds === undefined || seconds === "" || typeof seconds === "boolean") {
    return "";
  }
  const raw = Number(seconds);
  if (!Number.isFinite(raw) || raw <= 0) {
    return "";
  }
  const normalizedSec = raw >= 1e12 ? raw / 1000 : raw;
  if (!Number.isFinite(normalizedSec) || normalizedSec <= 0 || normalizedSec > MAX_UNIX_SECONDS) {
    return "";
  }
  const ms = normalizedSec * 1000;
  if (!Number.isFinite(ms) || ms <= 0 || ms > 8.64e15) {
    return "";
  }
  try {
    const date = new Date(ms);
    if (!Number.isFinite(date.getTime())) return "";
    return date.toISOString();
  } catch {
    return "";
  }
}

export function withIsoDates(value) {
  if (Array.isArray(value)) return value.map(withIsoDates);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => {
      if (USER_DATA_KEYS.has(key)) return [key, v];
      return [key, typeof v === "number" && key.endsWith("_at") ? isoTime(v) : withIsoDates(v)];
    }),
  );
}

export function isTextContentType(contentType) {
  const mediaType = String(contentType || "").split(";")[0].trim();
  return !mediaType || TEXT_TYPE_RE.test(mediaType);
}

export function guessFileExtension(contentType) {
  const mediaType = String(contentType || "").split(";")[0].trim().toLowerCase();
  const map = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
    "application/zip": "zip",
    "application/gzip": "gz",
    "audio/mpeg": "mp3",
    "video/mp4": "mp4",
  };
  return map[mediaType] || "bin";
}

function hasHeaderCaseInsensitive(headers, targetName) {
  if (!headers || typeof headers !== "object") return false;
  const needle = targetName.toLowerCase();
  return Object.keys(headers).some((k) => k.toLowerCase() === needle);
}

function setHeaderCaseInsensitive(headers, name, value) {
  const needle = name.toLowerCase();
  for (const existing of Object.keys(headers)) {
    if (existing.toLowerCase() === needle && existing !== name) {
      delete headers[existing];
    }
  }
  headers[name] = value;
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
    setHeaderCaseInsensitive(out, name, strVal);
  }
  return out;
}

export function ownProxyFromConnection(auth) {
  const read = (key) => assertNoControlChars(String((auth && auth[key]) || ""), key);
  const hostname = read("proxy_hostname").trim();
  if (!hostname) {
    throw new Error(
      'Enter the proxy host and port in your connected ApiClay account first, or disable "Use My Own Proxy".',
    );
  }
  const match = HOST_PORT_RE.exec(hostname);
  const port = match ? Number(match[1]) : 0;
  if (!match || port < 1 || port > 65535) {
    throw new Error(
      "The proxy host and port in your connected ApiClay account must look like proxy.example.com:8080, without http:// or credentials.",
    );
  }
  return {
    hostname,
    username: read("proxy_username").trim(),
    password: read("proxy_password"),
  };
}

export function normalizeProxyConfig(proxyConfig, auth) {
  const obj = parseJsonObject(proxyConfig, "Proxy configuration");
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
    if (h) {
      const match = HOST_PORT_RE.exec(h);
      const port = match ? Number(match[1]) : 0;
      if (!match || port < 1 || port > 65535) {
        throw new Error(
          "proxy.hostname must look like proxy.example.com:8080 (port 1-65535), without http:// or credentials.",
        );
      }
    }
    clean.hostname = h;
    // Attach saved proxy_password only when a saved host is configured and matches case-insensitively.
    const savedHost = String((auth && auth.proxy_hostname) || "").trim();
    if (
      h &&
      !clean.password &&
      auth &&
      auth.proxy_password &&
      Boolean(savedHost) &&
      savedHost.toLowerCase() === h.toLowerCase()
    ) {
      clean.password = String(auth.proxy_password);
    }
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

async function readBoundedBinary(resp, respHeaders, maxBytes) {
  const clRaw = respHeaders["content-length"];
  if (clRaw !== undefined && /^\d+$/.test(String(clRaw).trim())) {
    const cl = Number.parseInt(String(clRaw).trim(), 10);
    if (Number.isFinite(cl) && cl > maxBytes) {
      if (resp.body && typeof resp.body.cancel === "function") {
        try {
          await resp.body.cancel();
        } catch {
          // Ignore cancel error on already-closed streams.
        }
      }
      return { buffer: null, byteLength: cl, exceededLimit: true };
    }
  }

  if (resp.body && typeof resp.body.getReader === "function") {
    const reader = resp.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        const chunk = Buffer.isBuffer(value)
          ? value
          : Buffer.from(value.buffer, value.byteOffset, value.byteLength);
        total += chunk.length;
        if (total > maxBytes) {
          try {
            await reader.cancel();
          } catch {
            // Ignore stream cancel error.
          }
          return { buffer: null, byteLength: total, exceededLimit: true };
        }
        chunks.push(chunk);
      }
      return { buffer: Buffer.concat(chunks, total), byteLength: total, exceededLimit: false };
    } finally {
      if (typeof reader.releaseLock === "function") {
        try {
          reader.releaseLock();
        } catch {
          // Ignore lock release error.
        }
      }
    }
  }

  if (resp.body && typeof resp.body[Symbol.asyncIterator] === "function") {
    const chunks = [];
    let total = 0;
    for await (const value of resp.body) {
      const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value);
      total += chunk.length;
      if (total > maxBytes) {
        return { buffer: null, byteLength: total, exceededLimit: true };
      }
      chunks.push(chunk);
    }
    return { buffer: Buffer.concat(chunks, total), byteLength: total, exceededLimit: false };
  }

  const buffer =
    typeof resp.arrayBuffer === "function"
      ? Buffer.from(await resp.arrayBuffer())
      : Buffer.from(await resp.text(), "binary");
  if (buffer.length > maxBytes) {
    return { buffer: null, byteLength: buffer.length, exceededLimit: true };
  }
  return { buffer, byteLength: buffer.length, exceededLimit: false };
}

export default {
  type: "app",
  app: "apiclay",
  propDefinitions: {
    vendor: {
      type: "string",
      label: "Vendor Username",
      description: "Vendor slug returned by Search APIs (for example `acme-data`).",
    },
    path: {
      type: "string",
      label: "Route Path",
      description: "Route path for the selected vendor, or the table name for database or spreadsheet APIs (no query string).",
      async options({ vendor } = {}) {
        const cleanVendor = String(vendor || "").trim();
        if (!cleanVendor) return [];
        try {
          const desc = await this.describeApi({ vendor: cleanVendor });
          const routes = Array.isArray(desc?.routes) ? desc.routes : [];
          return routes
            .map((r) => {
              const rawPath = String(r?.path || "").trim().replace(/^\/+/, "");
              if (!rawPath) return null;
              const method = String(r?.method || "GET").trim().toUpperCase();
              return { label: `${method} ${rawPath}`, value: rawPath };
            })
            .filter(Boolean);
        } catch {
          return [];
        }
      },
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
      description: "Optional datasource filter.",
      options: VALID_DATASOURCE_TYPES,
      optional: true,
    },
    htmlMode: {
      type: "string",
      label: "HTML Output Mode",
      description: "Optional conversion format for routes returning a web page. `screenshot`, `screenshot_full`, and `pdf` return binary files.",
      options: VALID_HTML_OUTPUT_MODES,
      optional: true,
    },
    extractOutputMode: {
      type: "string",
      label: "Output Format",
      description: "Output representation for URL extraction.",
      options: VALID_EXTRACT_OUTPUT_MODES,
      default: "markdown",
      optional: true,
    },
    renderMode: {
      type: "string",
      label: "Render Mode",
      description: "Static HTTP, Headless Browser (JS), or automatic fallback.",
      options: ["auto", "static", "js"],
      default: "auto",
      optional: true,
    },
    waitUntil: {
      type: "string",
      label: "Wait Until",
      description: "Optional browser wait condition when rendering in a browser.",
      options: VALID_WAIT_UNTIL_MODES,
      optional: true,
    },
    htmlSelector: {
      type: "string",
      label: "CSS Selector",
      description: "Optional CSS selector to return only part of a page (for example `main`).",
      optional: true,
    },
    proxyConfig: {
      type: "string",
      label: "Proxy Configuration (JSON)",
      description:
        'Optional ApiClay proxy JSON such as `{"apiclay":"residential","country":"US","cap_bytes":2000000}`. For your own proxy, enable Use My Own Proxy instead and never place passwords here.',
      optional: true,
    },
    useOwnProxy: {
      type: "boolean",
      label: "Use My Own Proxy",
      description:
        "Use the custom proxy host, username, and password stored in your connected ApiClay account. When enabled, other proxy settings are ignored.",
      default: false,
      optional: true,
    },
    monitorId: {
      type: "string",
      label: "Monitor",
      description: "Select a scheduled monitor from your account.",
      async options() {
        const res = await this.listMonitors();
        const monitors = Array.isArray(res?.monitors) ? res.monitors : [];
        return monitors.map((m) => ({
          label: m.name ? `${m.name} (${m.monitor_id})` : m.monitor_id,
          value: m.monitor_id,
        }));
      },
    },
    websetId: {
      type: "string",
      label: "Webset",
      description: "Select a bulk webset job from your account.",
      async options() {
        const res = await this.listWebsets();
        const websets = Array.isArray(res?.websets) ? res.websets : [];
        return websets.map((w) => ({
          label: w.name ? `${w.name}${w.status ? ` (${w.status})` : ` (${w.webset_id})`}` : w.webset_id,
          value: w.webset_id,
        }));
      },
    },
    automationId: {
      type: "string",
      label: "Automation",
      description: "Select a saved automation from your account.",
      async options() {
        const res = await this.listAutomations();
        const automations = Array.isArray(res?.automations) ? res.automations : [];
        return automations.map((a) => ({
          label: a.name ? `${a.name} (${a.automation_id})` : a.automation_id,
          value: a.automation_id,
        }));
      },
    },
    appId: {
      type: "string",
      label: "Client App",
      description: "Select a client app (for example `app_1234abcd`).",
      async options({ prevContext } = {}) {
        if (prevContext?.done) {
          return { options: [], context: { done: true } };
        }
        const maxPages = 20;
        const page = Number(prevContext?.page || 0);
        const seenCursors = new Set(Array.isArray(prevContext?.seenCursors) ? prevContext.seenCursors : []);
        const currentCursor = prevContext?.cursor ? String(prevContext.cursor).trim() : "";
        if (page >= maxPages) {
          return { options: [], context: { done: true, page, seenCursors: Array.from(seenCursors) } };
        }
        if (currentCursor) {
          seenCursors.add(currentCursor);
        }
        const res = await this.listClientApps({ cursor: currentCursor || undefined });
        const apps = Array.isArray(res?.apps) ? res.apps : [];
        const options = apps.map((app) => ({
          label: `${app.name || app.app_id}${app.platform ? ` (${app.platform})` : ""}`,
          value: app.app_id,
        }));
        const nextCursor = String(res?.next_cursor || "").trim();
        const nextPage = page + 1;
        if (!nextCursor || nextCursor === currentCursor || seenCursors.has(nextCursor) || nextPage >= maxPages) {
          return {
            options,
            context: { done: true, page: nextPage, seenCursors: Array.from(seenCursors) },
          };
        }
        seenCursors.add(nextCursor);
        return {
          options,
          context: { cursor: nextCursor, page: nextPage, seenCursors: Array.from(seenCursors) },
        };
      },
    },
    platform: {
      type: "string",
      label: "Platform",
      description: "Target client app platform.",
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
    async _makeRequest({
      url,
      method = "GET",
      headers = {},
      body,
      allowBinary = false,
      maxBinaryBytes = MAX_INLINE_BINARY_BYTES,
      fetchImpl = globalThis.fetch,
    }) {
      const fetchInit = {
        method,
        headers,
        body,
        redirect: "manual",
      };
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
        fetchInit.signal = AbortSignal.timeout(DEFAULT_REQUEST_TIMEOUT_MS);
      }
      const resp = await fetchImpl(url, fetchInit);
      if ((resp.status >= 300 && resp.status < 400) || resp.type === "opaqueredirect") {
        if (resp.body && typeof resp.body.cancel === "function") {
          try {
            await resp.body.cancel();
          } catch {
            // Ignore cancel errors on redirect responses.
          }
        }
        const err = new Error(
          `Unexpected redirect (HTTP ${resp.status}). Redirects are disabled to protect credentials.`,
        );
        err.status = resp.status;
        err.code = "REDIRECT_BLOCKED";
        throw err;
      }
      const respHeaders = readHeadersMap(resp.headers);
      const contentType = respHeaders["content-type"] || "";

      if (allowBinary && String(method || "GET").toUpperCase() !== "HEAD" && resp.ok && !isTextContentType(contentType)) {
        const { buffer, byteLength, exceededLimit } = await readBoundedBinary(resp, respHeaders, maxBinaryBytes);
        return {
          status: resp.status,
          headers: respHeaders,
          text: "",
          buffer,
          byteLength,
          binaryTruncated: exceededLimit,
          isBinary: true,
        };
      }

      const text = await resp.text();
      if (!resp.ok) {
        let parsed = {};
        try {
          const raw = JSON.parse(text);
          if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            parsed = raw;
          }
        } catch {
          // Non-JSON error body handled below.
        }

        const ownCode =
          typeof parsed.code === "string" && parsed.code && parsed.code === parsed.error
            ? parsed.code
            : undefined;
        let pathname = String(url || "");
        try {
          pathname = new URL(pathname).pathname;
        } catch {
          pathname = pathname.split("?")[0];
        }
        const lowerPath = pathname.toLowerCase();
        const calledApi =
          lowerPath.includes("/v1/api/") && !lowerPath.includes("/v1/api/apiclay/runs/");
        const fallbackCode = parsed?.code || parsed?.error?.code || "";
        const detail = String(
          parsed?.message ||
            parsed?.error?.message ||
            (typeof parsed?.error === "string" ? parsed.error : "") ||
            text,
        );

        let message;
        let errCode = ownCode || fallbackCode || undefined;

        if (ownCode === "AUTH_FAILED" || (resp.status === 401 && !calledApi)) {
          message = "ApiClay no longer accepts this API key. Check or reconnect your ApiClay account.";
          errCode = "AUTH_FAILED";
        } else if (resp.status === 402 && (ownCode === "INSUFFICIENT_BALANCE" || !calledApi)) {
          message = "Insufficient ApiClay credits (HTTP 402). Top up your wallet at https://apiclay.com/dashboard/credits.";
          errCode = "INSUFFICIENT_BALANCE";
        } else if (resp.status === 401 || resp.status === 402) {
          message = `The API you called answered with HTTP ${resp.status}: ${detail.slice(0, 500)} (This comes from that API, not from your ApiClay account.)`;
          errCode = "CALLED_API_ERROR";
        } else if (resp.status === 403 && ownCode && ownCode !== "SOURCE_UNAVAILABLE") {
          const suffix = detail && detail !== ownCode ? `: ${detail.slice(0, 500)}` : "";
          message = `ApiClay rejected this request (HTTP 403 ${ownCode})${suffix}`;
          errCode = ownCode;
        } else if (resp.status === 403 && calledApi) {
          message = `The API you called answered with HTTP 403: ${detail.slice(0, 500)} (This comes from that API, not from your ApiClay account.)`;
          errCode = "CALLED_API_ERROR";
        } else if (
          resp.status === 429 &&
          (!calledApi || ownCode === "RATE_LIMIT_REACHED" || ownCode === "POLICY_LIMIT_EXCEEDED")
        ) {
          if (ownCode === "POLICY_LIMIT_EXCEEDED") {
            const suffix = detail && detail !== ownCode ? `: ${detail.slice(0, 500)}` : ". Retry shortly.";
            message = `ApiClay rate or policy limit reached (HTTP 429 POLICY_LIMIT_EXCEEDED)${suffix}`;
            errCode = "POLICY_LIMIT_EXCEEDED";
          } else {
            const suffix = detail && detail !== ownCode ? `: ${detail.slice(0, 500)}` : ". Retry shortly.";
            message = `ApiClay rate limit reached (HTTP 429)${suffix}`;
            errCode = ownCode || "RATE_LIMIT_REACHED";
          }
        } else if (resp.status === 429) {
          message = `The API you called answered with HTTP 429: ${detail.slice(0, 500)} (This comes from that API, not from your ApiClay account.)`;
          errCode = "CALLED_API_RATE_LIMIT";
        } else if (fallbackCode || detail) {
          message = `HTTP ${resp.status}${fallbackCode ? ` (${fallbackCode})` : ""}: ${detail.slice(0, 500)}`;
        } else {
          message = `HTTP ${resp.status}`;
        }

        const err = new Error(message);
        err.status = resp.status;
        if (errCode) err.code = errCode;
        throw err;
      }

      return { status: resp.status, headers: respHeaders, text, isBinary: false };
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
      const queryObj = parseTextPairs(query, "Query parameters");
      if (queryObj && Object.keys(queryObj).length > 0) {
        args.query = queryObj;
      }
      const bodyObj = parseRequestBody(upperMethod, body, "Request body");
      if (bodyObj !== undefined) {
        args.body = bodyObj;
      }
      const cleanHeaders = sanitizeCustomHeaders(parsePairs(headers, "Custom headers"));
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
      const queryObj = parseTextPairs(query, "Query parameters");
      if (queryObj && Object.keys(queryObj).length > 0) {
        args.query = queryObj;
      }
      const bodyObj = parseRequestBody(upperMethod, body, "Request body");
      if (bodyObj !== undefined) {
        args.body = bodyObj;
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
      useOwnProxy,
      requestId,
      asyncMode,
      saveToTmp = false,
      returnRawBuffer = false,
      maxBinaryBytes,
      fetchImpl,
    } = {}) {
      const cleanVendor = validateVendor(vendor);
      const cleanPath = normalizeRoutePath(path);
      const upperMethod = validateHttpMethod(method);

      const reqHeaders = this._headers(parsePairs(headers, "Custom headers") || {});
      if (!hasHeaderCaseInsensitive(reqHeaders, "accept")) {
        reqHeaders.Accept = "application/json, text/plain;q=0.9, */*;q=0.5";
      }
      if (asyncMode === true) {
        setHeaderCaseInsensitive(reqHeaders, "X-ApiClay-Async", "true");
      }
      if (htmlMode && String(htmlMode).trim()) {
        setHeaderCaseInsensitive(
          reqHeaders,
          "X-ApiClay-Html",
          assertNoControlChars(String(htmlMode).trim(), "X-ApiClay-Html"),
        );
      }
      if (renderMode && String(renderMode).trim()) {
        setHeaderCaseInsensitive(
          reqHeaders,
          "X-ApiClay-Render",
          assertNoControlChars(String(renderMode).trim(), "X-ApiClay-Render"),
        );
      }
      if (htmlSelector && String(htmlSelector).trim()) {
        setHeaderCaseInsensitive(
          reqHeaders,
          "X-ApiClay-Html-Selector",
          assertNoControlChars(String(htmlSelector).trim(), "X-ApiClay-Html-Selector"),
        );
      }
      const proxy =
        useOwnProxy === true
          ? ownProxyFromConnection(this.$auth)
          : normalizeProxyConfig(proxyConfig, this.$auth);
      if (proxy) {
        setHeaderCaseInsensitive(reqHeaders, "X-Proxy-Config", JSON.stringify(proxy));
      }
      if (requestId && String(requestId).trim()) {
        setHeaderCaseInsensitive(
          reqHeaders,
          "X-Request-ID",
          assertNoControlChars(String(requestId).trim(), "X-Request-ID"),
        );
      }

      let url = `${this._baseUrl()}/v1/api/${encodeURIComponent(cleanVendor)}/${cleanPath}`;
      const queryObj = parsePairs(query, "Query parameters");
      if (queryObj && Object.keys(queryObj).length > 0) {
        const qs = new URLSearchParams();
        for (const [k, v] of Object.entries(queryObj)) {
          if (v !== undefined && v !== null) qs.set(k, typeof v === "object" ? JSON.stringify(v) : String(v));
        }
        const enc = qs.toString();
        if (enc) url += `?${enc}`;
      }

      const bodyObj = parseRequestBody(upperMethod, body, "Request body");
      let serializedBody;
      if (bodyObj !== undefined) {
        if (!hasHeaderCaseInsensitive(reqHeaders, "content-type")) {
          reqHeaders["Content-Type"] = "application/json";
        }
        serializedBody = JSON.stringify(bodyObj);
      }

      const effectiveMaxBinary =
        maxBinaryBytes !== undefined
          ? maxBinaryBytes
          : saveToTmp
            ? MAX_TMP_BINARY_BYTES
            : MAX_INLINE_BINARY_BYTES;

      const {
        status,
        headers: respHeaders,
        text,
        buffer,
        byteLength,
        binaryTruncated,
        isBinary,
      } = await this._makeRequest({
        url,
        method: upperMethod,
        headers: reqHeaders,
        body: serializedBody,
        allowBinary: true,
        maxBinaryBytes: effectiveMaxBinary,
        fetchImpl,
      });
      const ct = respHeaders["content-type"] || "";
      if (isBinary) {
        if (binaryTruncated || !buffer) {
          return {
            vendor: cleanVendor,
            path: cleanPath,
            method: upperMethod,
            status,
            contentType: ct,
            requestId: respHeaders["x-request-id"] || "",
            isBinary: true,
            byteLength: byteLength || 0,
            base64: null,
            binaryTruncated: true,
            message: saveToTmp
              ? `Binary response exceeded the ${MAX_TMP_BINARY_BYTES}-byte /tmp download limit.`
              : `Binary response exceeded the ${MAX_INLINE_BINARY_BYTES}-byte inline limit. Enable saveToTmp (Save Binary File to /tmp) to write larger files to /tmp.`,
            data: "",
          };
        }
        if (saveToTmp) {
          const out = {
            vendor: cleanVendor,
            path: cleanPath,
            method: upperMethod,
            status,
            contentType: ct,
            requestId: respHeaders["x-request-id"] || "",
            isBinary: true,
            byteLength: buffer.length,
            binaryTruncated: false,
            data: "",
          };
          if (returnRawBuffer) {
            out._rawBuffer = buffer;
          }
          return out;
        }
        if (buffer.length > MAX_INLINE_BINARY_BYTES) {
          return {
            vendor: cleanVendor,
            path: cleanPath,
            method: upperMethod,
            status,
            contentType: ct,
            requestId: respHeaders["x-request-id"] || "",
            isBinary: true,
            byteLength: buffer.length,
            base64: null,
            binaryTruncated: true,
            message: `Binary response exceeded the ${MAX_INLINE_BINARY_BYTES}-byte inline limit. Enable saveToTmp (Save Binary File to /tmp) to write larger files to /tmp.`,
            data: "",
          };
        }
        return {
          vendor: cleanVendor,
          path: cleanPath,
          method: upperMethod,
          status,
          contentType: ct,
          requestId: respHeaders["x-request-id"] || "",
          isBinary: true,
          byteLength: buffer.length,
          base64: buffer.toString("base64"),
          binaryTruncated: false,
          data: "",
        };
      }

      let data = text;
      if (ct.toLowerCase().includes("json") && text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      return {
        vendor: cleanVendor,
        path: cleanPath,
        method: upperMethod,
        status,
        contentType: ct,
        requestId: respHeaders["x-request-id"] || "",
        isBinary: false,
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
      useOwnProxy,
      extractSpec,
      fetchImpl,
    } = {}) {
      const cleanOutput = assertNoControlChars(String(outputMode || "markdown").trim(), "X-ApiClay-Html");
      const cleanRender = assertNoControlChars(String(renderMode || "auto").trim(), "X-ApiClay-Render");
      const cleanWait = waitUntil && String(waitUntil).trim()
        ? assertNoControlChars(String(waitUntil).trim(), "X-ApiClay-Wait-Until")
        : "";
      const proxy =
        useOwnProxy === true
          ? ownProxyFromConnection(this.$auth)
          : normalizeProxyConfig(
              proxyConfig || { apiclay: "residential", country: "US", cap_bytes: 2000000 },
              this.$auth,
            );
      const specObj = parseJsonObject(extractSpec, "Declarative extract spec");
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
            ? parseJsonArray(urls, "Batch URLs")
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
      let content = text;
      if (ct.toLowerCase().includes("json") && text) {
        try {
          content = JSON.parse(text);
        } catch {
          content = text;
        }
      }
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
      useOwnProxy,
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
            ? parseJsonArray(urls, "Batch URLs")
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
      if (useOwnProxy === true) {
        const own = ownProxyFromConnection(this.$auth);
        args.hostname = own.hostname;
        args.username = own.username;
        args.password = own.password;
      } else if (proxyType && String(proxyType).trim()) {
        args.proxy_type = assertNoControlChars(String(proxyType).trim(), "proxyType");
        if (country && String(country).trim()) args.country = assertNoControlChars(String(country).trim(), "country");
        const cap = parseOptionalInt(capBytes, "capBytes");
        if (cap !== undefined) args.cap_bytes = cap;
      }
      const rpc = await this._mcpRpc(
        { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "apiclay_extract_url", arguments: args } },
        fetchImpl,
      );
      return this._unwrapMcpTool(rpc);
    },
    async listMonitors({ fetchImpl } = {}) {
      return withIsoDates(await this._bridgeRequest({ method: "GET", path: "/v1/monitors", fetchImpl }));
    },
    async getMonitor({ monitorId, fetchImpl } = {}) {
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}`,
          fetchImpl,
        }),
      );
    },
    async createMonitor({ monitor, fetchImpl } = {}) {
      const obj = parseJsonValues(parseJsonObject(monitor, "Monitor payload"), "Monitor payload");
      if (!obj) throw new Error("Monitor JSON payload is required");
      const out = { ...obj };
      if (out.webhook && typeof out.webhook === "object" && !Array.isArray(out.webhook)) {
        const webhook = { ...out.webhook };
        if (webhook.url && !String(webhook.secret || "").trim()) {
          webhook.secret = crypto.randomBytes(32).toString("hex");
        }
        out.webhook = webhook;
      }
      return withIsoDates(await this._bridgeRequest({ method: "POST", path: "/v1/monitors", body: out, fetchImpl }));
    },
    async updateMonitor({ monitorId, monitor, active, fetchImpl } = {}) {
      const id = validateBridgeId(monitorId, "monitorId");
      const parsedActive = parseOptionalBoolean(active, "Active");
      let settings = parseJsonValues(parseJsonObject(monitor, "Monitor payload"), "Monitor payload");
      if (!settings && parsedActive === undefined) {
        throw new Error("Set Active (true/false) or provide a Monitor payload");
      }
      if (!settings) {
        const current = await this._bridgeRequest({
          method: "GET",
          path: `/v1/monitors/${encodeURIComponent(id)}`,
          fetchImpl,
        });
        const mon = current?.monitor && typeof current.monitor === "object" ? current.monitor : current;
        const {
          monitor_id: _id,
          state: _state,
          created_at: _created,
          updated_at: _updated,
          ...present
        } = mon || {};
        settings = present;
      }
      const body = parsedActive === undefined ? settings : { ...settings, active: parsedActive };
      return withIsoDates(
        await this._bridgeRequest({
          method: "PUT",
          path: `/v1/monitors/${encodeURIComponent(id)}`,
          body,
          fetchImpl,
        }),
      );
    },
    async deleteMonitor({ monitorId, fetchImpl } = {}) {
      return withIsoDates(
        await this._bridgeRequest({
          method: "DELETE",
          path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}`,
          fetchImpl,
        }),
      );
    },
    async runMonitor({ monitorId, fetchImpl } = {}) {
      return withIsoDates(
        await this._bridgeRequest({
          method: "POST",
          path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}/run`,
          fetchImpl,
        }),
      );
    },
    async listMonitorDeliveries({ monitorId, fetchImpl } = {}) {
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/monitors/${encodeURIComponent(validateBridgeId(monitorId, "monitorId"))}/deliveries`,
          fetchImpl,
        }),
      );
    },
    async listWebsets({ fetchImpl } = {}) {
      return withIsoDates(await this._bridgeRequest({ method: "GET", path: "/v1/websets", fetchImpl }));
    },
    async createWebset({ webset, fetchImpl } = {}) {
      const obj = parseJsonValues(parseJsonObject(webset, "Webset payload"), "Webset payload");
      if (!obj) throw new Error("Webset JSON payload is required");
      if (obj.rows !== undefined && (!Array.isArray(obj.rows) || obj.rows.length === 0)) {
        throw new Error("Webset rows must be a non-empty array");
      }
      const concurrency = parseOptionalInt(obj.concurrency, "concurrency");
      if (concurrency !== undefined) obj.concurrency = concurrency;
      const maxCost = parseOptionalNumber(obj.max_cost_credits, "max_cost_credits");
      if (maxCost !== undefined) obj.max_cost_credits = maxCost;
      return withIsoDates(await this._bridgeRequest({ method: "POST", path: "/v1/websets", body: obj, fetchImpl }));
    },
    async getWebset({ websetId, fetchImpl } = {}) {
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}`,
          fetchImpl,
        }),
      );
    },
    async getWebsetRows({ websetId, offset, limit, fetchImpl } = {}) {
      const off = parseOptionalInt(offset, "offset");
      const lim = parseOptionalInt(limit, "limit");
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}/rows`,
          query: { offset: off, limit: lim },
          fetchImpl,
        }),
      );
    },
    async exportWebset({ websetId, format = "jsonl", fetchImpl } = {}) {
      const fmt = validateUrlSegment(String(format || "jsonl").trim().toLowerCase(), "format");
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/websets/${encodeURIComponent(validateBridgeId(websetId, "websetId"))}/export.${encodeURIComponent(fmt)}`,
          fetchImpl,
        }),
      );
    },
    async controlWebset({ websetId, action, maxCostCredits, fetchImpl } = {}) {
      const id = validateBridgeId(websetId, "websetId");
      const act = validateUrlSegment(String(action || "").trim().toLowerCase(), "action");
      if (act === "delete") {
        return withIsoDates(
          await this._bridgeRequest({ method: "DELETE", path: `/v1/websets/${encodeURIComponent(id)}`, fetchImpl }),
        );
      }
      let body;
      if (act === "resume") {
        const maxCost = parseOptionalNumber(maxCostCredits, "maxCostCredits");
        if (maxCost !== undefined) {
          if (maxCost <= 0) {
            throw new Error("maxCostCredits must be a number greater than 0");
          }
          body = { max_cost_credits: maxCost };
        }
      }
      return withIsoDates(
        await this._bridgeRequest({
          method: "POST",
          path: `/v1/websets/${encodeURIComponent(id)}/${encodeURIComponent(act)}`,
          body,
          fetchImpl,
        }),
      );
    },
    async getAsyncRun({ runId, fetchImpl } = {}) {
      const id = validateBridgeId(runId, "runId");
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: `/v1/api/apiclay/runs/${encodeURIComponent(id)}`,
          fetchImpl,
        }),
      );
    },
    async cancelAsyncRun({ runId, onlyApproving, fetchImpl } = {}) {
      const id = validateBridgeId(runId, "runId");
      const onlyApp = parseOptionalBoolean(onlyApproving, "onlyApproving");
      return withIsoDates(
        await this._bridgeRequest({
          method: "DELETE",
          path: `/v1/api/apiclay/runs/${encodeURIComponent(id)}`,
          query: onlyApp === true ? { only_approving: "true" } : undefined,
          fetchImpl,
        }),
      );
    },
    async approveAsyncRun({ runId, inputs, fetchImpl } = {}) {
      const id = validateBridgeId(runId, "runId");
      const bodyObj = parseJsonObject(inputs, "Approval inputs");
      return withIsoDates(
        await this._bridgeRequest({
          method: "POST",
          path: `/v1/api/apiclay/runs/${encodeURIComponent(id)}/approve`,
          body: bodyObj,
          fetchImpl,
        }),
      );
    },
    async getAccountStatus({ tz, days, startDate, includeAnalytics, fetchImpl } = {}) {
      const numDays = parseOptionalInt(days, "Number of days") ?? MAX_ACCOUNT_STATUS_DAYS;
      if (numDays < 1 || numDays > MAX_ACCOUNT_STATUS_DAYS) {
        throw new Error(`Number of days must be from 1 to ${MAX_ACCOUNT_STATUS_DAYS}`);
      }
      let cleanStart;
      if (startDate !== undefined && String(startDate).trim() !== "") {
        const match = /^(\d{4}-\d{2}-\d{2})(?:$|[T ])/.exec(String(startDate).trim());
        if (!match) {
          throw new Error("Start date must use YYYY-MM-DD format, such as 2026-12-01");
        }
        cleanStart = match[1];
      }
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: "/v1/account/status",
          query: {
            tz: tz && String(tz).trim() ? String(tz).trim() : undefined,
            days: numDays,
            start_date: cleanStart,
            include_analytics: includeAnalytics ? "true" : undefined,
          },
          fetchImpl,
        }),
      );
    },
    async getPricingCatalog({ fetchImpl } = {}) {
      return this._bridgeRequest({ method: "GET", path: "/v1/pricing/catalog", fetchImpl });
    },
    async listAutomations({ fetchImpl } = {}) {
      return withIsoDates(await this._bridgeRequest({ method: "GET", path: "/v1/automations", fetchImpl }));
    },
    async createAutomation({ automation, fetchImpl } = {}) {
      const obj = parseJsonObject(automation, "Automation payload");
      if (!obj) throw new Error("Automation JSON payload is required");
      return withIsoDates(await this._bridgeRequest({ method: "POST", path: "/v1/automations", body: obj, fetchImpl }));
    },
    async listAutomationRuns({ automationId, limit, fetchImpl } = {}) {
      const lim = parseOptionalInt(limit, "limit");
      return withIsoDates(
        await this._bridgeRequest({
          method: "GET",
          path: "/v1/automations/runs",
          query: {
            automation_id: automationId ? validateBridgeId(automationId, "automationId") : undefined,
            limit: lim,
          },
          fetchImpl,
        }),
      );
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
      const payload = validateApiCreatePayload(apiPayload);
      const data = await this._bridgeRequest({
        method: "POST",
        path: "/v1/apis",
        body: payload,
        fetchImpl,
      });
      return {
        status: payload.status,
        is_active: payload.is_active,
        ...data,
      };
    },
    signMonitorPayload,
    verifyMonitorWebhook,
    parseNdjson,
  },
};
