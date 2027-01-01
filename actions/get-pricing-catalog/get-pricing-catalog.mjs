import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-get-pricing-catalog",
  name: "Get Pricing Catalog",
  description:
    "Fetch live proxy pools, countries, per-GB rates, and browser or CAPTCHA fees. Free. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: true,
  },
  type: "action",
  props: { apiclay },
  async run({ $ }) {
    const res = await this.apiclay.getPricingCatalog();
    $.export("$summary", "Loaded pricing catalog");
    return res;
  },
};
