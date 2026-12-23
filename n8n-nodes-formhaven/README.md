# n8n-nodes-formhaven

Official n8n community nodes for [FormHaven](https://formhaven.net): the 100% EU GDPR form backend (Hetzner Germany, Bunny.net Slovenia, Scaleway France; no US processors).

## Included Nodes

- **FormHaven Trigger:** Auto-registers signed FormHaven webhooks (`submission.created`, `delivery.failed`, `form.quiet`) via `resourceLocator` form picker with automatic `FormHaven-Signature` HMAC-SHA256 verification.
- **FormHaven (4 Resources, 17 Operations, AI Agent `usableAsTool`):**
  - **Form:** Create, Get, Get Many, Update, Delete, Get GDPR Privacy Text (8 EU languages), Test Webhook.
  - **Submission:** Get Many (with `Return All` pagination + spam/triage filters), Get All Across Forms, Moderate (`spam`, `not_spam`, `important`, `not_important`, `block_sender`, `delete`), Triage (status, category, note).
  - **Recipient:** Add, Remove, Resend Confirmation.
  - **Delivery & Audit:** Retry Undelivered Emails, Rehearse Delivery Refusal, Audit Site Contact Form (`GET /api/v1/check`).

## Installation (Self-Hosted n8n)

In n8n: **Settings -> Community Nodes -> Install** -> enter `n8n-nodes-formhaven`.

## Setup

1. Create an API key in your FormHaven dashboard (`Settings -> API keys`) and add a **FormHaven API** credential in n8n.
2. For **FormHaven Trigger**, copy the n8n webhook URL into your FormHaven form's Webhook URL (or Alert URL) field, and optionally paste FormHaven's webhook signing secret into the trigger node to verify `FormHaven-Signature`.

## License

MIT
