import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-update-client-app",
  name: "Update Client App",
  description:
    "Pause or resume a client app, remove routes or origins, or update localhost and spend alert limits. Free. [See the documentation](https://apiclay.com/docs/apiclay-client-apps.md)",
  version: "0.0.2",
  annotations: {
    destructiveHint: true,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    appId: {
      propDefinition: [apiclay, "appId"],
    },
    paused: {
      type: "boolean",
      label: "Paused",
      description: "Set true to stop all calls for this client app, or false to resume.",
      optional: true,
    },
    localCallsPerHour: {
      type: "integer",
      label: "Localhost Calls Per Hour",
      description: "Web only. Set to 0 to disable localhost calls.",
      optional: true,
    },
    spendAlertCreditsPerDay: {
      type: "string",
      label: "Spend Alert Credits Per Day",
      description: "Optional daily credit spend threshold (0 disables).",
      optional: true,
    },
    removeRoutes: {
      type: "string",
      label: "Routes to Remove (JSON Array)",
      description: 'Optional JSON array of `{"vendor","method","path"}` objects to remove.',
      optional: true,
    },
    removeWebOrigins: {
      propDefinition: [apiclay, "webOrigins"],
      label: "Web Origins to Remove",
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.updateClientApp({
      appId: this.appId,
      paused: this.paused,
      localCallsPerHour: this.localCallsPerHour,
      spendAlertCreditsPerDay:
        this.spendAlertCreditsPerDay !== undefined &&
        this.spendAlertCreditsPerDay !== null &&
        this.spendAlertCreditsPerDay !== ""
          ? Number(this.spendAlertCreditsPerDay)
          : undefined,
      removeRoutes: this.removeRoutes,
      removeWebOrigins: this.removeWebOrigins,
    });
    $.export("$summary", `Updated Client App ${this.appId}`);
    return response;
  },
};
