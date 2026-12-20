# FormHaven Examples & Audits

Client-side starter templates, AI coding agent rules, and reproducible EU form-backend audits for [FormHaven](https://formhaven.net).

## Contents

- `eu-form-backend-audit/`: Reproducible Node script and raw CSV auditing 18 form backends for TLS edge provider, ASN, and US-processor exposure.
- `eu-static-form-audit/`: Reproducible Node script and anonymized CSV auditing 41 live EU static/Jamstack sites for contact forms, `mailto:` fallbacks, US processors, and MX/SPF/DMARC email delivery gaps.
- `spam-protection-benchmark/`: Reproducible Node script and raw CSV benchmarking 10 contact-form spam tools on gzipped KB payload, Set-Cookie headers, and EU vs US edge ASN.
- `mcp-agent-readiness-audit/`: Reproducible Node script and raw CSV probing 30 developer SaaS tools across 6 agent-readiness signals (`/llms.txt`, remote MCP, OAuth 2.0 + DCR, OpenAPI, JSON 404, Markdown negotiation).
- `agency-form-pricing-benchmark/`: Reproducible Node script and raw CSV comparing annual agency pricing across 15 form backends at 5, 25, and 100 client sites.
- `ai-workflow-starter/`: Zero-dependency Node 22+ AI intake & anti-spam worker (markdown prompts, multi-provider LLM, signed webhook/cron/GitHub Actions, plus copy-paste AI setup prompt).
- `astro-starter/`: Complete zero-cookie EU agency website starter (Astro 5 + Tailwind CSS 4 + FormHaven contact form + GDPR privacy page).
- `lovable-starter/`: React/Lovable contact form component and prompt.
- `cursor-claude-rules/`: Cursor rules, Claude snippet, and MCP config for FormHaven.