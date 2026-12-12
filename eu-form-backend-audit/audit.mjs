#!/usr/bin/env node
/**
 * Reproducible TLS Edge & ASN Audit for Form Backends
 *
 * Resolves DNS A/CNAME records, fetches HTTP response headers, and queries
 * public ASN/org metadata for 18 form backends to determine whether form
 * submission traffic terminates TLS on a US-owned network edge or an
 * EU-owned provider.
 *
 * Usage: node audit.mjs
 * Requires: Node.js 18+ (zero external dependencies)
 */

import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BACKENDS = [
  { name: 'Formspree', host: 'formspree.io', url: 'https://formspree.io', hq: 'US', claimed_storage: 'AWS (US)' },
  { name: 'Formspark', host: 'formspark.io', url: 'https://formspark.io', hq: 'BE (EU)', claimed_storage: 'AWS IE & Hetzner DE' },
  { name: 'Web3Forms', host: 'api.web3forms.com', url: 'https://api.web3forms.com', hq: 'IN', claimed_storage: 'AWS & Hetzner (regions unnamed)' },
  { name: 'EmailJS', host: 'api.emailjs.com', url: 'https://api.emailjs.com', hq: 'SG / unstated', claimed_storage: '7-30d email history; user mail provider' },
  { name: 'FormSubmit', host: 'formsubmit.co', url: 'https://formsubmit.co', hq: 'Unstated', claimed_storage: 'Not stated in docs' },
  { name: 'Formcarry', host: 'formcarry.com', url: 'https://formcarry.com', hq: 'US (DE)', claimed_storage: 'AWS & DigitalOcean Frankfurt' },
  { name: 'Basin', host: 'usebasin.com', url: 'https://usebasin.com', hq: 'CA', claimed_storage: 'AWS US, DO CA, Hetzner EU' },
  { name: 'Netlify Forms', host: 'api.netlify.com', url: 'https://api.netlify.com', hq: 'US', claimed_storage: 'AWS (US)' },
  { name: 'FormKeep', host: 'formkeep.com', url: 'https://formkeep.com', hq: 'US', claimed_storage: 'Heroku Postgres (US)' },
  { name: 'Forminit (ex-Getform)', host: 'api.forminit.com', url: 'https://api.forminit.com', hq: 'US / TR', claimed_storage: 'AWS Ireland (eu-west-1)' },
  { name: 'Tally', host: 'api.tally.so', url: 'https://api.tally.so', hq: 'BE (EU)', claimed_storage: 'Google Cloud (EU)' },
  { name: 'StaticForms', host: 'api.staticforms.xyz', url: 'https://api.staticforms.xyz', hq: 'Unstated', claimed_storage: 'Vercel / AWS' },
  { name: 'Fabform', host: 'fabform.io', url: 'https://fabform.io', hq: 'Unstated', claimed_storage: 'Vercel / AWS' },
  { name: 'KwesForms', host: 'kwesforms.com', url: 'https://kwesforms.com', hq: 'US', claimed_storage: 'AWS US-East' },
  { name: 'FormHaven', host: 'formhaven.net', url: 'https://formhaven.net', hq: 'NL (EU)', claimed_storage: 'Hetzner (DE) + Bunny.net (SI) + Scaleway (FR)' },
  { name: 'Deploybase', host: 'deploybase.eu', url: 'https://deploybase.eu', hq: 'EU', claimed_storage: 'Scaleway (FR) + Bunny.net (SI)' },
  { name: 'FormPost', host: 'formpost.eu', url: 'https://formpost.eu', hq: 'DE (EU)', claimed_storage: 'Hetzner (DE)' },
  { name: 'Formward', host: 'formward.eu', url: 'https://formward.eu', hq: 'SE (EU)', claimed_storage: 'Hostup AB (SE)' },
];

const US_ASN_PATTERNS = [
  /AS13335/i, // Cloudflare (US)
  /AS16509/i, // Amazon / AWS / CloudFront / Vercel (US)
  /AS14618/i, // Amazon / AWS (US)
  /AS30148/i, // Sucuri / GoDaddy (US)
  /AS15169/i, // Google Cloud (US)
  /AS54113/i, // Fastly (US)
  /AS8075/i,  // Microsoft Azure (US)
  /Cloudflare/i,
  /Amazon/i,
  /Vercel/i,
  /Sucuri/i,
];

function classifyEdge(asField, orgField, serverField) {
  const combined = `${asField || ''} ${orgField || ''} ${serverField || ''}`;
  if (US_ASN_PATTERNS.some((re) => re.test(combined))) {
    return 'US-owned edge';
  }
  return 'Non-US / EU edge';
}

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function auditBackend(item) {
  let ip = '';
  let cnames = '';
  let country = '';
  let city = '';
  let asn = '';
  let org = '';
  let server = '';
  let cfRay = false;

  try {
    const cnameList = await dns.resolveCname(item.host).catch(() => []);
    cnames = cnameList.join('; ');
    const aList = await dns.resolve4(item.host);
    ip = aList[0] || '';
  } catch {
    ip = '';
  }

  if (ip) {
    try {
      const geoRes = await fetch(
        `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode,city,org,as`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (geoRes.ok) {
        const geo = await geoRes.json();
        if (geo.status === 'success') {
          country = geo.countryCode || '';
          city = geo.city || '';
          asn = geo.as || '';
          org = geo.org || '';
        }
      }
    } catch {
      // ignore transient lookup failures
    }
  }

  try {
    const res = await fetch(item.url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    server = res.headers.get('server') || '';
    cfRay = Boolean(res.headers.get('cf-ray') || /cloudflare/i.test(server));
  } catch {
    // some API endpoints drop HEAD; DNS/ASN still stands
  }

  const edgeClass = classifyEdge(asn, org, server);

  return {
    checked_at: new Date().toISOString().slice(0, 10),
    name: item.name,
    host: item.host,
    hq: item.hq,
    claimed_storage: item.claimed_storage,
    ip,
    edge_country: country,
    edge_city: city,
    asn,
    org,
    server_header: server,
    cloudflare_detected: cfRay ? 'yes' : 'no',
    cname: cnames,
    tls_edge_owner: edgeClass,
  };
}

async function main() {
  const rows = [];
  for (const item of BACKENDS) {
    const row = await auditBackend(item);
    rows.push(row);
    // Respect ip-api.com free-tier rate limit (45 req/min)
    await sleep(300);
  }

  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
  ];

  await fs.writeFile(path.join(__dirname, 'results.csv'), csvLines.join('\n') + '\n', 'utf8');
  await fs.writeFile(path.join(__dirname, 'results.json'), JSON.stringify(rows, null, 2) + '\n', 'utf8');

  const usCount = rows.filter((r) => r.tls_edge_owner === 'US-owned edge').length;
  const euCount = rows.length - usCount;

  console.table(
    rows.map((r) => ({
      Name: r.name,
      Host: r.host,
      IP: r.ip,
      Edge: `${r.edge_country}/${r.edge_city}`,
      ASN: r.asn.slice(0, 34),
      Server: r.server_header || '-',
      Owner: r.tls_edge_owner,
    }))
  );
  console.log(`\nSummary: ${usCount}/${rows.length} terminate TLS on a US-owned edge; ${euCount}/${rows.length} on a non-US/EU edge.`);
  console.log('Saved results.csv and results.json.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
