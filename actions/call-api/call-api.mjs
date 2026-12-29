import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-call-api",
  name: "Call ApiClay API Route",
  description: "Call any ApiClay marketplace route via /v1/api/<vendor>/<path> with unified authentication and automatic fair billing. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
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
    headers: {
      type: "object",
      label: "Public Headers",
      description: "Optional public headers declared by the vendor route.",
      optional: true,
    },
    htmlMode: {
      propDefinition: [apiclay, "htmlMode"],
    },
    renderMode: {
      propDefinition: [apiclay, "renderMode"],
    },
    htmlSelector: {
      propDefinition: [apiclay, "htmlSelector"],
    },
    proxyConfig: {
      propDefinition: [apiclay, "proxyConfig"],
    },
    requestId: {
      type: "string",
      label: "Idempotency Request ID (X-Request-ID)",
      optional: true,
    },
    asyncMode: {
      type: "boolean",
      label: "Run Asynchronously (X-ApiClay-Async)",
      description: "Send X-ApiClay-Async: true for slow routes, then poll /v1/api/apiclay/runs/<id>.",
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.callRoute({
      vendor: this.vendor,
      path: this.path,
      method: this.method,
      query: this.query,
      body: this.body,
      headers: this.headers,
      htmlMode: this.htmlMode,
      renderMode: this.renderMode,
      htmlSelector: this.htmlSelector,
      proxyConfig: this.proxyConfig,
      requestId: this.requestId,
      asyncMode: this.asyncMode,
    });
    $.export("$summary", `${response.method} /v1/api/${response.vendor}/${response.path} -> HTTP ${response.status}`);
    return response;
  },
};
