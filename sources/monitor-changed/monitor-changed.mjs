import crypto from "node:crypto";
import apiclay, {
  WEBHOOK_EVENT,
  isoTime,
  normalizeRoutePath,
  parseEntries,
  parseRequestBody,
  parseTextPairs,
  sanitizeCustomHeaders,
  validateHttpMethod,
  validateVendor,
} from "../../apiclay.app.mjs";

const FIXED_TOLERANCE_SECONDS = 300;

export default {
  key: "apiclay-monitor-changed",
  name: "New Scheduled Monitor Change (Instant)",
  description:
    "Emit new events instantly when a watched API or webpage changes. Automatically registers a scheduled monitor with a generated signing secret on activate, verifies signatures, and removes the monitor on deactivate. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.3",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "source",
  dedupe: "unique",
  props: {
    apiclay,
    db: "$.service.db",
    http: {
      type: "$.interface.http",
      customResponse: true,
    },
    autoManageMonitor: {
      type: "boolean",
      label: "Auto-Manage Monitor",
      description: "Automatically create the scheduled monitor with a generated signing secret on activate and delete it on deactivate.",
      default: true,
      optional: true,
      reloadProps: true,
    },
    monitorName: {
      type: "string",
      label: "Monitor Name",
      default: "Pipedream Monitor",
      optional: true,
    },
    vendor: {
      propDefinition: [apiclay, "vendor"],
      label: "Target Vendor Username",
      optional: true,
    },
    path: {
      propDefinition: [apiclay, "path", (c) => ({ vendor: c.vendor })],
      label: "Target Route Path",
      optional: true,
    },
    method: {
      type: "string",
      label: "Target HTTP Method",
      options: ["GET", "POST"],
      default: "GET",
      optional: true,
    },
    query: {
      type: "object",
      label: "Target Query Parameters",
      description: "Optional key-value query parameters sent when checking the route.",
      optional: true,
    },
    body: {
      type: "object",
      label: "Target Request Body",
      description: "JSON request body for POST requests only. Leave empty for GET.",
      optional: true,
    },
    headers: {
      type: "object",
      label: "Target Request Headers",
      description: "Optional public headers required by the target route.",
      optional: true,
    },
    intervalSeconds: {
      type: "integer",
      label: "Check Interval (Seconds)",
      description: "Polling interval between 300 (5 minutes) and 604800 (7 days).",
      default: 3600,
      optional: true,
    },
    diffMode: {
      type: "string",
      label: "Diff Mode",
      description: "Use sha256 to detect any change, or jsonpath to watch only selected fields.",
      options: ["sha256", "jsonpath"],
      default: "sha256",
      optional: true,
    },
    diffPaths: {
      type: "string[]",
      label: "JSONPath Fields",
      description: "Fields to watch when Diff Mode is jsonpath, for example `data.items[0].price`.",
      optional: true,
    },
  },
  async additionalProps() {
    if (this.autoManageMonitor === false) {
      return {
        manualWebhookSecret: {
          type: "string",
          label: "Manual Monitor Secret",
          description:
            "Signing secret from a monitor created outside Pipedream. Leave Auto-Manage Monitor enabled to generate a secret automatically.",
          secret: true,
          optional: true,
        },
      };
    }
    return {};
  },
  hooks: {
    async activate() {
      if (this.autoManageMonitor === false) return;
      if (!this.vendor || !String(this.vendor).trim() || !this.path || !String(this.path).trim()) {
        throw new Error(
          "Target Vendor Username and Target Route Path are required when Auto-Manage Monitor is enabled. Provide both fields, or disable Auto-Manage Monitor for manual webhook setup.",
        );
      }
      const cleanVendor = validateVendor(this.vendor);
      const cleanPath = normalizeRoutePath(this.path);
      const upperMethod = validateHttpMethod(this.method || "GET");

      const target = {
        vendor: cleanVendor,
        path: cleanPath,
        method: upperMethod,
      };
      const queryObj = parseTextPairs(this.query, "Target Query Parameters");
      if (queryObj) target.query = queryObj;
      const bodyObj = parseRequestBody(upperMethod, this.body, "Target Request Body");
      if (bodyObj) target.body = bodyObj;
      const headerObj = sanitizeCustomHeaders(parseTextPairs(this.headers, "Target Request Headers"));
      if (Object.keys(headerObj).length > 0) target.headers = headerObj;

      const diff = { mode: String(this.diffMode || "sha256").trim() };
      const diffPaths = parseEntries(this.diffPaths, "JSONPath Fields");
      if (diffPaths) diff.paths = diffPaths;

      const secret = crypto.randomBytes(32).toString("hex");
      const created = await this.apiclay.createMonitor({
        monitor: {
          name: String(this.monitorName || `Pipedream ${cleanVendor}/${cleanPath}`).slice(0, 80),
          target,
          schedule: {
            interval_seconds: this.intervalSeconds ?? 3600,
          },
          diff,
          webhook: {
            url: this.http.endpoint,
            secret,
          },
          active: true,
        },
      });
      this.db.set("webhookSecret", secret);
      const monitorId = created?.monitor_id || created?.monitor?.monitor_id;
      if (monitorId) {
        this.db.set("monitorId", monitorId);
      }
    },
    async deactivate() {
      if (this.autoManageMonitor === false) return;
      const monitorId = this.db.get("monitorId");
      if (monitorId) {
        try {
          await this.apiclay.deleteMonitor({ monitorId });
        } catch (err) {
          if (!err || err.status !== 404) throw err;
        }
        this.db.set("monitorId", null);
      }
      this.db.set("webhookSecret", null);
    },
  },
  async run(event) {
    const rawBody =
      event.bodyRaw !== undefined && event.bodyRaw !== null
        ? event.bodyRaw
        : typeof event.body === "string" || Buffer.isBuffer(event.body)
          ? event.body
          : JSON.stringify(event.body ?? {});

    const storedSecret = this.db.get("webhookSecret");
    const secret =
      this.autoManageMonitor === false
        ? String(this.manualWebhookSecret || storedSecret || "")
        : String(storedSecret || "");

    const verification = this.apiclay.verifyMonitorWebhook({
      secret,
      headers: event.headers || {},
      rawBody,
      toleranceSeconds: FIXED_TOLERANCE_SECONDS,
      expectedEvent: WEBHOOK_EVENT,
    });

    if (!verification.valid) {
      await this.http.respond({
        status: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: "INVALID_SIGNATURE",
          message: verification.reason,
        }),
      });
      return;
    }

    let payload;
    if (event.body && typeof event.body === "object" && !Buffer.isBuffer(event.body)) {
      payload = event.body;
    } else {
      try {
        payload = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : String(rawBody));
      } catch {
        await this.http.respond({
          status: 400,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ error: "INVALID_JSON", message: "Webhook body is not valid JSON" }),
        });
        return;
      }
    }

    await this.http.respond({
      status: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true }),
    });

    const id =
      verification.deliveryId ||
      `${payload.monitor_id || "monitor"}-${payload.current_hash || verification.timestamp}`;

    this.$emit(
      {
        ...payload,
        changed_at: payload.changed_at !== undefined ? isoTime(payload.changed_at) : undefined,
        _apiclay: {
          verified: true,
          event: verification.event,
          deliveryId: verification.deliveryId,
          timestamp: isoTime(verification.timestamp),
        },
      },
      {
        id,
        summary: `${payload.name || payload.vendor || "Scheduled Monitor"} changed (${payload.vendor || ""}/${payload.path || ""})`,
        ts: (verification.timestamp || Math.floor(Date.now() / 1000)) * 1000,
      },
    );
  },
};
