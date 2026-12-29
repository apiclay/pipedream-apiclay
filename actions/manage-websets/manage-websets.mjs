import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-websets",
  name: "Manage Bulk Websets",
  description:
    "Create bulk jobs of up to 10,000 rows, check status, read rows, export JSONL or CSV, or pause, resume, cancel, and delete websets. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      options: ["list", "create", "status", "rows", "export", "pause", "resume", "cancel", "delete"],
      default: "list",
      reloadProps: true,
    },
  },
  async additionalProps() {
    const props = {};
    const app = this.apiclay;
    if (["status", "rows", "export", "pause", "resume", "cancel", "delete"].includes(this.action)) {
      props.websetId = {
        type: "string",
        label: "Webset",
        description: "Select a bulk webset job from your account.",
        async options() {
          const client = this?.apiclay || app;
          const res = await client.listWebsets();
          const websets = Array.isArray(res?.websets) ? res.websets : [];
          return websets.map((w) => ({
            label: w.name ? `${w.name}${w.status ? ` (${w.status})` : ` (${w.webset_id})`}` : w.webset_id,
            value: w.webset_id,
          }));
        },
      };
    }
    if (this.action === "cancel" || this.action === "delete") {
      props.destructiveWarning = {
        type: "alert",
        alertType: "warning",
        content: "Cancelling or deleting a webset cannot be undone.",
      };
    }
    if (this.action === "create") {
      props.webset = {
        type: "object",
        label: "Webset Payload",
        description:
          'For kind `"route"`, provide `target` (`{"vendor":"acme-data","path":"search","method":"GET"}`) and `mapping` (`target` is `query`, `body`, `header`, or `path`). For kind `"extract"`, each row needs `"url"` (`[{"url":"PAGE_ADDRESS"}]`) and `extract` uses `{"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}}` (valid `output_mode` values: `markdown`, `text`, `json`, `links`, `semantic_tree`, `xhr_json`; `page_json` is not supported). Terminal status is `"done"` and progress counts are under `counts.total`.',
      };
    }
    if (this.action === "rows") {
      props.offset = { type: "integer", label: "Row Offset", default: 0, optional: true };
      props.limit = { type: "integer", label: "Row Limit", default: 50, optional: true };
    }
    if (this.action === "export") {
      props.format = {
        type: "string",
        label: "Export Format",
        options: ["jsonl", "csv"],
        default: "jsonl",
        optional: true,
      };
    }
    if (this.action === "resume") {
      props.maxCostCredits = {
        type: "string",
        label: "Max Cost Credits",
        description:
          "Optional updated credit cap (positive number) when resuming a paused or cost-capped webset. Leave empty to keep the existing cap.",
        optional: true,
      };
    }
    return props;
  },
  async run({ $ }) {
    const id = String(this.websetId || "");
    let res;
    switch (this.action) {
      case "list":
        res = await this.apiclay.listWebsets();
        break;
      case "create":
        res = await this.apiclay.createWebset({ webset: this.webset });
        break;
      case "status":
        if (!id.trim()) throw new Error('websetId is required for action "status"');
        res = await this.apiclay.getWebset({ websetId: id });
        break;
      case "rows":
        if (!id.trim()) throw new Error('websetId is required for action "rows"');
        res = await this.apiclay.getWebsetRows({ websetId: id, offset: this.offset, limit: this.limit });
        break;
      case "export":
        if (!id.trim()) throw new Error('websetId is required for action "export"');
        res = await this.apiclay.exportWebset({ websetId: id, format: this.format });
        break;
      case "pause":
      case "resume":
      case "cancel":
      case "delete":
        if (!id.trim()) throw new Error(`websetId is required for action "${this.action}"`);
        res = await this.apiclay.controlWebset({
          websetId: id,
          action: this.action,
          maxCostCredits: this.maxCostCredits,
        });
        break;
      default:
        if (id.trim()) {
          res = await this.apiclay.controlWebset({
            websetId: id,
            action: this.action,
            maxCostCredits: this.maxCostCredits,
          });
          break;
        }
        throw new Error(`Unsupported webset action "${this.action}"`);
    }
    $.export("$summary", `Webset action ${this.action} succeeded`);
    return res;
  },
};
