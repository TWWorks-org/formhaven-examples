#!/usr/bin/env node
/**
 * Reproducible Contact Form Spam Protection Benchmark
 *
 * Fetches the live client-side loader scripts (and first-hop JS bundles where
 * declared in the loader, such as Google reCAPTCHA's gstatic release bundle)
 * for 10 contact-form spam-protection configurations, measuring:
 * - Gzipped and raw JavaScript payload size
 * - Third-party script host, resolved IP, and ASN owner
 * - HTTP Set-Cookie headers on script load
 * - Whether a US-owned vendor or US-owned CDN edge receives visitor metadata
 *
 * Usage: node audit.mjs
 * Requires: Node.js 18+ (zero external dependencies)
 */

import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CONFIGS = [
  {
    name: 'Plain _gotcha honeypot (HTML only)',
    type: 'Honeypot',
    script_url: '',
    vendor_hq: 'None (self-hosted HTML)',
    third_party_calls: 0,
    gdpr_consent_note: 'No third-party requests, no cookies, no consent banner required',
  },
  {
    name: 'FormHaven bot-check.js (EU PoW)',
    type: 'Proof-of-Work',
    script_url: 'https://formhaven.net/bot-check.js',
    vendor_hq: 'NL (EU)',
    third_party_calls: 1,
    gdpr_consent_note: 'Zero cookies; EU-only edge (Bunny.net SI -> Hetzner DE); strictly necessary security check',
  },
  {
    name: 'ALTCHA widget (open-source PoW, jsDelivr)',
    type: 'Proof-of-Work',
    script_url: 'https://cdn.jsdelivr.net/npm/altcha/dist/altcha.min.js',
    vendor_hq: 'EU (open-source; self-hostable)',
    third_party_calls: 1,
    gdpr_consent_note: 'Cookie-free PoW; self-host the JS file to avoid third-party CDN IP transfer',
  },
  {
    name: 'Friendly Captcha v2 SDK (EU PoW, jsDelivr)',
    type: 'Proof-of-Work',
    script_url: 'https://cdn.jsdelivr.net/npm/@friendlycaptcha/sdk@0.1.33/site.min.js',
    vendor_hq: 'DE (EU)',
    third_party_calls: 1,
    gdpr_consent_note: 'Cookie-free PoW by a German vendor; EU-only endpoint available on paid plans',
  },
  {
    name: 'Cloudflare Turnstile',
    type: 'Managed Challenge',
    script_url: 'https://challenges.cloudflare.com/turnstile/v0/api.js',
    vendor_hq: 'US',
    third_party_calls: 2,
    gdpr_consent_note: 'US vendor (AS13335); fetches challenge iframe and runs browser telemetry',
  },
  {
    name: 'Google reCAPTCHA v2 (Checkbox)',
    type: 'Interactive CAPTCHA',
    script_url: 'https://www.google.com/recaptcha/api.js',
    vendor_hq: 'US',
    third_party_calls: 3,
    gdpr_consent_note: 'US vendor (AS15169); loads gstatic bundle + iframe; EU DPAs flag consent requirement',
  },
  {
    name: 'Google reCAPTCHA v3 (Invisible)',
    type: 'Behavioral Score',
    script_url: 'https://www.google.com/recaptcha/api.js?render=explicit',
    vendor_hq: 'US',
    third_party_calls: 3,
    gdpr_consent_note: 'US vendor (AS15169); runs continuous behavioral telemetry; requires GDPR consent in EU',
  },
  {
    name: 'hCaptcha',
    type: 'Interactive CAPTCHA',
    script_url: 'https://js.hcaptcha.com/1/api.js',
    vendor_hq: 'US',
    third_party_calls: 2,
    gdpr_consent_note: 'US vendor behind Cloudflare (AS13335); loads challenge iframe + assets',
  },
  {
    name: 'MTCaptcha',
    type: 'Interactive CAPTCHA',
    script_url: 'https://service.mtcaptcha.com/mtcv1/client/mtcaptcha.min.js',
    vendor_hq: 'US',
    third_party_calls: 2,
    gdpr_consent_note: 'US vendor; loads client script + secondary challenge script',
  },
  {
    name: 'Prosopo Procaptcha (PoW/Frictionless)',
    type: 'Proof-of-Work',
    script_url: 'https://js.prosopo.io/js/procaptcha.bundle.js',
    vendor_hq: 'UK',
    third_party_calls: 2,
    gdpr_consent_note: 'Cookie-free PoW option; check CDN edge ASN for strict EU-only deployments',
  },
];

const US_ASN_PATTERNS = [
  /AS13335/i,
  /AS16509/i,
  /AS14618/i,
  /AS15169/i,
  /AS54113/i,
  /AS8075/i,
  /AS30148/i,
  /Cloudflare/i,
  /Google/i,
  /Amazon/i,
  /Fastly/i,
  /Microsoft/i,
];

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

async function fetchPayload(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'FormHaven-Spam-Benchmark/1.0 (+https://formhaven.net/guides/contact-form-spam-protection-benchmark)',
        Accept: '*/*',
      },
    });
    const text = await res.text();
    const rawBytes = Buffer.byteLength(text, 'utf8');
    const gzipBytes = zlib.gzipSync(Buffer.from(text, 'utf8')).length;
    const setCookie = res.headers.get('set-cookie') ? 'Yes' : 'No';
    const server = res.headers.get('server') || '-';
    return { status: res.status, text, rawBytes, gzipBytes, setCookie, server };
  } catch (err) {
    return { status: 0, text: '', rawBytes: 0, gzipBytes: 0, setCookie: 'No', server: `ERR:${err.message}` };
  } finally {
    clearTimeout(timer);
  }
}

