# Astro Contact Form Starter (EU / GDPR-Clean)

A drop-in contact form component for fully static Astro sites. No SSR adapter, no API route, no third-party CAPTCHA cookies, and 100% EU submission storage (Germany), routing (Slovenia), and email delivery (France).

## 1-Minute Setup

1. Get a form address from [FormHaven](https://formhaven.net) (14-day free trial, no card), or let your AI coding agent reserve one with `POST https://formhaven.net/api/v1/start`.
2. Copy `src/components/ContactForm.astro` into your Astro project.
3. Replace `YOUR_FORM_ID` with your form ID (or set `PUBLIC_FORMHAVEN_ENDPOINT` in `.env`).
4. Paste your privacy-policy paragraph from the FormHaven dashboard, MCP `get_privacy_text`, or the [free EU privacy text generator](https://formhaven.net/tools/privacy-text-generator).

## Features

- Works with `output: 'static'` on Cloudflare Pages, Netlify, Vercel, GitHub Pages, or Caddy/nginx.
- Progressive enhancement: submits via `fetch` with JSON responses when JS is enabled, and falls back to plain HTML POST without JS.
- Built-in `_gotcha` honeypot + optional invisible proof-of-work bot check (`bot-check.js`, zero cookies).
