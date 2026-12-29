import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-automations",
  name: "Manage Automations",
  description: "List saved Automations, create an Automation, or list Automation execution runs via /v1/automations. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    action: { type: "string", label: "Action", options: ["list", "create", "runs"], default: "list" },
    automation: { type: "object", label: "Automation Payload (for create)", optional: true },
    automationId: { type: "string", label: "Automation ID Filter (for runs)", optional: true },
    limit: { type: "integer", label: "Runs Limit", default: 50, optional: true },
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
