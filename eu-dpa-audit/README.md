# EU GDPR Regulators Infrastructure Audit (2026)

Reproducible, strictly read-only DNS, BGP ASN, email MX/SPF/DMARC, and public homepage script audit of all **27 EU national Data Protection Authorities (DPAs)** plus **EDPB** and **EDPS**.

- **Authoritative source list:** Official EDPB Members directory (`https://www.edpb.europa.eu/about-edpb/about-edpb/members_en`)
- **Measured live:** 2026-12-21 UTC
- **Full report & scoreboard:** [https://formhaven.net/guides/eu-gdpr-regulators-audit](https://formhaven.net/guides/eu-gdpr-regulators-audit)
- **Check your own site (A+ to F grade):** [https://formhaven.net/tools/eu-form-checker](https://formhaven.net/tools/eu-form-checker)

## Headline Findings (2026-12-21 UTC)

- **Both pan-EU watchdogs (`edpb.europa.eu`, `edps.europa.eu`)** terminate web TLS on **Amazon AWS (`AS16509`)**.
- **16 of 27 EU national GDPR regulators (59.3%)** touch US-owned infrastructure across web TLS ASN (10/27), mail MX/SPF (11/27), or third-party homepage scripts (4/27).
- **3 of 27 (11.1%)** publish no `_dmarc` DNS record.
- **9 of 27 (33.3%)** passed all checks cleanly: AT, DE, DK, IE, LU, NL, PL, PT, SE.

## Re-run locally (Node.js 18+, zero dependencies)

```bash
node audit.mjs
```

Writes fresh `results.json` and prints the full 29-authority summary in ~3 seconds. Strictly read-only: performs DNS lookups and a single `GET` on each public homepage; never submits any form.
