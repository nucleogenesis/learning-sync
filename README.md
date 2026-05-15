# learning-sync

Tiny Cloudflare Workers + KV sync server for [learning.nucleogenesis.org](https://learning.nucleogenesis.org).

One row per user, keyed by the user's secret. Secret-as-bucket-key auth — no accounts, no passwords, no OAuth. Different secrets → fully isolated state. Designed for a handful of friends, not for the public internet.

## Endpoints

| Method | Path | Headers | Body | Returns |
|---|---|---|---|---|
| `OPTIONS` | `/` | — | — | `204` + CORS preflight headers |
| `GET` | `/` | `X-Auth: <secret>` | — | `200` JSON blob, or `"{}"` if empty |
| `PUT` | `/` | `X-Auth: <secret>` | JSON | `200` `"ok"` |

Errors:

- `401 auth` — missing `X-Auth` or secret shorter than 16 chars
- `400 not json` — `PUT` body wasn't valid JSON
- `413 too big` — `PUT` body exceeded 1 MB
- `405 method` — anything other than GET / PUT / OPTIONS

CORS: only `https://learning.nucleogenesis.org` is allowed.

## Deploy

Pushes to `main` deploy automatically via `.github/workflows/deploy.yml`.

The deploy uses `wrangler` and authenticates with the `CLOUDFLARE_API_TOKEN` repo secret. The token needs `Workers Scripts: Edit` and `Workers KV Storage: Edit` permissions.

## Local dev

```sh
npm install
npx wrangler dev
```

## Config

See `wrangler.toml`:

- `account_id` — your Cloudflare account ID
- `kv_namespaces.id` — the KV namespace this worker writes to (one user → one key)

The custom domain route (`sync.nucleogenesis.org/*`) is configured via the Cloudflare dashboard rather than `wrangler.toml`, so DNS / route changes don't require a code deploy.
