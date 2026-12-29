import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-monitors",
  name: "Manage Scheduled Monitors",
  description:
    "List, inspect, create, update, pause or resume, delete, run now, or view deliveries for scheduled monitors. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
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
    if (this.action === "create" || this.action === "update") {
      props.monitor = {
        type: "object",
        label: "Monitor Payload",
        description:
          'Example: `{"name":"Prices","target":{"vendor":"acme-data","path":"pricing","method":"GET"},"schedule":{"interval_seconds":3600},"diff":{"mode":"sha256"},"webhook":{"url":"YOUR_WEBHOOK_ADDRESS"},"active":true}`. On create, a 32-byte signing secret is generated automatically if `webhook.url` lacks `secret`. On update, full payloads replace all settings; quick Active pause/resume strips read-only fields automatically.',
        optional: this.action === "update",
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
        res = await this.apiclay.createMonitor({ monitor: this.monitor });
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
