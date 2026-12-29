import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-describe-api",
  name: "Describe ApiClay API",
  description: "Inspect a vendor API's routes, inputs, pricing, and examples via MCP (apiclay_describe_api). Free. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    vendor: {
      propDefinition: [apiclay, "vendor"],
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.describeApi({
      vendor: this.vendor,
    });
    const routes = Array.isArray(response?.routes) ? response.routes.length : 0;
    $.export("$summary", `Described ${this.vendor} (${routes} route${routes === 1 ? "" : "s"})`);
    return response;
  },
};
