/**
 * learning-sync — Cloudflare Worker for the learning.nucleogenesis.org site.
 *
 * Per-user state lives in a single KV row whose key IS the user's secret. The
 * secret is generated client-side as a UUIDv4 on first run; that's both the
 * identity and the password for that user's bucket. Different secrets → fully
 * isolated state. No accounts table, no auth flows.
 *
 * Endpoints:
 *
 *   GET  /            X-Auth: <secret>          → user's state JSON, or "{}"
 *   PUT  /            X-Auth: <secret>          → overwrite user's state
 *                     body:   JSON blob
 *   OPTIONS /                                   → CORS preflight
 *
 * Hardening:
 * - CORS allowlist exactly `https://learning.nucleogenesis.org` (no `*`).
 * - Minimum 16-char secret (UUIDv4 is 36, so satisfied).
 * - 1 MB body cap.
 * - JSON shape validation (parse must succeed).
 *
 * State semantics: opaque to the server. Last-write-wins on the whole blob.
 * Schema migrations are entirely client-side.
 */

const ALLOWED_ORIGIN = "https://learning.nucleogenesis.org"
const MIN_SECRET_LEN = 16
const MAX_BODY_BYTES = 1_000_000

export interface Env {
  KV: KVNamespace
}

function corsHeaders(): HeadersInit {
  return {
    "access-control-allow-origin": ALLOWED_ORIGIN,
    "access-control-allow-methods": "GET, PUT, OPTIONS",
    "access-control-allow-headers": "X-Auth, Content-Type",
    "access-control-max-age": "86400",
    vary: "Origin",
  }
}

function jsonResponse(body: string, status = 200): Response {
  return new Response(body, {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...corsHeaders() },
  })
}

function textResponse(message: string, status: number): Response {
  return new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", ...corsHeaders() },
  })
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() })
    }

    const secret = req.headers.get("X-Auth") ?? ""
    if (secret.length < MIN_SECRET_LEN) {
      return textResponse("auth", 401)
    }

    if (req.method === "GET") {
      const stored = await env.KV.get(secret)
      return jsonResponse(stored ?? "{}")
    }

    if (req.method === "PUT") {
      // Read body as text so we can both length-check and JSON-validate.
      const body = await req.text()
      if (body.length > MAX_BODY_BYTES) {
        return textResponse("too big", 413)
      }
      try {
        JSON.parse(body)
      } catch {
        return textResponse("not json", 400)
      }
      await env.KV.put(secret, body)
      return textResponse("ok", 200)
    }

    return textResponse("method", 405)
  },
}
