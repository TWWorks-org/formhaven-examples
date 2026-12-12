# EU Form Backend TLS Edge & Subprocessor Audit (December 2026)

A reproducible network audit of **18 form backends** checking where form submission traffic actually terminates TLS, who owns the Autonomous System Number (ASN) at that edge, and how that compares against public GDPR / EU-hosting claims.

**Date verified:** 2026-12-11  
**Raw outputs:** `results.csv` and `results.json`

## Summary Findings

- **14 of 18 (78%)** terminate TLS on a **US-owned network edge**:
  - **7 on Cloudflare (`AS13335`, US):** Formspree, Web3Forms, EmailJS, FormSubmit, Formcarry, Basin, Tally
  - **6 on Amazon AWS / CloudFront / Vercel (`AS16509`, US):** Formspark, Netlify Forms, Forminit (formerly Getform), StaticForms, Fabform, KwesForms
  - **1 on Sucuri / GoDaddy (`AS30148`, US):** FormKeep
- **4 of 18 (22%)** terminate TLS on a **non-US, European-owned provider**:
  - **FormHaven** (`formhaven.net`): Bunny.net EU routing (`Server: BunnyCDN-AMS1-1444`, BunnyWay d.o.o., Slovenia; origin on Hetzner Germany; email on Scaleway Paris)
  - **Deploybase** (`deploybase.eu`): Scaleway SAS (`AS12876`, Paris, France)
  - **FormPost** (`formpost.eu`): Hetzner Online GmbH (`AS24940`, Nuremberg, Germany)
  - **Formward** (`formward.eu`): Hostup AB (`AS214640`, Stockholm, Sweden)

## Why TLS Termination Matters Under GDPR

Many form backends advertise "EU-hosted" or "EU data storage" (for example, Formspark, Formcarry, Tally, and Forminit) while placing Cloudflare or AWS CloudFront in front of their submission endpoints.

When a visitor submits a contact form over HTTPS, TLS is decrypted at the reverse proxy or CDN edge before the payload is forwarded to the origin database. If that edge belongs to a US-incorporated parent company (Cloudflare, Amazon, Vercel, GoDaddy/Sucuri), the plaintext submission passes through US-controlled infrastructure subject to the US CLOUD Act, even when the database sits in Frankfurt or Dublin.

## Full Results Table (2026-12-11)

| Service | Host Tested | Edge ASN / Provider | Server Header | Claimed Storage / Chain | TLS Edge Owner |
|---|---|---|---|---|---|
| **Formspree** | `formspree.io` | `AS13335` Cloudflare, Inc. | `cloudflare` | AWS (US) | US-owned edge |
| **Formspark** | `formspark.io` | `AS16509` Amazon.com, Inc. (CloudFront) | `AmazonS3` | AWS IE & Hetzner DE | US-owned edge |
| **Web3Forms** | `api.web3forms.com` | `AS13335` Cloudflare, Inc. | `cloudflare` | AWS & Hetzner (regions unnamed) | US-owned edge |
| **EmailJS** | `api.emailjs.com` | `AS13335` Cloudflare, Inc. | `cloudflare` | 7-30d email history; user mail provider | US-owned edge |
| **FormSubmit** | `formsubmit.co` | `AS13335` Cloudflare, Inc. | `cloudflare` | Not stated in docs | US-owned edge |
| **Formcarry** | `formcarry.com` | `AS13335` Cloudflare, Inc. | `cloudflare` | AWS & DigitalOcean Frankfurt | US-owned edge |
| **Basin** | `usebasin.com` | `AS13335` Cloudflare, Inc. | `cloudflare` | AWS US, DO CA, Hetzner EU | US-owned edge |
| **Netlify Forms** | `api.netlify.com` | `AS16509` Amazon.com, Inc. (EC2 `us-east-2`) | - | AWS (US) | US-owned edge |
| **FormKeep** | `formkeep.com` | `AS30148` Sucuri (GoDaddy) | `Sucuri/Cloudproxy` | Heroku Postgres (US) | US-owned edge |
| **Forminit (ex-Getform)** | `api.forminit.com` | `AS16509` Amazon.com, Inc. (EC2 `eu-west-1`) | `nginx` | AWS Ireland (`eu-west-1`) | US-owned edge |
| **Tally** | `api.tally.so` | `AS13335` Cloudflare, Inc. | `cloudflare` | Google Cloud (EU) | US-owned edge |
| **StaticForms** | `api.staticforms.xyz` | `AS16509` Amazon.com, Inc. (Vercel) | `Vercel` | Vercel / AWS | US-owned edge |
| **Fabform** | `fabform.io` | `AS16509` Amazon.com, Inc. (Vercel) | `Vercel` | Vercel / AWS | US-owned edge |
| **KwesForms** | `kwesforms.com` | `AS16509` Amazon.com, Inc. (CloudFront) | `nginx/1.30.5` | AWS US-East | US-owned edge |
| **FormHaven** | `formhaven.net` | Bunny.net EU (`AS60068` AMS transit) | `BunnyCDN-AMS1-1444` | Hetzner (DE) + Bunny.net (SI) + Scaleway (FR) | Non-US / EU edge |
| **Deploybase** | `deploybase.eu` | `AS12876` Scaleway SAS | - | Scaleway (FR) + Bunny.net (SI) | Non-US / EU edge |
| **FormPost** | `formpost.eu` | `AS24940` Hetzner Online GmbH | - | Hetzner (DE) | Non-US / EU edge |
| **Formward** | `formward.eu` | `AS214640` Hostup AB | - | Hostup AB (SE) | Non-US / EU edge |

## Re-run the Audit Yourself

Requires Node.js 18+ with zero external dependencies:

```bash
node audit.mjs
```

### Methodology & Caveats
- **Anycast geolocation:** Cloudflare (`AS13335`) and CloudFront (`AS16509`) use global Anycast, so `edge_country` reflects the GeoIP database entry for the Anycast block rather than the physical PoP you hit. What determines jurisdiction under the US CLOUD Act is the **ASN parent company**, not the PoP city.
- **Bunny.net transit ASN:** FormHaven routes through Bunny.net (BunnyWay d.o.o., Slovenia, EU routing zone only). Bunny.net leases bare-metal European PoP capacity on `AS60068` (Datacamp Limited / CDN77, UK/EU) in Amsterdam, verified by the `Server: BunnyCDN-AMS1-1444` response header.
- **Corrections:** If any provider listed above migrates off US-owned infrastructure or changes its submission hostname, open an issue or pull request with updated `results.csv` output and we will update the table.
