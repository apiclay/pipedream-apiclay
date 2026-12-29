import apiclay from "../../apiclay.app.mjs";

export default {
  key: "apiclay-search-apis",
  name: "Search ApiClay APIs",
  description: "Search the ApiClay marketplace via MCP (apiclay_search_apis). Free; calls no billable route. [See the documentation](https://apiclay.com/llms.txt)",
  version: "0.0.1",
  type: "action",
  props: {
    apiclay,
    query: {
      type: "string",
      label: "Search Query",
      description: "Keywords matching vendor username, title, short description, tags, or category.",
      optional: true,
    },
    category: {
      type: "string",
      label: "Category",
      description: "Optional exact category name (case-insensitive).",
      optional: true,
    },
    datasourceType: {
      propDefinition: [apiclay, "datasourceType"],
    },
    limit: {
      type: "integer",
      label: "Limit",
      description: "Maximum number of APIs to return.",
      default: 20,
      optional: true,
    },
  },
  async run({ $ }) {
    const response = await this.apiclay.searchApis({
      query: this.query,
      category: this.category,
      datasourceType: this.datasourceType,
      limit: this.limit,
    });
    const count = Array.isArray(response?.results) ? response.results.length : 0;
    $.export("$summary", `Found ${count} ApiClay API${count === 1 ? "" : "s"}`);
    return response;
  },
};
