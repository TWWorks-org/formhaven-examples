#!/usr/bin/env node
/**
 * Reproducible read-only audit of 50 top-starred public static-site & Jamstack templates
 * (Astro, Hugo, Eleventy, Next.js).
 *
 * Checks:
 *  1. GitHub repo metadata + README form backend references (US vs EU vs none)
 *  2. Live demo homepage (if set on GitHub) read-only GET for US third-party scripts/fonts/captchas & edge headers
 *
 * Zero dependencies. Sends zero form submissions.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templates = JSON.parse(fs.readFileSync(path.join(__dirname, 'templates.json'), 'utf8'));

const GH_TOKEN = process.env.GITHUB_TOKEN || '';
const HEADERS_GH = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'formhaven-template-eu-benchmark/1.0',
  ...(GH_TOKEN ? { Authorization: `Bearer ${GH_TOKEN}` } : {}),
};

const FORM_BACKENDS = [
  { key: 'web3forms', label: 'Web3Forms', region: 'US', re: /web3forms\.com|api\.web3forms/i },
  { key: 'formspree', label: 'Formspree', region: 'US', re: /formspree\.io/i },
  { key: 'netlify_forms', label: 'Netlify Forms', region: 'US', re: /data-netlify|netlify-honeypot|netlify forms/i },
  { key: 'formspark', label: 'Formspark', region: 'US', re: /submit-form\.com|formspark\.io/i },
  { key: 'basin', label: 'Basin', region: 'US', re: /usebasin\.com/i },
  { key: 'getform', label: 'Getform', region: 'US', re: /getform\.io/i },
  { key: 'formcarry', label: 'Formcarry', region: 'US', re: /formcarry\.com/i },
  { key: 'formsubmit', label: 'FormSubmit', region: 'US', re: /formsubmit\.co/i },
  { key: 'hubspot', label: 'HubSpot', region: 'US', re: /hsforms\.net|hubspot/i },
  { key: 'typeform', label: 'Typeform', region: 'US', re: /typeform\.com/i },
  { key: 'tally', label: 'Tally', region: 'EU', re: /tally\.so/i },
  { key: 'formhaven', label: 'FormHaven', region: 'EU', re: /formhaven\.net/i },
];

const THIRD_PARTY_SCRIPTS = [
  { key: 'google_fonts', label: 'Google Fonts (US)', region: 'US', re: /fonts\.googleapis\.com|fonts\.gstatic\.com/i },
  { key: 'google_analytics', label: 'Google Analytics / GTM (US)', region: 'US', re: /googletagmanager\.com|google-analytics\.com/i },
  { key: 'recaptcha', label: 'Google reCAPTCHA (US)', region: 'US', re: /google\.com\/recaptcha|gstatic\.com\/recaptcha/i },
  { key: 'turnstile', label: 'Cloudflare Turnstile (US)', region: 'US', re: /challenges\.cloudflare\.com\/turnstile/i },
  { key: 'vercel_insights', label: 'Vercel Analytics (US)', region: 'US', re: /_vercel\/insights|_vercel\/speed-insights/i },
  { key: 'cloudflare_insights', label: 'Cloudflare Web Analytics (US)', region: 'US', re: /static\.cloudflareinsights\.com/i },
];

function detectEdge(headers) {
  const server = (headers.get('server') || '').toLowerCase();
  if (headers.get('x-vercel-id') || server.includes('vercel')) return 'Vercel (US)';
  if (headers.get('x-nf-request-id') || server.includes('netlify')) return 'Netlify (US)';
  if (headers.get('cf-ray') || server.includes('cloudflare')) return 'Cloudflare (US)';
  if (server.includes('github.com') || headers.get('x-github-request-id')) return 'GitHub Pages (US)';
  if (server.includes('bunny')) return 'Bunny.net (EU)';
  return server ? `Other (${server.slice(0, 32)})` : 'Unknown';
}

async function fetchText(url, headers = {}, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, redirect: 'follow', signal: controller.signal });
    const text = await res.text();
    return { ok: res.ok, status: res.status, headers: res.headers, text };
  } catch (err) {
    return { ok: false, status: 0, headers: new Headers(), text: '', error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

async function auditOne(entry) {
  const repoRes = await fetchText(`https://api.github.com/repos/${entry.repo}`, HEADERS_GH);
  let stars = 0;
  let homepage = '';
  let defaultBranch = 'main';
  if (repoRes.ok) {
    const meta = JSON.parse(repoRes.text);
    stars = meta.stargazers_count || 0;
    homepage = (meta.homepage || '').trim();
    defaultBranch = meta.default_branch || 'main';
  }

  // Fetch README.md directly from raw.githubusercontent.com (no GitHub API rate limit cost)
  const readmeRes = await fetchText(
    `https://raw.githubusercontent.com/${entry.repo}/${defaultBranch}/README.md`,
    { 'User-Agent': 'formhaven-template-eu-benchmark/1.0' }
  );
  const readmeText = readmeRes.ok ? readmeRes.text : '';

  // Also fetch live demo homepage + /contact page if valid HTTPS URL
  let demoStatus = 0;
  let demoHtml = '';
  let contactHtml = '';
  let demoEdge = 'None';
  if (homepage.startsWith('http://') || homepage.startsWith('https://')) {
    const demoRes = await fetchText(homepage, {
      'User-Agent': 'Mozilla/5.0 (compatible; FormHavenTemplateAudit/1.0; +https://formhaven.net)',
      Accept: 'text/html',
    });
    demoStatus = demoRes.status;
    demoHtml = demoRes.ok ? demoRes.text : '';
    if (demoRes.ok) {
      demoEdge = detectEdge(demoRes.headers);
      const base = homepage.replace(/\/+$/, '');
      const contactRes = await fetchText(`${base}/contact`, {
        'User-Agent': 'Mozilla/5.0 (compatible; FormHavenTemplateAudit/1.0; +https://formhaven.net)',
        Accept: 'text/html',
      });
      if (contactRes.ok) {
        contactHtml = contactRes.text;
      }
    }
  }

  const combined = `${readmeText}\n${demoHtml}\n${contactHtml}`;
  const allHtml = `${demoHtml}\n${contactHtml}`;
  const backends = FORM_BACKENDS.filter((b) => b.re.test(combined));
  const scripts = THIRD_PARTY_SCRIPTS.filter((s) => s.re.test(allHtml));
  const hasContactFormTag = /<form[\s>]/i.test(allHtml);

  const hasUsBackend = backends.some((b) => b.region === 'US');
  const hasEuBackend = backends.some((b) => b.region === 'EU');
  const hasUsScriptOnDemo = scripts.some((s) => s.region === 'US');
  const hasUsEdge = demoEdge.includes('(US)');

  return {
    repo: entry.repo,
    framework: entry.framework,
    stars,
    homepage,
    demo_status: demoStatus,
    demo_edge: demoEdge,
    backends: backends.map((b) => `${b.label} (${b.region})`).join('; ') || 'None detected',
    us_scripts_on_demo: scripts.map((s) => s.label).join('; ') || 'None detected',
    has_us_backend: hasUsBackend,
    has_eu_backend: hasEuBackend,
    has_contact_form_tag: hasContactFormTag,
    has_us_script_on_demo: hasUsScriptOnDemo,
    has_us_edge: hasUsEdge,
  };
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const results = [];
  const concurrency = 5;
  for (let i = 0; i < templates.length; i += concurrency) {
    const batch = templates.slice(i, i + concurrency);
    const out = await Promise.all(batch.map(auditOne));
    results.push(...out);
  }

  const reachableDemos = results.filter((r) => r.demo_status >= 200 && r.demo_status < 400);
  const withAnyBackend = results.filter((r) => r.backends !== 'None detected');
  const withUsBackend = results.filter((r) => r.has_us_backend);
  const withEuBackend = results.filter((r) => r.has_eu_backend);
  const withUsScripts = reachableDemos.filter((r) => r.has_us_script_on_demo);
  const withGoogleFonts = reachableDemos.filter((r) => r.us_scripts_on_demo.includes('Google Fonts'));
  const withUsEdge = reachableDemos.filter((r) => r.has_us_edge);

  const byFramework = {};
  for (const fw of ['Astro', 'Hugo', 'Eleventy', 'Next.js']) {
    const group = results.filter((r) => r.framework === fw);
    const demos = group.filter((r) => r.demo_status >= 200 && r.demo_status < 400);
    byFramework[fw] = {
      total: group.length,
      total_stars: group.reduce((s, r) => s + r.stars, 0),
      us_form_backend: group.filter((r) => r.has_us_backend).length,
      eu_form_backend: group.filter((r) => r.has_eu_backend).length,
      reachable_demos: demos.length,
      us_scripts_on_demo: demos.filter((r) => r.has_us_script_on_demo).length,
      us_edge_on_demo: demos.filter((r) => r.has_us_edge).length,
    };
  }

  const summary = {
    audited_at: new Date().toISOString(),
    sample_size: results.length,
    total_github_stars: results.reduce((s, r) => s + r.stars, 0),
    templates_with_html_form_tag: results.filter((r) => r.has_contact_form_tag).length,
    templates_with_any_form_backend: withAnyBackend.length,
    templates_with_us_form_backend: withUsBackend.length,
    templates_with_eu_form_backend: withEuBackend.length,
    reachable_live_demos: reachableDemos.length,
    demos_with_us_scripts_before_consent: withUsScripts.length,
    demos_with_us_scripts_pct: reachableDemos.length ? Math.round((withUsScripts.length / reachableDemos.length) * 100) : 0,
    demos_loading_google_fonts: withGoogleFonts.length,
    demos_behind_us_edge: withUsEdge.length,
    demos_behind_us_edge_pct: reachableDemos.length ? Math.round((withUsEdge.length / reachableDemos.length) * 100) : 0,
    by_framework: byFramework,
  };

  const headers = [
    'repo', 'framework', 'stars', 'homepage', 'demo_status', 'demo_edge',
    'backends', 'us_scripts_on_demo', 'has_us_backend', 'has_eu_backend',
    'has_us_script_on_demo', 'has_us_edge',
  ];
  const csvLines = [
    headers.join(','),
    ...results.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
  ];

  fs.writeFileSync(path.join(__dirname, 'results.csv'), csvLines.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(__dirname, 'summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
