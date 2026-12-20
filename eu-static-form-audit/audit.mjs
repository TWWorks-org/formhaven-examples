#!/usr/bin/env node
/**
 * Reproducible EU Static-Site Contact Form & Email Delivery Audit (Read-Only).
 *
 * 1. Harvests public EU-TLD (.de, .nl, .be, .fr, .eu, .at, .ch, .se, .dk, .es, .it, .pl, .ie, .fi, .no, .pt)
 *    static/Jamstack websites from public GitHub repositories tagged astro, hugo, eleventy, or jamstack.
 * 2. Performs read-only HTTPS GET checks on each site's contact page (/contact, /kontakt, /contact/, or /)
 *    — never submits any form.
 * 3. Classifies HTML <form action> backends, third-party captcha scripts, and public DNS MX/SPF/DMARC.
 * 4. Writes aggregate summary JSON + anonymized per-row CSV (TLD + stack + findings, no individual shaming).
 */

import { writeFileSync } from 'node:fs';
import { promises as dns } from 'node:dns';

const EU_TLDS = new Set([
  'de', 'nl', 'be', 'fr', 'eu', 'at', 'ch', 'se', 'dk', 'es', 'it', 'pl', 'ie', 'fi', 'no', 'pt', 'cz', 'lu',
]);

const BACKEND_PATTERNS = [
  ['formspree', 'US', ['formspree.io/f/', 'formspree.io/']],
  ['web3forms', 'US', ['api.web3forms.com/submit', 'web3forms.com']],
  ['netlify', 'US', ['data-netlify="true"', 'netlify-honeypot', 'data-netlify']],
  ['formspark', 'EU', ['submit-form.com/']],
  ['basin', 'US', ['usebasin.com/f/']],
  ['getform', 'US', ['getform.io/f/']],
  ['formsubmit', 'US', ['formsubmit.co/']],
  ['tally', 'EU', ['tally.so/']],
  ['typeform', 'US', ['typeform.com/']],
  ['hubspot', 'US', ['js.hsforms.net', 'forms.hsforms.com']],
  ['formhaven', 'EU', ['formhaven.net/f/']],
  ['formgong', 'EU', ['formgong.com/']],
  ['emailjs', 'US', ['api.emailjs.com', 'emailjs.min.js']],
  ['wordpress', 'Self-hosted', ['wpcf7', 'wpforms', 'gform_wrapper', 'elementor-form']],
];

const CAPTCHA_PATTERNS = [
  ['recaptcha', 'US', ['google.com/recaptcha', 'gstatic.com/recaptcha']],
  ['turnstile', 'US', ['challenges.cloudflare.com/turnstile']],
  ['hcaptcha', 'US', ['js.hcaptcha.com', 'hcaptcha.com/1/api.js']],
  ['formhaven_botcheck', 'EU', ['formhaven.net/bot-check.js']],
];

function getTld(host) {
  const parts = host.toLowerCase().split('.');
  return parts.length >= 2 ? parts[parts.length - 1] : '';
}

function apexDomain(host) {
  return host.toLowerCase().replace(/^www\./, '');
}

async function harvestEuStaticSites(targetCount = 120) {
  const queries = [
    'topic:astro+homepage',
    'topic:hugo+site',
    'topic:eleventy+website',
    'astro+portfolio+de+OR+nl+OR+fr',
    'astro+agency+OR+studio+OR+website',
    'hugo+website+de+OR+nl+OR+fr',
    'eleventy+site+de+OR+nl+OR+eu',
    'jamstack+website+eu+OR+de+OR+nl',
  ];
  const seenHosts = new Map();

  for (const q of queries) {
    if (seenHosts.size >= targetCount) break;
    for (let page = 1; page <= 2; page++) {
      if (seenHosts.size >= targetCount) break;
      const url = `https://api.github.com/search/repositories?q=${q}&sort=updated&per_page=100&page=${page}`;
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'FormHaven-EU-Static-Audit/1.0' },
          signal: AbortSignal.timeout(12000),
        });
        if (!res.ok) continue;
        const data = await res.json();
        for (const repo of data.items ?? []) {
          const raw = (repo.homepage ?? '').trim();
          if (!raw) continue;
          const normalized = raw.startsWith('http') ? raw : `https://${raw}`;
          try {
            const u = new URL(normalized);
            const host = u.hostname.toLowerCase();
            const tld = getTld(host);
            if (!EU_TLDS.has(tld)) continue;
            if (host.includes('github.io') || host.includes('vercel.app') || host.includes('netlify.app')) continue;
            if (!seenHosts.has(host)) {
              const stack = q.includes('astro') ? 'astro' : q.includes('hugo') ? 'hugo' : q.includes('eleventy') ? 'eleventy' : 'jamstack';
              seenHosts.set(host, { origin: `${u.protocol}//${host}`, host, tld, stack });
            }
          } catch {
            // ignore invalid URL
          }
        }
      } catch {
        // ignore rate/network hiccup
      }
    }
  }
  return [...seenHosts.values()];
}

async function fetchHtml(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      headers: {
        'User-Agent': 'FormHaven-EU-Static-Audit/1.0 (+https://formhaven.net/tools/eu-form-checker)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') ?? '').toLowerCase();
    if (!ct.includes('text/html')) return null;
    const text = await res.text();
    return { status: res.status, url: res.url, html: text.slice(0, 300000) };
  } catch {
    return null;
  }
}

