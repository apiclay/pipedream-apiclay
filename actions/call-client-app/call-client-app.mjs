import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-call-client-app",
  name: "Call Route as Client App",
  description:
    "Test-call an allowed vendor route as a client app with its permission group and limits enforced. Uses credits. [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.2",
  annotations: {
    destructiveHint: true,
    openWorldHint: true,
    readOnlyHint: false,
  },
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
      propDefinition: [apiclay, "path", (c) => ({ vendor: c.vendor })],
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
      label: "Request Body (JSON)",
      description: "Optional JSON body for POST, PUT, PATCH, and DELETE requests. Leave empty for GET.",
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
