import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-list-client-apps",
  name: "List Client Apps",
  description:
    "List your ApiClay Client Apps or inspect one Client App with daily usage and SDK snippets via MCP (free). [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    appId: {
      propDefinition: [apiclay, "appId"],
      optional: true,
    },
    cursor: {
      type: "string",
      label: "Pagination Cursor",
      description: "Optional `next_cursor` returned by a previous List Client Apps call.",
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.listClientApps({
      appId: this.appId,
      cursor: this.cursor,
    });
    if (this.appId) {
      $.export("$summary", `Loaded Client App ${this.appId}`);
    } else {
      const count = Array.isArray(response?.apps) ? response.apps.length : 0;
      $.export("$summary", `Listed ${count} ApiClay Client App${count === 1 ? "" : "s"}`);
    }
    return response;
  },
};
