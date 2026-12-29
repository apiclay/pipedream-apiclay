import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-extract-url",
  name: "Extract URL with ApiClay",
  description: "Extract clean Markdown, Page JSON, DOM JSON, links, or text from 1 URL (GET) or up to 20 URLs (POST) via /v1/api/apiclay/extract. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    url: {
      type: "string",
      label: "Target URL (Single Mode)",
      description: "Public http(s) URL to extract via GET /v1/api/apiclay/extract.",
      optional: true,
    },
    urls: {
      type: "string[]",
      label: "Batch URLs (Optional, up to 20)",
      description: "Array of 1-20 URLs to extract in batch via POST /v1/api/apiclay/extract.",
      optional: true,
    },
    outputMode: {
      propDefinition: [apiclay, "extractOutputMode"],
    },
    renderMode: {
      propDefinition: [apiclay, "renderMode"],
    },
    waitUntil: {
      propDefinition: [apiclay, "waitUntil"],
    },
    htmlSelector: {
      propDefinition: [apiclay, "htmlSelector"],
    },
    proxyConfig: {
      propDefinition: [apiclay, "proxyConfig"],
      default: '{"apiclay":"residential","country":"US","cap_bytes":2000000}',
    },
    extractSpec: {
      type: "string",
      label: "Declarative Extract Spec JSON (X-ApiClay-Extract)",
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.extractUrl({
      url: this.url,
      urls: this.urls,
      outputMode: this.outputMode,
      renderMode: this.renderMode,
      waitUntil: this.waitUntil,
      htmlSelector: this.htmlSelector,
      proxyConfig: this.proxyConfig,
      extractSpec: this.extractSpec,
    });
    $.export(
      "$summary",
      response.batched
        ? `Extracted ${response.count} URL${response.count === 1 ? "" : "s"} in batch`
        : `Extracted ${response.url} as ${response.outputMode}`,
    );
    return response;
  },
};
