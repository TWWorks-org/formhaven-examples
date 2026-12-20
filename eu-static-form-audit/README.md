# EU Static-Site Contact Form & Delivery Audit (Read-Only)

Reproducible Node.js 20+ audit script (zero dependencies) that samples public EU-TLD static/Jamstack websites (Astro, Hugo, Eleventy) and inspects:

1. Whether the site has an HTML `<form>` tag or relies on `mailto:`.
2. Which third-party form backend or CAPTCHA script is referenced on the contact page (EU vs. US processor).
3. Whether the domain publishes **MX, SPF (`v=spf1`), and DMARC (`v=DMARC1`)** DNS records.

All checks are strictly read-only HTTPS `GET` + DNS lookups (no form is ever submitted), and `results.csv` stores only anonymized aggregate rows (TLD, stack, findings) without publishing individual site domains.

## Run Locally

```bash
node audit.mjs
```

Or test any single contact page live at [formhaven.net/tools/eu-form-checker](https://formhaven.net/tools/eu-form-checker).
