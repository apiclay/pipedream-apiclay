import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-monitors",
  name: "Manage Scheduled Monitors",
  description: "List, get, create, update, delete, run now, or list deliveries for ApiClay Scheduled Monitors via /v1/monitors. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      options: ["list", "get", "create", "update", "delete", "run", "deliveries"],
      default: "list",
    },
    monitorId: { type: "string", label: "Monitor ID", optional: true },
    monitor: { type: "object", label: "Monitor Payload (for create/update)", optional: true },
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
        res = await this.apiclay.updateMonitor({ monitorId: this.monitorId, monitor: this.monitor });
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
