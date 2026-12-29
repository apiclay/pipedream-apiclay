import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-call-client-app",
  name: "Call Route as Client App",
  description:
    "Test-call an allowed vendor route as an ApiClay Client App with its permission group and limits enforced via MCP (billed). [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    appId: {
      propDefinition: [apiclay, "appId"],
    },
    vendor: {
      propDefinition: [apiclay, "vendor"],
    },
    path: {
      propDefinition: [apiclay, "path"],
    },
    method: {
      propDefinition: [apiclay, "method"],
    },
    query: {
      type: "object",
      label: "Query Parameters",
      description: "Optional key-value query parameters.",
      optional: true,
    },
    body: {
      type: "object",
      label: "JSON Request Body",
      description: "Optional JSON body for POST/PUT/PATCH/DELETE requests.",
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.callClientApp({
      appId: this.appId,
      vendor: this.vendor,
      path: this.path,
      method: this.method,
      query: this.query,
      body: this.body,
    });
    $.export(
      "$summary",
      `${this.appId}: ${response?.method || this.method || "GET"} ${this.vendor}/${this.path} -> HTTP ${response?.status ?? ""}`,
    );
    return response;
  },
};
