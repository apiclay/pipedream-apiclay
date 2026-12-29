import apiclay, { WEBHOOK_EVENT, normalizeRoutePath, validateVendor } from "../../apiclay.app.mjs";

export default {
  key: "apiclay-monitor-changed",
  name: "New Monitor Change (Instant)",
  description:
    "Emit new events instantly when an ApiClay Scheduled Monitor fires a signed monitor.changed webhook. Automatically registers (POST /v1/monitors) on activate and deletes (DELETE /v1/monitors/<id>) on deactivate, with timing-safe HMAC-SHA256 verification against X-ApiClay-Signature-256. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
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
      label: "Auto-Manage Monitor via /v1/monitors",
      description: "Automatically create the monitor on activate and delete it on deactivate.",
      default: true,
      optional: true,
    },
    monitorName: {
      type: "string",
      label: "Monitor Name",
      default: "Pipedream ApiClay Monitor",
      optional: true,
    },
    vendor: {
      type: "string",
      label: "Target Vendor Username",
      optional: true,
    },
    path: {
      type: "string",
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
    intervalSeconds: {
      type: "integer",
      label: "Check Interval (Seconds, 300-604800)",
      default: 3600,
      optional: true,
    },
    webhookSecret: {
      type: "string",
      label: "Monitor Webhook Secret",
      description:
        "Signing secret (8-256 chars) registered on the ApiClay Scheduled Monitor and verified against `X-ApiClay-Signature-256`.",
      secret: true,
    },
    toleranceSeconds: {
      type: "integer",
      label: "Timestamp Tolerance (Seconds)",
      description: "Reject deliveries whose X-ApiClay-Timestamp differs by more than this many seconds (0 disables replay check).",
      default: 300,
      optional: true,
    },
    expectedEvent: {
      type: "string",
      label: "Expected Event",
      default: WEBHOOK_EVENT,
      optional: true,
    },
  },
  hooks: {
    async activate() {
      if (this.autoManageMonitor === false) return;
      if (!this.vendor || !this.path) return;
      const cleanVendor = validateVendor(this.vendor);
      const cleanPath = normalizeRoutePath(this.path);
      const created = await this.apiclay.createMonitor({
        monitor: {
          name: String(this.monitorName || `Pipedream ${cleanVendor}/${cleanPath}`).slice(0, 80),
          target: {
            vendor: cleanVendor,
            path: cleanPath,
            method: this.method || "GET",
          },
          schedule: {
            interval_seconds: this.intervalSeconds ?? 3600,
          },
          diff: { mode: "sha256" },
          webhook: {
            url: this.http.endpoint,
            secret: this.webhookSecret,
          },
          active: true,
        },
      });
      const monitorId = created?.monitor_id || created?.monitor?.monitor_id;
      if (monitorId) {
        this.db.set("monitorId", monitorId);
      }
    },
    async deactivate() {
      if (this.autoManageMonitor === false) return;
      const monitorId = this.db.get("monitorId");
      if (!monitorId) return;
      try {
        await this.apiclay.deleteMonitor({ monitorId });
      } catch (err) {
        if (!err || err.status !== 404) throw err;
      }
      this.db.set("monitorId", null);
    },
  },
  async run(event) {
    const rawBody =
      event.bodyRaw !== undefined && event.bodyRaw !== null
        ? event.bodyRaw
        : typeof event.body === "string" || Buffer.isBuffer(event.body)
          ? event.body
          : JSON.stringify(event.body ?? {});

    const verification = this.apiclay.verifyMonitorWebhook({
      secret: this.webhookSecret,
      headers: event.headers || {},
      rawBody,
      toleranceSeconds: this.toleranceSeconds ?? 300,
      expectedEvent: this.expectedEvent ?? WEBHOOK_EVENT,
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
        _apiclay: {
          verified: true,
          event: verification.event,
          deliveryId: verification.deliveryId,
          timestamp: verification.timestamp,
        },
      },
      {
        id,
        summary: `${payload.name || payload.vendor || "ApiClay Monitor"} changed (${payload.vendor || ""}/${payload.path || ""})`,
        ts: (verification.timestamp || Math.floor(Date.now() / 1000)) * 1000,
      },
    );
  },
};
