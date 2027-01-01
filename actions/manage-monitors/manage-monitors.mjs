import apiclay, { monitorPayloadFromFields } from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-monitors",
  name: "Manage Scheduled Monitors",
  description:
    "List, inspect, create, update, pause or resume, delete, run now, or view deliveries for scheduled monitors. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: true,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      options: ["list", "get", "create", "update", "delete", "run", "deliveries"],
      default: "list",
      reloadProps: true,
    },
  },
  async additionalProps() {
    const props = {};
    const app = this.apiclay;
    if (["get", "update", "delete", "run", "deliveries"].includes(this.action)) {
      props.monitorId = {
        type: "string",
        label: "Monitor",
        description: "Select a scheduled monitor from your account.",
        async options() {
          const client = this?.apiclay || app;
          const res = await client.listMonitors();
          const monitors = Array.isArray(res?.monitors) ? res.monitors : [];
          return monitors.map((m) => ({
            label: m.name ? `${m.name} (${m.monitor_id})` : m.monitor_id,
            value: m.monitor_id,
          }));
        },
      };
    }
    if (this.action === "delete") {
      props.deleteWarning = {
        type: "alert",
        alertType: "warning",
        content: "Deleting a scheduled monitor permanently removes it and cannot be undone.",
      };
    }
    if (this.action === "run") {
      props.runNote = {
        type: "alert",
        alertType: "info",
        content: "Running a monitor uses credits and may still finish and bill if this step times out after 30 seconds.",
      };
    }
    if (this.action === "update") {
      props.active = {
        type: "boolean",
        label: "Active",
        description:
          "Set false to pause or true to resume without replacing other monitor settings. Leave unset when passing a full Monitor Payload.",
        optional: true,
      };
    }
    if (this.action === "create") {
      props.monitorName = { type: "string", label: "Monitor Name", optional: true };
      props.vendor = {
        type: "string",
        label: "Vendor Username",
        description: "The API to watch, as shown by Search APIs.",
        optional: true,
      };
      props.path = {
        type: "string",
        label: "Route Path",
        description: "The route to check, for example `pricing`. Describe API shows the paths.",
        optional: true,
      };
      props.webhookUrl = {
        type: "string",
        label: "Webhook URL",
        description:
          "ApiClay sends a signed message here when something changes. A signing secret is made for you; to check signatures, set your own secret in the ApiClay dashboard.",
        optional: true,
      };
      props.intervalSeconds = {
        type: "integer",
        label: "Check Interval (Seconds)",
        description: "From 300 (5 minutes) to 604800 (7 days).",
        default: 3600,
        optional: true,
      };
      props.method = {
        type: "string",
        label: "HTTP Method",
        options: ["GET", "POST"],
        default: "GET",
        optional: true,
      };
      props.query = { type: "object", label: "Query Parameters", optional: true };
      props.body = {
        type: "string",
        label: "Request Body (JSON)",
        description: 'Only for POST, for example `{"currency":"usd"}`.',
        optional: true,
      };
      props.diffMode = {
        type: "string",
        label: "Diff Mode",
        description: "Use sha256 to detect any change, or jsonpath to watch only selected fields.",
        options: ["sha256", "jsonpath"],
        default: "sha256",
        optional: true,
      };
      props.diffPaths = {
        type: "string[]",
        label: "JSONPath Fields",
        description: "Fields to watch when Diff Mode is jsonpath, for example `data.items[0].price`.",
        optional: true,
      };
      props.startActive = {
        type: "boolean",
        label: "Start Active",
        description: "Turn off to create the monitor paused.",
        default: true,
        optional: true,
      };
    }
    if (this.action === "create" || this.action === "update") {
      props.monitor = {
        type: "object",
        label: "Monitor Payload",
        description:
          (this.action === "create"
            ? "Advanced. If you fill in this field, only this field is used and the separate fields above are ignored. "
            : "") +
          'A value may be JSON text. Example: `{"name":"Prices","target":{"vendor":"acme-data","path":"pricing","method":"GET"},"schedule":{"interval_seconds":3600},"diff":{"mode":"sha256"},"webhook":{"url":"YOUR_WEBHOOK_ADDRESS"},"active":true}`. On create, a 32-byte signing secret is generated automatically if `webhook.url` lacks `secret`. On update, full payloads replace all settings; quick Active pause/resume strips read-only fields automatically.',
        optional: true,
      };
    }
    return props;
  },
  async run({ $ }) {
    let res;
    switch (this.action) {
      case "list":
        res = await this.apiclay.listMonitors();
        break;
      case "get":
        res = await this.apiclay.getMonitor({ monitorId: this.monitorId });
        break;
      case "create":
        res = await this.apiclay.createMonitor({
          monitor: monitorPayloadFromFields(this.monitor, {
            name: this.monitorName,
            vendor: this.vendor,
            path: this.path,
            webhookUrl: this.webhookUrl,
            intervalSeconds: this.intervalSeconds,
            method: this.method,
            query: this.query,
            body: this.body,
            diffMode: this.diffMode,
            diffPaths: this.diffPaths,
            active: this.startActive,
          }),
        });
        break;
      case "update":
        res = await this.apiclay.updateMonitor({
          monitorId: this.monitorId,
          monitor: this.monitor,
          active: this.active,
        });
        break;
      case "delete":
        res = await this.apiclay.deleteMonitor({ monitorId: this.monitorId });
        break;
      case "run":
        res = await this.apiclay.runMonitor({ monitorId: this.monitorId });
        break;
      case "deliveries":
        res = await this.apiclay.listMonitorDeliveries({ monitorId: this.monitorId });
        break;
      default:
        throw new Error(`Unsupported monitor action "${this.action}"`);
    }
    $.export("$summary", `Monitor action ${this.action} succeeded`);
    return res;
  },
};
