# Privacy Policy for ApiClay for Pipedream

Maintained by **ApiClay Team** (`hello@apiclay.com`).

## Data Collection Statement

The `@pipedream/apiclay` Pipedream app, actions, and instant webhook source execute inside Pipedream's workflow runtime and do not collect, log, sell, or share credentials or step outputs with third-party analytics services.

## Categories of Data Handled

- **API Credentials**: Your ApiClay buyer API key (`apiclay_*`) and optional Gateway Base URL (`https://api.apiclay.com`) are stored encrypted in Pipedream Connected Accounts (`$auth.api_key`, `$auth.base_url`) and sent only via the `Authorization: Bearer` HTTPS header to your configured ApiClay gateway. Separately, ApiClay's `/v1/mcp` server supports OAuth 2.1 for ChatGPT, Cursor, and live Client ID Metadata Document clients such as Claude, Claude Code, and VS Code; this Pipedream integration uses buyer API key authentication.
- **Own Proxy Credentials (Optional)**: If you configure a host and port, username, and password for your own proxy on your connected ApiClay account (`$auth.proxy_hostname`, `$auth.proxy_username`, `$auth.proxy_password`), Pipedream stores them encrypted with that account. They are sent to ApiClay only when a step explicitly enables Use My Own Proxy (or matches the saved proxy host) for that call. ApiClay does not save them to your account or saved proxy list; background or async runs may retain them encrypted only until ApiClay deletes the run record.
- **Step Inputs and Outputs**: Search queries, vendor usernames, route paths, query/body parameters, target webpage URLs, proxy settings, Client App parameters, Scheduled Monitor configs, Webset row payloads, Automation configs, and API spec import/listing payloads are sent to ApiClay solely to run the configured Pipedream action. Binary responses (such as screenshots or PDFs) preserve raw bytes as base64 (or optionally write to `/tmp`) without corrupting them as text.
- **Monitor Webhook Secrets**: When activating `apiclay-monitor-changed` with Auto-Manage Monitor enabled, the source generates a random 32-byte signing secret automatically, stores it in `$.service.db` (never exposing it in emitted events), registers it via `POST /v1/monitors` on activate, deletes the monitor via `DELETE /v1/monitors/<id>` on deactivate, and verifies incoming deliveries in memory against `X-ApiClay-Signature-256` with `crypto.timingSafeEqual`. Creating a monitor with a webhook URL via `apiclay-manage-monitors` without a secret also generates a random 32-byte secret and sends it only to ApiClay.

## Third-Party and Upstream API Forwarding

Requests travel over HTTPS from Pipedream to the ApiClay gateway (`/v1/mcp`, `/v1/api/<vendor>/<path>`, `/v1/api/apiclay/extract`, and `/v1/` REST API endpoints). ApiClay forwards only declared public inputs to the chosen upstream API or target webpage and strips forbidden headers (`Authorization`, `Cookie`, `Host`, `Proxy-Authorization`).

- ApiClay Privacy Policy: [https://apiclay.com/privacy](https://apiclay.com/privacy)
- ApiClay Terms of Service: [https://apiclay.com/terms](https://apiclay.com/terms)

## Contact

For privacy or security questions, email [hello@apiclay.com](mailto:hello@apiclay.com) or visit [https://apiclay.com/contact](https://apiclay.com/contact).
