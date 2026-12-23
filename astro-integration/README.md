# @formhaven/astro

100% EU GDPR contact form integration and component for [Astro](https://astro.build) powered by [FormHaven](https://formhaven.net) (Hetzner Germany storage, Bunny.net EU routing, Scaleway France email, zero US subprocessors).

## Install

```bash
npx astro add @formhaven/astro
```

Or install manually:

```bash
npm install @formhaven/astro
```

## Configure

Add the integration to `astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import formhaven from '@formhaven/astro';

export default defineConfig({
  integrations: [
    formhaven(),
  ],
});
```

Reserve a live endpoint with zero account using the CLI:

```bash
npx formhaven init
```

Then set `PUBLIC_FORMHAVEN_ENDPOINT=https://formhaven.net/f/YOUR_FORM_ID` in `.env` (or pass `endpoint` directly to the component).

## Usage

### Default accessible contact form

```astro
---
import FormHavenForm from '@formhaven/astro/Form.astro';
---

<FormHavenForm subject="New website enquiry" class="contact-form" />
```

### Custom fields (keep your own markup and styles)

```astro
---
import FormHavenForm from '@formhaven/astro/Form.astro';
---

<FormHavenForm endpoint="https://formhaven.net/f/YOUR_FORM_ID" class="space-y-4">
  <input name="email" type="email" required placeholder="you@company.eu" />
  <textarea name="message" required placeholder="How can we help?"></textarea>
  <button type="submit">Send</button>
</FormHavenForm>
```

The component automatically injects the `_gotcha` honeypot and FormHaven's 2.2 KB captcha-free EU proof-of-work script (`https://formhaven.net/bot-check.js`). Pass `botCheck={false}` to disable the script.

## Docs

- Astro contact form guide: https://formhaven.net/guides/astro-contact-form
- AI agent & MCP setup: https://formhaven.net/guides/form-backend-for-ai-agents
- Full machine-readable reference: https://formhaven.net/llms.txt
