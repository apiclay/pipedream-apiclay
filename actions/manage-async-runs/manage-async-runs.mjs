import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-manage-async-runs",
  name: "Manage Async Runs",
  description:
    "Poll status, cancel, or approve an asynchronous ApiClay run started with Run Asynchronously. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  annotations: {
    destructiveHint: true,
    openWorldHint: true,
    readOnlyHint: false,
  },
  type: "action",
  props: {
    apiclay,
    action: {
      type: "string",
      label: "Action",
      description: "Choose whether to poll status, cancel, or approve the asynchronous run.",
      options: ["status", "cancel", "approve"],
      default: "status",
      reloadProps: true,
    },
    runId: {
      type: "string",
      label: "Async Run",
      description: "The run_id returned when starting an asynchronous route call.",
    },
  },
  async additionalProps() {
    const props = {};
    if (this.action === "cancel") {
      props.onlyApproving = {
        type: "boolean",
        label: "Only If Approving",
        description: "When enabled, cancels only if the run is currently in the approving state.",
        default: false,
        optional: true,
      };
      props.cancelWarning = {
        type: "alert",
        alertType: "warning",
        content: "Cancelling an active async run stops further execution and cannot be undone.",
      };
    }
    if (this.action === "approve") {
      props.inputs = {
        type: "object",
        label: "Approval Inputs (JSON)",
        description:
          "Optional key-value inputs required for stage-two approval, such as a verification code.",
        optional: true,
      };
    }
    return props;
  },
  async run({ $ }) {
    let res;
    switch (this.action) {
      case "status":
        res = await this.apiclay.getAsyncRun({ runId: this.runId });
        break;
      case "cancel":
        res = await this.apiclay.cancelAsyncRun({
          runId: this.runId,
          onlyApproving: this.onlyApproving,
        });
        break;
      case "approve":
        res = await this.apiclay.approveAsyncRun({
          runId: this.runId,
          inputs: this.inputs,
        });
        break;
      default:
        throw new Error(`Unsupported async run action "${this.action}"`);
    }
    $.export("$summary", `Async run ${this.action} succeeded for ${this.runId}`);
    return res;
  },
};
