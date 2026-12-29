import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-get-account-status",
  name: "Get Account Credit Status",
  description: "Fetch live ApiClay credit balance, daily spend, and 30-day totals via GET /v1/account/status (free). [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    tz: { type: "string", label: "IANA Time Zone", default: "UTC", optional: true },
    includeAnalytics: { type: "boolean", label: "Include Analytics", default: false, optional: true },
  },
  async run({ $ }) {
    const res = await this.apiclay.getAccountStatus({ tz: this.tz, includeAnalytics: this.includeAnalytics });
    $.export("$summary", `Account balance: ${res?.balance ?? "loaded"}`);
    return res;
  },
};
