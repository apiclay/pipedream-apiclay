import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-extract-url-mcp",
  name: "Extract URL via MCP (apiclay_extract_url)",
  description: "Call the dedicated apiclay_extract_url MCP tool to read 1 or up to 20 webpages (billed). [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    url: { type: "string", label: "Single URL", optional: true },
    urls: { type: "string[]", label: "Batch URLs (up to 20)", optional: true },
    format: { propDefinition: [apiclay, "extractOutputMode"] },
    render: { propDefinition: [apiclay, "renderMode"] },
    selector: { propDefinition: [apiclay, "htmlSelector"] },
    proxyType: { type: "string", label: "ApiClay Proxy Pool", default: "residential", optional: true },
    country: { type: "string", label: "Proxy Country (ISO-2)", default: "US", optional: true },
    capBytes: { type: "integer", label: "Proxy Cap Bytes", default: 2000000, optional: true },
    hostname: { type: "string", label: "Custom Proxy Host (host:port)", optional: true },
    username: { type: "string", label: "Custom Proxy Username", optional: true },
    password: { type: "string", label: "Custom Proxy Password", secret: true, optional: true },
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
      hostname: this.hostname,
      username: this.username,
      password: this.password,
    });
    $.export("$summary", `apiclay_extract_url -> HTTP ${res?.status ?? 200}`);
    return res;
  },
};
