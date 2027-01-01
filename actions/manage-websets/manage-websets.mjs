import apiclay, { websetPayloadFromFields } from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-websets",
  name: "Manage Bulk Websets",
  description:
    "Create bulk jobs of up to 10,000 rows, check status, read rows, export JSONL or CSV, or pause, resume, cancel, and delete websets. [See the documentation](https://apiclay.com/llms.txt)",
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
      props.websetName = { type: "string", label: "Webset Name", optional: true };
      props.kind = {
        type: "string",
        label: "Kind",
        description: "`route` calls an API once for each row. `extract` reads one web page for each row.",
        options: ["route", "extract"],
        default: "route",
        optional: true,
      };
      props.rows = {
        type: "string",
        label: "Rows (JSON Array)",
        description:
          'Up to 10,000 rows with the same columns, for example `[{"station":"KJFK"},{"station":"KLAX"}]`. For kind `extract`, each row needs the column `url`.',
        optional: true,
      };
      props.target = {
        type: "string",
        label: "Route Target (JSON)",
        description:
          'For kind `route`: the API to call for each row, for example `{"vendor":"apiweathergov","path":"get_station","method":"GET"}`.',
        optional: true,
      };
      props.mapping = {
        type: "string",
        label: "Column Mapping (JSON Array)",
        description:
          'For kind `route`: which column fills which input of the API, for example `[{"column":"station","target":"query","name":"stationId"}]`. `target` is `query`, `body`, `header` or `path`.',
        optional: true,
      };
      props.extract = {
        type: "string",
        label: "Extract Options (JSON)",
        description:
          'For kind `extract`: how each page is read, for example `{"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}}`.',
        optional: true,
      };
      props.concurrency = {
        type: "integer",
        label: "Concurrency",
        description: "How many rows run at the same time, from 1 to 50.",
        default: 8,
        optional: true,
      };
      props.maxCostCredits = {
        type: "string",
        label: "Max Cost Credits",
        description: "The most credits this job may use. Leave empty for no limit.",
        optional: true,
      };
      props.webset = {
        type: "object",
        label: "Webset Payload",
        description:
          'Advanced. If you fill in this field, only this field is used and the separate fields above are ignored. A value may be JSON text. For kind `"route"`, provide `target` (`{"vendor":"acme-data","path":"search","method":"GET"}`) and `mapping` (`target` is `query`, `body`, `header`, or `path`). For kind `"extract"`, each row needs `"url"` (`[{"url":"PAGE_ADDRESS"}]`) and `extract` uses `{"output_mode":"markdown","render_mode":"auto","proxy":{"visibility":"apiclay","type":"residential","country":"US"}}` (valid `output_mode` values: `markdown`, `text`, `json`, `links`, `semantic_tree`, `xhr_json`; `page_json` is not supported). Terminal status is `"done"` and progress counts are under `counts.total`.',
        optional: true,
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
        res = await this.apiclay.createWebset({
          webset: websetPayloadFromFields(this.webset, {
            name: this.websetName,
            kind: this.kind,
            rows: this.rows,
            target: this.target,
            mapping: this.mapping,
            extract: this.extract,
            concurrency: this.concurrency,
            maxCostCredits: this.maxCostCredits,
          }),
        });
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
