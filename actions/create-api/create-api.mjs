import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-create-api",
  name: "Create API Listing",
  description: "Create a public or private ApiClay API listing via POST /v1/apis (requires status and boolean is_active). [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    apiPayload: {
      type: "object",
      label: "API Listing Payload",
      description: 'Must include status ("public" or "private") and boolean is_active (true=Publish, false=Draft).',
    },
  },
  async run({ $ }) {
    const res = await this.apiclay.createApi({ apiPayload: this.apiPayload });
    $.export("$summary", `Created API listing ${res?.username || ""}`.trim());
    return res;
  },
};
