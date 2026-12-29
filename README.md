# ApiClay for Pipedream: 1,500+ APIs, Web Extraction, Websets and Signed Webhook Source

Connect Pipedream workflows to 1,500+ REST APIs, extract live webpages, run bulk Websets, and trigger on auto-managed signed webhooks with one key.

## Why Use ApiClay with Pipedream

Pipedream developers often connect multiple external APIs, scrape JS-rendered webpages, and react to upstream changes inside one workflow. With `@pipedream/apiclay`, a single `apiclay_*` account provides 17 pre-built actions and an instant webhook source backed by ApiClay's `/v1/api/*`, `/v1/mcp`, and `/v1/` REST API endpoints.

- **One key, 1,500+ APIs**: Search the catalog, inspect route parameters, and invoke any vendor route with unified billing and automatic refunds on failed calls.
- **Built-in webpage extraction**: Convert dynamic SPAs into Markdown, Page JSON, DOM JSON, semantic trees, visible text, or links via `/v1/api/apiclay/extract` or the dedicated `apiclay_extract_url` MCP tool.
- **Auto-managed instant Monitor webhook source**: `apiclay-monitor-changed` registers your Scheduled Monitor via `POST /v1/monitors` on `activate`, verifies `X-ApiClay-Signature-256` with `crypto.timingSafeEqual`, emits verified events, and deletes the monitor via `DELETE /v1/monitors/<id>` on `deactivate`.

## Included Components (17 Actions + 1 Instant Source)

- **Catalog and Gateway**: `apiclay-search-apis`, `apiclay-describe-api`, `apiclay-call-api` (supports `X-ApiClay-Async` and HTML/render/proxy overrides), `apiclay-extract-url` (GET single + POST 20-URL batch), `apiclay-extract-url-mcp` (`apiclay_extract_url`).
- **Client Apps (MCP)**: `apiclay-list-client-apps`, `apiclay-create-client-app`, `apiclay-add-client-app`, `apiclay-update-client-app`, `apiclay-call-client-app`.
- **Monitors, Websets, Account, Automations, and Publishing**: `apiclay-manage-monitors`, `apiclay-manage-websets`, `apiclay-get-account-status`, `apiclay-get-pricing-catalog`, `apiclay-manage-automations`, `apiclay-import-spec` (`POST /v1/import`, pasted kinds only), `apiclay-create-api` (`POST /v1/apis` with required `status` and `is_active`).
- **Instant Source**: `apiclay-monitor-changed` (`activate`/`deactivate` monitor auto-registration + timing-safe HMAC verification).

## Local Testing

Requires Node.js 18.17+.

```bash
npm test
```

## Resources and License

- Maintained by: ApiClay Team
- Website: [https://apiclay.com](https://apiclay.com)
- API Marketplace: [https://apiclay.com/discover](https://apiclay.com/discover)
- API Keys Dashboard: [https://apiclay.com/dashboard/keys](https://apiclay.com/dashboard/keys)
- LLM Documentation Index: [https://apiclay.com/llms.txt](https://apiclay.com/llms.txt)
- Plugin Privacy Policy: [PRIVACY.md](PRIVACY.md)
- Privacy Policy: [https://apiclay.com/privacy](https://apiclay.com/privacy)
- Terms of Service: [https://apiclay.com/terms](https://apiclay.com/terms)
- Support: [hello@apiclay.com](mailto:hello@apiclay.com) | [https://apiclay.com/contact](https://apiclay.com/contact)

Licensed under the MIT License.