async function lookupAsn(hostname) {
  try {
    const ips = await dns.resolve4(hostname);
    const ip = ips[0] || '';
    if (!ip) return { ip: '', asn: '-', org: '-', country: '-' };
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,countryCode,as,org`);
    const data = await res.json();
    if (data.status === 'success') {
      return { ip, asn: data.as || '-', org: data.org || '-', country: data.countryCode || '-' };
    }
    return { ip, asn: '-', org: '-', country: '-' };
  } catch {
    return { ip: '', asn: '-', org: '-', country: '-' };
  }
}

function extractSecondaryBundleUrl(loaderUrl, text) {
  // Google reCAPTCHA loader embeds its exact gstatic release bundle URL
  const gstaticMatch = text.match(/https:\/\/www\.gstatic\.com\/recaptcha\/releases\/[^'"\s]+\/recaptcha__en\.js/);
  if (gstaticMatch) return gstaticMatch[0];

  // Cloudflare Turnstile loader embeds its challenges.cloudflare.com api bundle path if present
  const cfMatch = text.match(/https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/g\/[a-f0-9]+\/api\.js/);
  if (cfMatch && cfMatch[0] !== loaderUrl) return cfMatch[0];

  return '';
}

async function auditConfig(item) {
  const checkedAt = new Date().toISOString().slice(0, 10);

  if (!item.script_url) {
    return {
      name: item.name,
      type: item.type,
      script_url: 'none',
      http_status: 200,
      loader_raw_bytes: 0,
      loader_gzip_bytes: 0,
      secondary_bundle_url: '',
      secondary_gzip_bytes: 0,
      total_gzip_kb: 0,
      set_cookie_on_load: 'No',
      edge_host: 'origin (site itself)',
      edge_asn: 'Origin',
      edge_org: 'Site owner host',
      vendor_hq: item.vendor_hq,
      us_vendor_or_edge: 'No',
      third_party_calls: item.third_party_calls,
      gdpr_consent_note: item.gdpr_consent_note,
      checked_at: checkedAt,
    };
  }

  const host = new URL(item.script_url).hostname;
  const loader = await fetchPayload(item.script_url);
  const asnInfo = await lookupAsn(host);

  let secondaryUrl = extractSecondaryBundleUrl(item.script_url, loader.text);
  let secondaryGzip = 0;
  let secondaryRaw = 0;
  if (secondaryUrl) {
    const sec = await fetchPayload(secondaryUrl);
    if (sec.status === 200) {
      secondaryGzip = sec.gzipBytes;
      secondaryRaw = sec.rawBytes;
    }
  }

  const totalGzipBytes = loader.gzipBytes + secondaryGzip;
  const totalGzipKb = Number((totalGzipBytes / 1024).toFixed(1));
  const isUsVendor = item.vendor_hq === 'US';
  const isUsEdge = US_ASN_PATTERNS.some((re) => re.test(`${asnInfo.asn} ${asnInfo.org} ${loader.server}`));

  return {
    name: item.name,
    type: item.type,
    script_url: item.script_url,
    http_status: loader.status,
    loader_raw_bytes: loader.rawBytes + secondaryRaw,
    loader_gzip_bytes: loader.gzipBytes,
    secondary_bundle_url: secondaryUrl,
    secondary_gzip_bytes: secondaryGzip,
    total_gzip_kb: totalGzipKb,
    set_cookie_on_load: loader.setCookie,
    edge_host: host,
    edge_asn: asnInfo.asn,
    edge_org: asnInfo.org,
    vendor_hq: item.vendor_hq,
    us_vendor_or_edge: isUsVendor || isUsEdge ? 'Yes' : 'No',
    third_party_calls: item.third_party_calls,
    gdpr_consent_note: item.gdpr_consent_note,
    checked_at: checkedAt,
  };
}

async function main() {
  const results = [];
  for (const cfg of CONFIGS) {
    process.stdout.write(`Measuring ${cfg.name}... `);
    const row = await auditConfig(cfg);
    results.push(row);
    console.log(`HTTP ${row.http_status} | ${row.total_gzip_kb} KB gz | ${row.edge_asn} | US=${row.us_vendor_or_edge}`);
    if (cfg.script_url) await sleep(1500);
  }

  const total = results.length;
  const zeroCookieNoUs = results.filter((r) => r.us_vendor_or_edge === 'No').length;
  const usCount = results.filter((r) => r.us_vendor_or_edge === 'Yes').length;

  await fs.writeFile(
    path.join(__dirname, 'results.json'),
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        summary: {
          total,
          non_us_eu_or_origin: zeroCookieNoUs,
          us_vendor_or_edge: usCount,
        },
        results,
      },
      null,
      2,
    ) + '\n',
    'utf8',
  );

  const headers = [
    'name',
    'type',
    'script_url',
    'http_status',
    'loader_raw_bytes',
    'loader_gzip_bytes',
    'secondary_bundle_url',
    'secondary_gzip_bytes',
    'total_gzip_kb',
    'set_cookie_on_load',
    'edge_host',
    'edge_asn',
    'edge_org',
    'vendor_hq',
    'us_vendor_or_edge',
    'third_party_calls',
    'gdpr_consent_note',
    'checked_at',
  ];
  const csvLines = [
    headers.join(','),
    ...results.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
  ];
  await fs.writeFile(path.join(__dirname, 'results.csv'), csvLines.join('\n') + '\n', 'utf8');

  console.log(`\nDone: ${total} configs measured (${usCount} US vendor/edge, ${zeroCookieNoUs} non-US/origin).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
