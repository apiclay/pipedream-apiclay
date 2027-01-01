import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-extract-url",
  name: "Extract URL",
  description:
    "Extract clean Markdown, Page JSON, DOM JSON, links, or text from one webpage or up to 20 webpages. Uses credits. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    url: {
      type: "string",
      label: "Target URL (Single Mode)",
      description:
        "Public http(s) URL to extract. For slow pages that take longer than 30 seconds, use Manage Bulk Websets.",
      optional: true,
    },
    urls: {
      type: "string[]",
      label: "Batch URLs (Optional, up to 20)",
      description:
        "Array of 1-20 URLs to extract in one call. For slow pages or batches over 30 seconds, use Manage Bulk Websets.",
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
    useOwnProxy: {
      propDefinition: [apiclay, "useOwnProxy"],
    },
    extractSpec: {
      type: "string",
      label: "Declarative Extract Spec (JSON)",
      description: "Optional structured extraction specification.",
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
      useOwnProxy: this.useOwnProxy,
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
