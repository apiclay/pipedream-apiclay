import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-create-client-app",
  name: "Create Client App",
  description:
    "Create a live public web, iOS, or Android ApiClay Client App with allowed routes and SDK snippets via MCP (free). [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    name: {
      type: "string",
      label: "App Name",
      description: "Human-readable Client App name (1-80 characters).",
    },
    platform: {
      propDefinition: [apiclay, "platform"],
    },
    routes: {
      type: "string",
      label: "Allowed Routes (JSON Array)",
      description: 'JSON array of `{"vendor","method","path"}` route objects the Client App may call.',
    },
    webOrigins: {
      propDefinition: [apiclay, "webOrigins"],
    },
    requestId: {
      type: "string",
      label: "Idempotency Request ID",
      description: "Optional 8-64 character idempotency ID (auto-generated if omitted).",
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.createClientApp({
      name: this.name,
      platform: this.platform,
      routes: this.routes,
      webOrigins: this.webOrigins,
      requestId: this.requestId,
    });
    $.export("$summary", `Created Client App ${response?.app_id || this.name} (${this.platform || "web"})`);
    return response;
  },
};
