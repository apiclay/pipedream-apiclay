import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-get-account-status",
  name: "Get Account Credit Status",
  description:
    "Fetch live credit balance, daily spend, and totals for up to 7 days. Response includes timezone (not tz). Free. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: true,
  },
  type: "action",
  props: {
    apiclay,
    tz: {
      type: "string",
      label: "IANA Time Zone",
      description: "Time zone name such as UTC or America/New_York.",
      default: "UTC",
      optional: true,
    },
    days: {
      type: "integer",
      label: "Number of Days (1-7)",
      description: "How many days of daily spend to return, from 1 to 7.",
      default: 7,
      optional: true,
    },
    startDate: {
      type: "string",
      label: "Start Date (YYYY-MM-DD)",
      description:
        "First day to include, such as `2026-12-01`. Any trailing ISO time (`T...`) is stripped automatically. Leave empty for the most recent days.",
      optional: true,
    },
    includeAnalytics: {
      type: "boolean",
      label: "Include Analytics",
      description: "Also return per-API daily spend and hourly call counts for the selected days.",
      default: false,
      optional: true,
    },
  },
  async run({ $ }) {
    const res = await this.apiclay.getAccountStatus({
      tz: this.tz,
      days: this.days,
      startDate: this.startDate,
      includeAnalytics: this.includeAnalytics,
    });
    $.export("$summary", `Account balance: ${res?.balance ?? "loaded"}`);
    return res;
  },
};
