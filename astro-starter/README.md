# EU Agency Astro Starter (Astro 5 + Tailwind 4 + FormHaven)

A complete, zero-cookie static website starter for EU freelancers and agencies. Built with **Astro 5** (`output: 'static'`), **Tailwind CSS 4**, and a pre-wired **[FormHaven](https://formhaven.net)** EU contact form (stored in Germany, routed in Slovenia, emailed from France, with zero US processors and zero CAPTCHA cookies).

## Quick Start

```bash
npm install
cp .env.example .env
npm run dev
```

Build for production (`dist/`):

```bash
npm run build
```

## Wire a Live EU Contact Form in 1 Request (AI Coding Agent or curl)

Reserve an endpoint with no account required:

```bash
curl -sS -X POST https://formhaven.net/api/v1/start \
  -H "Content-Type: application/json" \
  -d '{"name":"Contact form on my-client.nl","site_url":"https://my-client.nl"}'
```

1. Put the returned `data.endpoint` into `.env` as `PUBLIC_FORMHAVEN_ENDPOINT`.
2. Open `data.claim_url` and press **Activate** (14-day free trial, no card).
3. Replace the sample clause in `src/pages/privacy.astro` with the dated paragraph from your FormHaven dashboard, MCP `get_privacy_text`, or the [free 8-language EU privacy text generator](https://formhaven.net/tools/privacy-text-generator).

## What Is Included

- `src/pages/index.astro`: Full EU studio landing page (Hero, Services, Selected Work, Contact).
- `src/pages/contact.astro`: Dedicated contact page.
- `src/pages/privacy.astro`: GDPR Art. 13/28 contact-form privacy disclosure template.
- `src/components/ContactForm.astro`: Reusable static Astro contact form with progressive enhancement (`fetch` JSON + plain HTML POST fallback), `_gotcha` honeypot, and FormHaven's cookie-free `bot-check.js`.
- Zero external font CDNs, zero tracking cookies, works on Cloudflare Pages, Netlify, Vercel, GitHub Pages, or Caddy/nginx.
