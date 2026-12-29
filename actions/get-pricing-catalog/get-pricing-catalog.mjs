import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-get-pricing-catalog",
  name: "Get Pricing Catalog",
  description: "Fetch live ApiClay proxy pools, countries, per-GB rates, and browser/CAPTCHA fees via GET /v1/pricing/catalog (free). [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: { apiclay },
  async run({ $ }) {
    const res = await this.apiclay.getPricingCatalog();
    $.export("$summary", "Loaded ApiClay pricing catalog");
    return res;
  },
};
