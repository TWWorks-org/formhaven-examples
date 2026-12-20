# n8n-nodes-formhaven

Official n8n community nodes for [FormHaven](https://formhaven.net): the 100% EU GDPR form backend (Hetzner Germany, Bunny.net Slovenia, Scaleway France; no US processors).

## Included Nodes

- **FormHaven Trigger:** Receives signed FormHaven webhooks (`submission.created`, `delivery.failed`, `form.quiet`) with optional `FormHaven-Signature` HMAC-SHA256 verification.
- **FormHaven:** List forms, inspect form health/settings, list non-spam submissions, fetch generated GDPR privacy-policy text in 8 EU languages (`en`, `nl`, `de`, `fr`, `es`, `it`, `pt`, `pl`), retry undelivered emails, and trigger test webhooks.

## Installation (Self-Hosted n8n)

In n8n: **Settings -> Community Nodes -> Install** -> enter `n8n-nodes-formhaven`.

## Setup

1. Create an API key in your FormHaven dashboard (`Settings -> API keys`) and add a **FormHaven API** credential in n8n.
2. For **FormHaven Trigger**, copy the n8n webhook URL into your FormHaven form's Webhook URL (or Alert URL) field, and optionally paste FormHaven's webhook signing secret into the trigger node to verify `FormHaven-Signature`.

## License

MIT
