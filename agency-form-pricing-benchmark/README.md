# Agency Form Backend Pricing Benchmark (2026)

Reproducible pricing comparison across 15 form backends for web agencies managing 5, 25, and 100 client sites.

- **Measured live:** 2026-12-12
- **Requires:** Node.js 18+ (zero external dependencies)
- **Full write-up:** https://formhaven.net/guides/agency-form-backend-pricing-benchmark

## Re-run locally

```bash
node audit.mjs
```

Verifies HTTP 200 status on all 15 public pricing pages and regenerates `results.json` and `results.csv`.

## Agency Workloads Modeled

- **5-client agency:** 5 forms, 500 submissions/mo (6,000/yr)
- **25-client agency:** 25 forms, 2,500 submissions/mo (30,000/yr)
- **100-client agency:** 100 forms, 10,000 submissions/mo (120,000/yr)

Baseline requirements: webhooks, spam filtering, and unbranded client email notifications (where available).

## Summary (2026-12-12)

- **Providers audited:** 15 (all 15 pricing URLs verified HTTP 200)
- **Cost >= 500/yr at 25 clients:** 4 of 15 (27%): Formward (EUR 720), Formcarry ($960), Formspree ($1,080), KwesForms ($1,188)
- **Cost <= 200/yr at 25 clients:** 7 of 15 (47%): FormSubmit ($0), Netlify Forms ($0 on Netlify), Formspark ($25), StaticForms ($90), FormHaven (EUR 175), EmailJS ($180), Forminit ($190)
- **EU-only submission chain (no US edge or subprocessors):** 2 of 15 (13%): FormHaven (EUR 50 / EUR 175 / EUR 550) and Formward (EUR 240 / EUR 720 / EUR 720)

## Caveats

- Prices are shown in each vendor's published billing currency (USD or EUR) using annual billing where discounted.
- FormSubmit ($0), Formspark ($25 one-time bundle), and StaticForms ($90/yr Pro) are cheaper than FormHaven on raw price; the table notes exact trade-offs on EU data chain, DPA coverage, and retention controls.
- Full disclosure: FormHaven is our own product. Open a PR if any provider updates its public pricing tiers.
