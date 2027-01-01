import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import apiclay, { guessFileExtension } from "../../apiclay.app.mjs";

export default {
  key: "apiclay-call-api",
  name: "Call API Route",
  description:
    "Call any route of any API in the marketplace with unified billing and automatic refunds on failed calls. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: true,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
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
      description: "Optional JSON body for POST, PUT, PATCH, and DELETE requests. Leave empty for GET and HEAD.",
      optional: true,
    },
    headers: {
      type: "object",
      label: "Custom Headers",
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
    asyncMode: {
      type: "boolean",
      label: "Run Asynchronously",
      description:
        "Enable for routes that can take longer than 30 seconds. Returns a run_id immediately; use Manage Async Runs to poll status, cancel, or approve. Not supported on `apiclay/extract`.",
      optional: true,
    },
    proxyConfig: {
      propDefinition: [apiclay, "proxyConfig"],
    },
    useOwnProxy: {
      propDefinition: [apiclay, "useOwnProxy"],
    },
    requestId: {
      type: "string",
      label: "Idempotency Key",
      description: "Optional idempotency key to prevent duplicate charges on retry.",
      optional: true,
    },
    saveToTmp: {
      type: "boolean",
      label: "Save Binary File to /tmp",
      description:
        "When a route returns an image, PDF, or other binary file, save raw bytes to `/tmp`, return `filePath`, and omit inline `base64` to stay within step export size limits.",
      default: false,
      optional: true,
    },
  },
  async run({ $ }) {
    const saveToTmp = Boolean(this.saveToTmp);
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
      useOwnProxy: this.useOwnProxy,
      requestId: this.requestId,
      asyncMode: this.asyncMode,
      saveToTmp,
      returnRawBuffer: saveToTmp,
    });
    const rawBuffer = response._rawBuffer;
    delete response._rawBuffer;
    if (response.isBinary && saveToTmp) {
      delete response.base64;
      if (Buffer.isBuffer(rawBuffer)) {
        const ext = guessFileExtension(response.contentType);
        const safeName =
          `${response.vendor}-${response.path}`
            .replace(/[^a-zA-Z0-9._-]+/g, "_")
            .replace(/^_+|_+$/g, "")
            .slice(0, 100) || "file";
        const suffix = crypto.randomBytes(4).toString("hex");
        const filePath = path.join("/tmp", `apiclay-${safeName}-${Date.now()}-${suffix}.${ext}`);
        await fs.promises.writeFile(filePath, rawBuffer);
        response.filePath = filePath;
      }
    }
    $.export("$summary", `${response.method} ${response.vendor}/${response.path} -> HTTP ${response.status}`);
    return response;
  },
};
