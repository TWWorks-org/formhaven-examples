# Static-Site Template EU-Transfer & Contact Form Benchmark (2026)

Reproducible, read-only audit of **50 top-starred public static-site starter templates** on GitHub (**153,626 combined stars**) across Astro (15), Hugo (13), Eleventy (12), and Next.js (10).

Audited: `2026-12-23` (zero form submissions sent; read-only HTTP GET of public GitHub metadata, `README.md`, and live demo `/` + `/contact` HTML).

## Key Observed Findings

| Metric | Observed Result |
|---|---|
| Public templates audited | **50** (153,626 combined GitHub stars) |
| Reachable live demos | **43 / 50** (86%) |
| Templates rendering an HTML `<form>` tag on `/` or `/contact` | **15** |
| Templates wired to any form backend out of the box | **2 / 50** (both US processors: Web3Forms, Netlify Forms) |
| Templates wired to an EU-hosted form backend | **0 / 50 (0%)** |
| Reachable live demos behind a US edge/host (Vercel, Netlify, Cloudflare, GitHub Pages) | **40 / 43 (93%)** |
| Reachable live demos loading US third-party scripts before consent | **9 / 43 (21%)** (3 loading Google Fonts) |

### Breakdown by Framework

| Framework | Templates | Combined Stars | Wired US Form Backend | Wired EU Form Backend | Reachable Demos | US Scripts on Demo | US Edge on Demo |
|---|---:|---:|---:|---:|---:|---:|---:|
| Astro | 15 | 39,041 | 1 | 0 | 14 | 1 | 14 |
| Hugo | 13 | 54,224 | 0 | 0 | 11 | 3 | 11 |
| Eleventy | 12 | 6,175 | 1 | 0 | 10 | 4 | 10 |
| Next.js | 10 | 54,186 | 0 | 0 | 8 | 1 | 5 |

## Reproduce Locally

Requires Node.js 18+ (zero npm dependencies):

```bash
node audit.mjs
```

Optionally pass `GITHUB_TOKEN` to avoid GitHub's 60 req/hr unauthenticated API limit. The script regenerates `results.csv` and `summary.json` in place.

## Check Your Own Site

- Web checker: [https://formhaven.net/tools/eu-form-checker](https://formhaven.net/tools/eu-form-checker)
- CLI: `npx formhaven check https://your-site.eu/contact`
- Full report: [https://formhaven.net/guides/static-site-template-eu-transfer-benchmark-2026](https://formhaven.net/guides/static-site-template-eu-transfer-benchmark-2026)
