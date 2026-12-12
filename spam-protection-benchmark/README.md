# Contact Form Spam Protection Benchmark (2026)

Reproducible client-side payload, cookie-header, and network-edge benchmark across 10 contact-form spam-protection configurations.

- **Measured live:** 2026-12-12
- **Requires:** Node.js 18+ (zero external dependencies)
- **Full write-up:** https://formhaven.net/guides/contact-form-spam-protection-benchmark

## Re-run locally

```bash
node audit.mjs
```

This fetches each provider's live client script (plus the declared `gstatic` release bundle for Google reCAPTCHA), measures raw and gzipped transfer size, checks HTTP `Set-Cookie` headers on script load, and resolves the script host's IP and ASN owner via `ip-api.com`. It writes fresh `results.json` and `results.csv` files.

## Summary (2026-12-12)

- **Configurations tested:** 10
- **Hit a US vendor or US CDN edge out of the box:** 7 of 10 (70%)
- **Zero US vendor/edge out of the box:** 3 of 10 (30%): Plain `_gotcha` honeypot (0.0 KB), FormHaven `bot-check.js` (2.2 KB gz), Prosopo Procaptcha (4.3 KB gz)
- **Cookie-free EU PoW options that avoid US edges when self-hosted:** ALTCHA (23.4 KB gz on jsDelivr) and Friendly Captcha v2 SDK (10.9 KB gz on jsDelivr)

## Caveats

- Loader-only sizes for Cloudflare Turnstile (27.1 KB gz) and MTCaptcha (26.2 KB gz) exclude additional runtime challenge iframe assets loaded after DOM execution, so real-world browser transfer is higher.
- ALTCHA and Friendly Captcha v2 are EU-built, cookie-free proof-of-work tools; their default `cdn.jsdelivr.net` URLs resolved to Cloudflare (AS13335) during this run. Self-hosting the JS bundle removes the US CDN hop.
- Full disclosure: FormHaven is our own product. Open a PR with fresh `node audit.mjs` output if a provider changes its script URL or CDN edge.
