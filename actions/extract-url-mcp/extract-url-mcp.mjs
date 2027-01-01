import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-extract-url-mcp",
  name: "Extract URL via MCP",
  description:
    "Extract clean Markdown, JSON, links, or text from one webpage or up to 20 webpages over MCP. For slow pages or batches over 30 seconds, use Manage Bulk Websets. Uses credits. [See the documentation](https://apiclay.com/llms.txt)",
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
      label: "Single URL",
      description: "Public http(s) URL to extract. Provide either Single URL or Batch URLs.",
      optional: true,
    },
    urls: {
      type: "string[]",
      label: "Batch URLs (up to 20)",
      description: "Multiple URLs to extract in one call. For slow pages or large batches over 30 seconds, use Manage Bulk Websets.",
      optional: true,
    },
    format: { propDefinition: [apiclay, "extractOutputMode"] },
    render: { propDefinition: [apiclay, "renderMode"] },
    selector: { propDefinition: [apiclay, "htmlSelector"] },
    proxyType: {
      type: "string",
      label: "Proxy Pool",
      description: "ApiClay proxy pool (for example residential, mobile, isp, or datacenter).",
      default: "residential",
      optional: true,
    },
    country: { type: "string", label: "Proxy Country (ISO-2)", default: "US", optional: true },
    capBytes: { type: "integer", label: "Proxy Cap Bytes", default: 2000000, optional: true },
    useOwnProxy: { propDefinition: [apiclay, "useOwnProxy"] },
  },
  async run({ $ }) {
    const res = await this.apiclay.extractUrlViaMcp({
      url: this.url,
      urls: this.urls,
      format: this.format,
      render: this.render,
      selector: this.selector,
      proxyType: this.proxyType,
      country: this.country,
      capBytes: this.capBytes,
      useOwnProxy: this.useOwnProxy,
    });
    $.export("$summary", `Extracted webpage via MCP (HTTP ${res?.status ?? 200})`);
    return res;
  },
};
