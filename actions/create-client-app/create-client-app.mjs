import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-create-client-app",
  name: "Create Client App",
  description:
    "Create a live public web, iOS, or Android client app with allowed routes and SDK snippets. Free. [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    name: {
      type: "string",
      label: "App Name",
      description: "Human-readable client app name (1-80 characters).",
    },
    platform: {
      propDefinition: [apiclay, "platform"],
    },
    routes: {
      type: "string",
      label: "Allowed Routes (JSON Array)",
      description: 'JSON array of `{"vendor","method","path"}` route objects the client app may call.',
    },
    webOrigins: {
      propDefinition: [apiclay, "webOrigins"],
    },
    requestId: {
      type: "string",
      label: "Idempotency Key",
      description: "Optional 8-64 character idempotency key (auto-generated if omitted).",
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
