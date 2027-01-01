import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-add-client-app",
  name: "Add Routes or Origins to Client App",
  description:
    "Add allowed API routes or https:// web origins to an existing client app. Free. [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.2",
  annotations: {
    destructiveHint: false,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    appId: {
      propDefinition: [apiclay, "appId"],
    },
    routes: {
      type: "string",
      label: "Routes to Add (JSON Array)",
      description: 'Optional JSON array of `{"vendor","method","path"}` route objects.',
      optional: true,
    },
    webOrigins: {
      propDefinition: [apiclay, "webOrigins"],
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.addClientApp({
      appId: this.appId,
      routes: this.routes,
      webOrigins: this.webOrigins,
    });
    $.export("$summary", `Updated Client App ${this.appId}`);
    return response;
  },
};
