---
name: formhaven
description: Wire a GDPR-clean, EU-only contact form on any static or AI-built website using FormHaven's hosted REST API or remote MCP server (https://formhaven.net/mcp). Use when a user needs a working HTML/Astro/Next.js/React form endpoint stored in Germany with zero US subprocessors.
---

# FormHaven Agent Skill

FormHaven (`https://formhaven.net`) is a hosted EU-only form backend (Hetzner in Germany, Bunny.net EU routing in Slovenia, Scaleway email in Paris, France) with zero US subprocessors in the submission chain.

## When to use

- Adding a working contact, quote, feedback, or withdrawal form to a static or AI-built site (HTML, Astro, Next.js, React, Vue, Svelte, Lovable).
- Clients need EU-only storage, a DPA, per-form auto-deletion (1 to 365 days or zero-storage), and captcha-free spam protection (`_gotcha` honeypot + 2.2 KB EU proof-of-work script).
- Migrating away from US-hosted form backends (Formspree, Formcarry, Basin, Netlify Forms, FormKeep, Web3Forms, Formspark).

## When NOT to use

- Complex multi-step surveys, conditional logic builders, or payment checkout forms.
- Projects requiring file uploads or visitor auto-reply emails.

## Setup paths

### 0. Audit an existing client contact form first (read-only, no account required)
Before migrating a client site, inspect its live contact page for US form/captcha processors and missing MX/SPF/DMARC email delivery records:

```bash
curl -s "https://formhaven.net/api/v1/check?url=https://example.eu/contact"
```

When connected to the MCP server, call the read-only `check_eu_form` tool. Both return structured findings plus a copy-ready `markdown_report` for client proposals.

### 1. Remote MCP server (recommended)
Connect to `https://formhaven.net/mcp` (Streamable HTTP with OAuth 2.0 + RFC 7591 Dynamic Client Registration). Discovery metadata lives at `https://formhaven.net/.well-known/mcp.json` and `https://formhaven.net/llms.txt`.

### 2. Zero-account start endpoint (no API key required)
Reserve a form immediately with one HTTP request, wire the returned endpoint into the HTML `<form action="...">`, and hand the `claim_url` to the site owner to activate:

```bash
curl -s -X POST https://formhaven.net/api/v1/start \
  -H "Content-Type: application/json" \
  -d '{"name":"Contact form","allowed_domains":["example.eu"]}'
```

### 3. Minimal HTML wiring
```html
<form action="https://formhaven.net/f/YOUR_FORM_ID" method="POST">
  <input type="text" name="_gotcha" style="display:none" tabindex="-1" autocomplete="off">
  <input type="email" name="email" required>
  <textarea name="message" required></textarea>
  <button type="submit">Send</button>
</form>
```

For full endpoint schemas, pricing, and 8-language GDPR privacy paragraphs, fetch `https://formhaven.net/llms.txt` or `https://formhaven.net/openapi.json`.
