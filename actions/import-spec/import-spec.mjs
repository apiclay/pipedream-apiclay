import apiclay, { VALID_IMPORT_KINDS } from "../../apiclay.app.mjs";

export default {
  key: "apiclay-import-spec",
  name: "Import API Spec into Drafts",
  description:
    "Parse pasted cURL, OpenAPI, Postman, HAR, or Chrome Recorder text into route drafts (pasted text only). Free. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: true,
  },
  type: "action",
  props: {
    apiclay,
    content: { type: "string", label: "Pasted Spec Content" },
    kind: { type: "string", label: "Spec Kind", options: VALID_IMPORT_KINDS, default: "auto", optional: true },
  },
  async run({ $ }) {
    const res = await this.apiclay.importSpec({ content: this.content, kind: this.kind });
    $.export("$summary", `Imported spec (${res?.kind_detected || this.kind})`);
    return res;
  },
};
