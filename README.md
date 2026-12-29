# ApiClay for Pipedream: 1,500+ APIs, Web Extraction, Websets and Signed Webhook Source

Connect Pipedream workflows to 1,500+ REST APIs, extract live webpages, run bulk Websets, and trigger on auto-managed signed webhooks with one key.

## Why Use ApiClay with Pipedream

Pipedream developers often connect multiple external APIs, scrape JS-rendered webpages, and react to upstream changes inside one workflow. With `@pipedream/apiclay`, a single `apiclay_*` account provides 18 pre-built actions and an instant webhook source backed by ApiClay's `/v1/api/*`, `/v1/mcp`, and `/v1/` REST API endpoints.

- **One key, 1,500+ APIs**: Search the catalog, inspect route parameters, pick vendor routes dynamically, and invoke any route with unified billing and automatic refunds on failed calls.
- **Binary and file responses**: Screenshots, PDFs, images, and other binary upstream responses preserve exact bytes with bounded streaming reads, a 2 MiB inline Base64 cap (`isBinary`, `base64`, `byteLength`, `binaryTruncated`), and direct `/tmp` writing via `saveToTmp` (which omits inline `base64` to stay within step export size limits).
- **Built-in webpage extraction**: Convert dynamic SPAs into Markdown, Page JSON, DOM JSON, semantic trees, visible text, or links via `apiclay-extract-url` (single or 20-URL batch) or `apiclay-extract-url-mcp`.
- **Account-level own proxy support**: Optional custom proxy credentials live on the connected ApiClay account (`$auth.proxy_hostname`, `$auth.proxy_username`, `$auth.proxy_password`) and are enabled per step via `Use My Own Proxy`, keeping passwords out of workflow step forms.
- **Auto-managed instant Monitor webhook source**: `apiclay-monitor-changed` generates a random 32-byte signing secret on `activate`, stores it in `$.service.db`, registers the Scheduled Monitor via `POST /v1/monitors`, verifies `X-ApiClay-Signature-256` with `crypto.timingSafeEqual`, emits verified events with ISO 8601 timestamps, and deletes the monitor on `deactivate`.

## Included Components (18 Actions + 1 Instant Source)

- **Catalog and Gateway**: `apiclay-search-apis`, `apiclay-describe-api`, `apiclay-call-api` (dynamic route picker, bounded binary file handling with `/tmp` export, async mode for runs over 30s, own-proxy toggle), `apiclay-manage-async-runs` (poll status, cancel, and approve asynchronous runs), `apiclay-extract-url` (single + 20-URL batch), `apiclay-extract-url-mcp`.
- **Client Apps**: `apiclay-list-client-apps`, `apiclay-create-client-app`, `apiclay-add-client-app`, `apiclay-update-client-app`, `apiclay-call-client-app` (cursor-paginated dynamic Client App pick list and vendor route picker).
- **Monitors, Websets, Account, Automations, and Publishing**: `apiclay-manage-monitors` (dynamic monitor picker, action-aware `additionalProps`, quick `active` pause/resume, destructive alert, auto-generated webhook secret), `apiclay-manage-websets` (dynamic webset picker, action-aware props, optional `maxCostCredits` on resume, destructive alert, live extract schema), `apiclay-get-account-status` (`days` 1-7 and `startDate` window, `timezone` output), `apiclay-get-pricing-catalog`, `apiclay-manage-automations` (dynamic automation picker, action-aware props), `apiclay-import-spec`, `apiclay-create-api` (`datasource_type`, `status`, and `is_active`).
- **Instant Source**: `apiclay-monitor-changed` (auto-managed monitor lifecycle, generated 32-byte signing secret in `$.service.db`, query/body/headers/diff options, ISO 8601 timestamps).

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