async function checkDns(domain) {
  let mx = [];
  let spf = false;
  let dmarc = false;
  try {
    const recs = await dns.resolveMx(domain);
    mx = recs.map((r) => r.exchange.toLowerCase());
  } catch {}
  try {
    const txt = await dns.resolveTxt(domain);
    spf = txt.some((chunks) => chunks.join('').toLowerCase().startsWith('v=spf1'));
  } catch {}
  try {
    const dmarcTxt = await dns.resolveTxt(`_dmarc.${domain}`);
    dmarc = dmarcTxt.some((chunks) => chunks.join('').toLowerCase().startsWith('v=dmarc1'));
  } catch {}
  return { hasMx: mx.length > 0, spf, dmarc };
}

async function auditSite(site) {
  const contactPaths = site.tld === 'de' || site.tld === 'at' || site.tld === 'ch'
    ? ['/kontakt', '/contact', '/']
    : ['/contact', '/kontakt', '/'];

  let page = null;
  let checkedPath = '/';
  for (const p of contactPaths) {
    const res = await fetchHtml(`${site.origin}${p}`);
    if (res) {
      page = res;
      checkedPath = p;
      // If a contact page has a form, stop immediately; otherwise check home if not yet checked
      if (/<form\b/i.test(res.html) || p === '/') break;
    }
  }
  if (!page) return null;

  const lower = page.html.toLowerCase();
  const forms = page.html.match(/<form\b[^>]*>/gi) ?? [];
  const hasMailto = lower.includes('mailto:');

  const backends = [];
  let hasUsBackend = false;
  for (const [key, region, patterns] of BACKEND_PATTERNS) {
    if (patterns.some((pat) => lower.includes(pat))) {
      backends.push(`${key}:${region}`);
      if (region === 'US') hasUsBackend = true;
    }
  }

  const captchas = [];
  let hasUsCaptcha = false;
  for (const [key, region, patterns] of CAPTCHA_PATTERNS) {
    if (patterns.some((pat) => lower.includes(pat))) {
      captchas.push(`${key}:${region}`);
      if (region === 'US') hasUsCaptcha = true;
    }
  }

  const dnsInfo = await checkDns(apexDomain(site.host));

  return {
    tld: site.tld,
    stack: site.stack,
    checked_path: checkedPath,
    forms_count: forms.length,
    has_mailto: hasMailto,
    backends: backends.join('|') || 'none',
    captchas: captchas.join('|') || 'none',
    us_processor_detected: hasUsBackend || hasUsCaptcha,
    has_mx: dnsInfo.hasMx,
    has_spf: dnsInfo.spf,
    has_dmarc: dnsInfo.dmarc,
  };
}

async function run() {
  console.log('Harvesting EU static/Jamstack sites from public GitHub repos...');
  const candidates = await harvestEuStaticSites(180);
  console.log(`Found ${candidates.length} EU candidate domains. Running read-only audit (concurrency=12)...`);

  const rows = [];
  const concurrency = 12;
  let idx = 0;

  async function worker() {
    while (idx < candidates.length && rows.length < 100) {
      const current = candidates[idx++];
      const res = await auditSite(current);
      if (res && rows.length < 100) {
        rows.push(res);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const n = rows.length;
  const withForm = rows.filter((r) => r.forms_count > 0).length;
  const withMailtoOnly = rows.filter((r) => r.forms_count === 0 && r.has_mailto).length;
  const withUsProcessor = rows.filter((r) => r.us_processor_detected).length;
  const missingSpf = rows.filter((r) => !r.has_spf).length;
  const missingDmarc = rows.filter((r) => !r.has_dmarc).length;
  const missingEitherDns = rows.filter((r) => !r.has_spf || !r.has_dmarc).length;

  const backendCounts = {};
  const captchaCounts = {};
  const tldCounts = {};
  for (const r of rows) {
    tldCounts[r.tld] = (tldCounts[r.tld] ?? 0) + 1;
    if (r.backends !== 'none') {
      for (const b of r.backends.split('|')) backendCounts[b] = (backendCounts[b] ?? 0) + 1;
    }
    if (r.captchas !== 'none') {
      for (const c of r.captchas.split('|')) captchaCounts[c] = (captchaCounts[c] ?? 0) + 1;
    }
  }

  const summary = {
    audited_at: new Date().toISOString(),
    sample_size: n,
    sites_with_html_form: withForm,
    sites_with_mailto_only: withMailtoOnly,
    sites_with_us_form_or_captcha_processor: withUsProcessor,
    sites_missing_spf: missingSpf,
    sites_missing_dmarc: missingDmarc,
    sites_missing_spf_or_dmarc: missingEitherDns,
    backend_counts: backendCounts,
    captcha_counts: captchaCounts,
    tld_counts: tldCounts,
  };

  const header = 'id,tld,stack,checked_path,forms_count,has_mailto,backends,captchas,us_processor_detected,has_mx,has_spf,has_dmarc';
  const csvLines = [header, ...rows.map((r, i) => [
    i + 1, r.tld, r.stack, r.checked_path, r.forms_count, r.has_mailto, r.backends, r.captchas,
    r.us_processor_detected, r.has_mx, r.has_spf, r.has_dmarc,
  ].join(','))];

  writeFileSync(new URL('./results.csv', import.meta.url), csvLines.join('\n') + '\n');
  writeFileSync(new URL('./summary.json', import.meta.url), JSON.stringify(summary, null, 2) + '\n');

  console.log('\n=== SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
}

run();
