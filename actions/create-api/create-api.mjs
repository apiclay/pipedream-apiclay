import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-create-api",
  name: "Create API Listing",
  description:
    "Create a public or private API listing. Returns status and is_active alongside the created listing. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    apiPayload: {
      type: "object",
      label: "API Listing Payload",
      description:
        'Must include `name`, `short_title`, `version`, `about`, `category`, `tags`, `pay_as_you_go_price`, `datasource_type` (for example `"custom_http_api"`), `status` (`"public"` or `"private"`), and boolean `is_active` (`true`=Publish, `false`=Draft).',
    },
  },
  async run({ $ }) {
    const res = await this.apiclay.createApi({ apiPayload: this.apiPayload });
    $.export("$summary", `Created API listing ${res?.username || ""}`.trim());
    return res;
  },
};
