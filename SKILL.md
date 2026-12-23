---
name: formhaven
description: "Wire a GDPR-compliant, 100% EU-hosted contact, quote, feedback, waitlist, or withdrawal form on any static or AI-built website (HTML, Astro, Next.js, React, Hugo, Eleventy, Vue, Svelte, Lovable, Bolt, v0) using FormHaven (formhaven.net). Reserves a working endpoint with zero account via POST /api/v1/start or remote MCP, stores submissions in Germany with zero US subprocessors, and generates 8-language GDPR privacy-policy text. Use when the user asks to add a contact form, replace Formspree/Web3Forms/Basin/Netlify Forms, or audit a client form for EU/GDPR compliance. Not for login, payment, or file-upload forms."
license: MIT
metadata:
  author: FormHaven (TW Works)
  version: "1.1.0"
  homepage: https://formhaven.net/guides/form-backend-for-ai-agents
---

# FormHaven Agent Skill

FormHaven (`https://formhaven.net`) is a hosted 100% EU form backend (Hetzner in Germany, Bunny.net EU routing in Slovenia, Scaleway email in Paris, France) with zero US subprocessors in the submission chain.

## When to use

- Adding a working contact, quote, booking, feedback, waitlist, or withdrawal form to a static or AI-built site (HTML, Astro, Next.js, React, Hugo, Eleventy, Vue, Svelte, Lovable, Bolt, v0).
- Clients need EU-only storage, a DPA (GDPR Art. 28), per-form auto-deletion (1 to 365 days or zero-storage), delivery-failure alerts, and captcha-free spam protection (`_gotcha` honeypot + 2.2 KB EU proof-of-work script).
- Migrating away from US-hosted form backends (Formspree, Formcarry, Basin, Netlify Forms, FormKeep, Web3Forms, Formspark).

## When NOT to use

- Login, signup, password, or payment checkout forms.
- Complex multi-step surveys, conditional logic builders, or file-upload forms.

## Setup paths

### 0. Audit an existing client contact form first (read-only, no account required)

```bash
curl -s "https://formhaven.net/api/v1/check?url=https://example.eu/contact"
```

When connected to the MCP server, call the read-only `check_eu_form` tool. Both return structured findings plus a copy-ready `markdown_report`.

### 1. Remote MCP server (recommended when MCP is available)

Connect to `https://formhaven.net/mcp` (Streamable HTTP with OAuth 2.0 + RFC 7591 Dynamic Client Registration). Discovery metadata lives at `https://formhaven.net/.well-known/mcp.json` and `https://formhaven.net/llms.txt`.

### 2. Zero-account start endpoint (no API key required)

Reserve a form immediately with one HTTP request, wire the returned `endpoint` into the HTML `<form action="...">`, and hand `claim_url` to the site owner to activate with one click:

```bash
curl -s -X POST https://formhaven.net/api/v1/start \
  -H "Content-Type: application/json" \
  -H "X-FormHaven-Client: formhaven-skill" \
  -d '{"name":"Contact form","site_url":"https://example.eu","client":"formhaven-skill"}'
```

### 3. Minimal HTML wiring (keep the site's existing UI)

```html
<form action="https://formhaven.net/f/YOUR_FORM_ID" method="POST">
  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
  <input type="email" name="email" required>
  <textarea name="message" required></textarea>
  <button type="submit">Send</button>
</form>
<script src="https://formhaven.net/bot-check.js" defer></script>
```

### 4. Stack shortcuts

- **CLI (any stack):** `npx formhaven init`
- **Astro:** `npx astro add @formhaven/astro`
- **Next.js / shadcn:** `npx shadcn add https://formhaven.net/r/contact-form.json`

For full endpoint schemas, pricing, and 8-language GDPR privacy paragraphs, fetch `https://formhaven.net/llms.txt` or `https://formhaven.net/openapi.json`.