import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-automations",
  name: "Manage Automations",
  description:
    "List saved automations, create an automation, or list automation execution runs. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      options: ["list", "create", "runs"],
      default: "list",
      reloadProps: true,
    },
  },
  async additionalProps() {
    const props = {};
    const app = this.apiclay;
    if (this.action === "create") {
      props.automation = {
        type: "object",
        label: "Automation Payload",
        description:
          'Creates and saves an automation (it does not run automatically). Must include `name` and `upstream_url`, for example `{"name":"Daily page","upstream_url":"PAGE_ADDRESS","method":"GET","output_mode":"text"}`.',
      };
    }
    if (this.action === "runs") {
      props.automationId = {
        type: "string",
        label: "Automation (Filter)",
        description: "Optional automation filter when listing runs.",
        optional: true,
        async options() {
          const client = this?.apiclay || app;
          const res = await client.listAutomations();
          const automations = Array.isArray(res?.automations) ? res.automations : [];
          return automations.map((a) => ({
            label: a.name ? `${a.name} (${a.automation_id})` : a.automation_id,
            value: a.automation_id,
          }));
        },
      };
      props.limit = { type: "integer", label: "Runs Limit", default: 50, optional: true };
    }
    return props;
  },
  async run({ $ }) {
    let res;
    if (this.action === "list") res = await this.apiclay.listAutomations();
    else if (this.action === "create") res = await this.apiclay.createAutomation({ automation: this.automation });
    else if (this.action === "runs") res = await this.apiclay.listAutomationRuns({ automationId: this.automationId, limit: this.limit });
    else throw new Error(`Unsupported automation action "${this.action}"`);
    $.export("$summary", `Automation action ${this.action} succeeded`);
    return res;
  },
};
