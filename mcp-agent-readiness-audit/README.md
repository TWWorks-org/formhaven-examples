# Developer SaaS MCP & Agent-Readiness Audit (2026)

Reproducible probe of 30 developer SaaS tools (8 form backends, 6 email APIs, 6 static/edge hosts, and 10 developer infra & analytics platforms) across 6 machine-checkable agent-readiness signals.

- **Measured live:** 2026-12-12
- **Requires:** Node.js 18+ (zero external dependencies)
- **Full write-up:** https://formhaven.net/guides/dev-saas-mcp-agent-readiness-audit

## Re-run locally

```bash
node audit.mjs
```

Probes every tool live and regenerates `results.json` and `results.csv`.

## 6 Signals Tested

1. `/llms.txt` returning HTTP 200 plain text or Markdown (not an HTML SPA fallback)
2. Remote MCP endpoint or RFC 9728 OAuth Protected Resource metadata
3. OAuth 2.0 Authorization Server metadata (RFC 8414) with RFC 7591 Dynamic Client Registration (`registration_endpoint`)
4. Machine-readable OpenAPI spec at standard paths (`/openapi.json`, `/openapi.yaml`, `/api/openapi.json`, `/v1/openapi.json`)
5. Real HTTP 404 with JSON body on an unmatched API path
6. Markdown content negotiation (`Accept: text/markdown` on homepage)

## Summary (2026-12-12)

- **Tools audited:** 30
- **`/llms.txt`:** 29 of 30 (97%)
- **`Accept: text/markdown`:** 22 of 30 (73%)
- **Remote MCP / RFC 9728:** 19 of 30 (63%)
- **OAuth 2.0 + DCR:** 14 of 30 (47%)
- **OpenAPI at standard paths:** 14 of 30 (47%)
- **Clean JSON 404 on unmatched API path:** 9 of 30 (30%)
- **Perfect 6/6:** Clerk, FormHaven, Vercel (3 of 30, 10%)
- **5/6 tier:** Cloudflare, Neon, Netlify, PostHog, Resend, Stripe (6 of 30, 20%)

## Caveats

- Some vendors publish OpenAPI specs on GitHub or custom docs URLs rather than standard `/openapi.json` paths (for example, Stripe maintains its spec on GitHub). The script only credits machine-discoverable standard paths so every tool is graded identically.
- Some APIs return HTTP 401 or 403 before routing unmatched paths when no API key is sent; this audit specifically checks whether an unauthenticated agent hitting a bad API path receives a clean JSON 404.
- Full disclosure: FormHaven is our own product (6/6 after shipping `/openapi.json` on 2026-12-12; it scored 5/6 in the initial run before `/openapi.json` existed). Open a PR with fresh `node audit.mjs` output if any provider ships an endpoint change.
