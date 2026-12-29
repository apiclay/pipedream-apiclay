import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-websets",
  name: "Manage Bulk Websets",
  description: "Create (up to 10,000 rows), check status, read rows, export JSONL/CSV, or pause/resume/cancel/delete Websets via /v1/websets. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      options: ["list", "create", "status", "rows", "export", "pause", "resume", "cancel", "delete"],
      default: "list",
    },
    websetId: { type: "string", label: "Webset ID", optional: true },
    webset: { type: "object", label: "Webset Payload (for create)", optional: true },
    offset: { type: "integer", label: "Row Offset", default: 0, optional: true },
    limit: { type: "integer", label: "Row Limit (1-500)", default: 50, optional: true },
    format: { type: "string", label: "Export Format", options: ["jsonl", "csv"], default: "jsonl", optional: true },
  },
  async run({ $ }) {
    let res;
    switch (this.action) {
      case "list":
        res = await this.apiclay.listWebsets();
        break;
      case "create":
        res = await this.apiclay.createWebset({ webset: this.webset });
        break;
      case "status":
        res = await this.apiclay.getWebset({ websetId: this.websetId });
        break;
      case "rows":
        res = await this.apiclay.getWebsetRows({ websetId: this.websetId, offset: this.offset, limit: this.limit });
        break;
      case "export":
        res = await this.apiclay.exportWebset({ websetId: this.websetId, format: this.format });
        break;
      default:
        if (this.websetId) {
          res = await this.apiclay.controlWebset({ websetId: this.websetId, action: this.action });
          break;
        }
        throw new Error(`Unsupported webset action "${this.action}"`);
    }
    $.export("$summary", `Webset action ${this.action} succeeded`);
    return res;
  },
};
