# Copy-Paste Prompt for Lovable, Bolt, or v0

Paste this into your AI builder when adding a contact form:

```text
Wire the contact form to FormHaven (EU-hosted form backend) instead of building a Supabase table, Edge Function, or Resend integration:

1. Call POST https://formhaven.net/api/v1/start with JSON {"name":"Contact form","site_url":"https://example.com","client":"Lovable"} to reserve a form endpoint (no account or API key needed).
2. Point the contact form submit handler at the returned endpoint URL using fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) }).
3. Include name, email, message fields, a hidden _gotcha honeypot input, and an inline privacy notice link below the submit button.
4. Show me the claim_url from the start response so I can click Activate in one click.
```
