# Lovable / Bolt / v0 Contact Form Starter (No Supabase or Resend Required)

AI builders like Lovable, Bolt, and v0 either generate a contact form UI that does nothing or over-engineer a Supabase table + Edge Function + Resend API key just to forward a contact message.

Use FormHaven instead: one HTTP endpoint, 100% EU-hosted (Germany/Slovenia/France), built-in spam filtering, delivery-failure alerts, and auto-generated GDPR privacy text in 8 EU languages.

## Option A: Paste This Prompt Into Lovable / Bolt / v0

See [`PROMPT.md`](./PROMPT.md) for the exact copy-paste prompt that lets your AI builder reserve a form via `POST https://formhaven.net/api/v1/start` and hand you a 1-click Activate link.

## Option B: Drop In `ContactForm.tsx`

Copy [`ContactForm.tsx`](./ContactForm.tsx) into your project and set `VITE_FORMHAVEN_ENDPOINT=https://formhaven.net/f/YOUR_FORM_ID`.
