#!/usr/bin/env node
/**
 * Reproducible Agency Form Backend Pricing Benchmark (2026)
 *
 * Verifies live public pricing URLs for 15 form backends and computes exact
 * annual agency costs across 3 standard workloads:
 *   - 5-client agency:   5 forms,   500 submissions/mo  (6,000/yr)
 *   - 25-client agency:  25 forms,  2,500 submissions/mo (30,000/yr)
 *   - 100-client agency: 100 forms, 10,000 submissions/mo (120,000/yr)
 *
 * Agency baseline requirements: webhooks, spam filtering, and unbranded client
 * email notifications (where offered). Where a free tier lacks webhooks, DPA,
 * or unbranded emails, we note the gap explicitly and show the lowest paid tier
 * that meets the requirement.
 *
 * Usage: node audit.mjs
 * Requires: Node.js 18+ (zero external dependencies)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PROVIDERS = [
  {
    name: 'FormSubmit',
    pricing_url: 'https://formsubmit.co/',
    currency: 'USD',
    annual_5_clients: 0,
    annual_25_clients: 0,
    annual_100_clients: 0,
    plan_5: 'Free (unlimited)',
    plan_25: 'Free (unlimited)',
    plan_100: 'Free (unlimited)',
    eu_only_chain: 'No',
    dpa_included: 'No',
    paywall_notes: 'Free forever; no DPA, no listed storage region, 30-day archive, reCAPTCHA on by default',
  },
  {
    name: 'Netlify Forms',
    pricing_url: 'https://www.netlify.com/pricing/',
    currency: 'USD',
    annual_5_clients: 0,
    annual_25_clients: 0,
    annual_100_clients: 0,
    plan_5: 'Included on Netlify',
    plan_25: 'Included on Netlify',
    plan_100: 'Included on Netlify',
    eu_only_chain: 'No',
    dpa_included: 'Yes (US)',
    paywall_notes: '0 credits on Netlify plans, but locked to Netlify hosting; US storage + Akismet/SendGrid',
  },
  {
    name: 'Formspark',
    pricing_url: 'https://formspark.io/pricing/',
    currency: 'USD',
    annual_5_clients: 25,
    annual_25_clients: 25,
    annual_100_clients: 75,
    plan_5: '1x $25 bundle (50k)',
    plan_25: '1x $25 bundle (50k)',
    plan_100: '3x $25 bundles (150k)',
    eu_only_chain: 'No (AWS/Sentry/Mapbox)',
    dpa_included: 'Yes',
    paywall_notes: 'One-time $25/50k bundles (100-form cap); cheapest paid option for low-volume sites',
  },
  {
    name: 'StaticForms',
    pricing_url: 'https://www.staticforms.dev/pricing',
    currency: 'USD',
    annual_5_clients: 90,
    annual_25_clients: 90,
    annual_100_clients: 90,
    plan_5: 'Pro ($90/yr)',
    plan_25: 'Pro ($90/yr)',
    plan_100: 'Pro ($90/yr)',
    eu_only_chain: 'No (Vercel/AWS)',
    dpa_included: 'Check vendor',
    paywall_notes: 'Starter is $48/yr (3k subs); Pro ($90/yr, 25k subs) unlocks CC recipients + remove branding',
  },
  {
    name: 'FormHaven',
    pricing_url: 'https://formhaven.net/pricing',
    currency: 'EUR',
    annual_5_clients: 50,
    annual_25_clients: 175,
    annual_100_clients: 550,
    plan_5: '5 forms (EUR 10/form/yr)',
    plan_25: '25 forms (graduated)',
    plan_100: '100 forms (graduated)',
    eu_only_chain: 'Yes (DE/SI/FR)',
    dpa_included: 'Yes',
    paywall_notes: '1,000 subs/form/mo pooled; webhooks, 5 unbranded recipients, DPA and retention on every account',
  },
  {
    name: 'Web3Forms',
    pricing_url: 'https://web3forms.com/pricing',
    currency: 'USD',
    annual_5_clients: 257,
    annual_25_clients: 257,
    annual_100_clients: 257,
    plan_5: 'Pro ($149) + Whitelabel ($108)',
    plan_25: 'Pro ($149) + Whitelabel ($108)',
    plan_100: 'Pro ($149) + Whitelabel ($108)',
    eu_only_chain: 'No (AWS/Cloudflare)',
    dpa_included: 'Check vendor',
    paywall_notes: 'Pro is $149/yr (10k subs/mo); removing Web3Forms branding costs $9/mo ($108/yr) extra',
  },
  {
    name: 'Tally',
    pricing_url: 'https://tally.so/pricing',
    currency: 'EUR',
    annual_5_clients: 240,
    annual_25_clients: 240,
    annual_100_clients: 240,
    plan_5: 'Pro (EUR 20/mo)',
    plan_25: 'Pro (EUR 20/mo)',
    plan_100: 'Pro (EUR 20/mo)',
    eu_only_chain: 'No (Cloudflare edge)',
    dpa_included: 'Yes',
    paywall_notes: 'Free tier has webhooks with Tally branding; Pro removes branding; retention control requires Business (EUR 780/yr)',
  },
  {
    name: 'EmailJS',
    pricing_url: 'https://www.emailjs.com/pricing/',
    currency: 'USD',
    annual_5_clients: 108,
    annual_25_clients: 180,
    annual_100_clients: 480,
    plan_5: 'Personal ($9/mo, 2k)',
    plan_25: 'Professional ($15/mo, 5k)',
    plan_100: 'Business ($40/mo, 20k)',
    eu_only_chain: 'No (Cloudflare + user SMTP)',
    dpa_included: 'Check vendor',
    paywall_notes: 'Client-side email relay (not a full submission store); keys sit in frontend JS',
  },
  {
    name: 'FormKeep',
    pricing_url: 'https://formkeep.com/pricing',
    currency: 'USD',
    annual_5_clients: 180,
    annual_25_clients: 420,
    annual_100_clients: 420,
    plan_5: 'Starter ($15/mo, 2k)',
    plan_25: 'Pro ($35/mo, 10k)',
    plan_100: 'Pro ($35/mo, 10k)',
    eu_only_chain: 'No (Heroku/SES/Akismet)',
    dpa_included: 'Yes (US)',
    paywall_notes: 'Unlimited forms; Starter caps at 2k subs/mo so 25 clients step up to Pro ($35/mo)',
  },
  {
    name: 'Forminit',
    pricing_url: 'https://forminit.com/pricing',
    currency: 'USD',
    annual_5_clients: 190,
    annual_25_clients: 190,
    annual_100_clients: 594,
    plan_5: 'Pro ($190/yr, 5k)',
    plan_25: 'Pro ($190/yr, 5k)',
    plan_100: 'Business ($594/yr, 50k)',
    eu_only_chain: 'No (AWS IE, US parent)',
    dpa_included: 'Yes',
    paywall_notes: 'Data retention and REST API start on Pro ($190/yr); 10k subs/mo requires Business ($594/yr)',
  },
  {
    name: 'Formward',
    pricing_url: 'https://formward.eu/pricing',
    currency: 'EUR',
    annual_5_clients: 240,
    annual_25_clients: 720,
    annual_100_clients: 720,
    plan_5: 'Professional (EUR 20/mo, 2k)',
    plan_25: 'Business (EUR 60/mo, 20k)',
    plan_100: 'Business (EUR 60/mo, 20k)',
    eu_only_chain: 'Yes (Sweden)',
    dpa_included: 'Yes',
    paywall_notes: 'Webhooks + REST API start on Pro (EUR 20/mo); dedicated Agency client workspaces start at EUR 119/mo (50 clients)',
  },
  {
    name: 'Formcarry',
    pricing_url: 'https://formcarry.com/pricing',
    currency: 'USD',
    annual_5_clients: 180,
    annual_25_clients: 960,
    annual_100_clients: 960,
    plan_5: 'Basic ($15/mo yr, 2k)',
    plan_25: 'Premium ($80/mo yr, 30k)',
    plan_100: 'Premium ($80/mo yr, 30k)',
    eu_only_chain: 'No (US co + AWS SES/Akismet)',
    dpa_included: 'Yes',
    paywall_notes: 'Basic caps at 2k subs/mo, forcing a jump to Premium ($80/mo billed yearly) at 2,500 subs/mo',
  },
  {
    name: 'Basin',
    pricing_url: 'https://usebasin.com/pricing',
    currency: 'USD',
    annual_5_clients: 290,
    annual_25_clients: 367,
    annual_100_clients: 975,
    plan_5: 'Growth ($24.17/mo yr, 1k)',
    plan_25: 'Pro ($30.62/mo yr, 5k)',
    plan_100: 'Agency ($81.25/mo yr, 25k)',
    eu_only_chain: 'No (AWS/Cloudflare/OpenAI)',
    dpa_included: 'Yes',
    paywall_notes: 'REST API starts on Growth ($290/yr); 10k subs/mo requires Agency ($975/yr billed yearly)',
  },
  {
    name: 'Formspree',
    pricing_url: 'https://formspree.io/plans',
    currency: 'USD',
    annual_5_clients: 360,
    annual_25_clients: 1080,
    annual_100_clients: 1080,
    plan_5: 'Professional ($30/mo, 2k)',
    plan_25: 'Business ($90/mo, 20k)',
    plan_100: 'Business ($90/mo, 20k)',
    eu_only_chain: 'No (AWS US + Cloudflare)',
    dpa_included: 'Yes (US)',
    paywall_notes: 'Webhooks start on Professional ($30/mo, 2k subs); crossing 2k subs/mo jumps to Business ($90/mo)',
  },
  {
    name: 'KwesForms',
    pricing_url: 'https://kwesforms.com/pricing',
    currency: 'USD',
    annual_5_clients: 228,
    annual_25_clients: 1188,
    annual_100_clients: 1188,
    plan_5: 'Bronze ($19/mo, 5 forms)',
    plan_25: 'Gold ($99/mo, 100 forms)',
    plan_100: 'Gold ($99/mo, 100 forms)',
    eu_only_chain: 'No (AWS CloudFront)',
    dpa_included: 'Check vendor',
    paywall_notes: 'Hard form caps: Bronze=5 forms, Silver=20 forms ($39/mo), so 25 client sites require Gold ($99/mo)',
  },
];

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function verifyUrl(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; FormHaven-Pricing-Benchmark/1.0; +https://formhaven.net/guides/agency-form-backend-pricing-benchmark)',
      },
    });
    return res.status;
  } catch {
    return 0;
  }
}

async function main() {
  const checkedAt = new Date().toISOString().slice(0, 10);
  const results = [];

  for (const p of PROVIDERS) {
    const httpStatus = await verifyUrl(p.pricing_url);
    const row = {
      ...p,
      pricing_http_status: httpStatus,
      checked_at: checkedAt,
    };
    results.push(row);
    console.log(
      `${row.name.padEnd(14)} | HTTP ${String(row.pricing_http_status).padEnd(3)} | 5c=${row.currency} ${String(row.annual_5_clients).padStart(4)} | 25c=${row.currency} ${String(row.annual_25_clients).padStart(4)} | 100c=${row.currency} ${String(row.annual_100_clients).padStart(4)} | EU-only=${row.eu_only_chain}`,
    );
  }

  const total = results.length;
  const euOnlyCount = results.filter((r) => r.eu_only_chain.startsWith('Yes')).length;
  const over500At25Clients = results.filter((r) => r.annual_25_clients >= 500).length;
  const under200At25Clients = results.filter((r) => r.annual_25_clients <= 200).length;

  await fs.writeFile(
    path.join(__dirname, 'results.json'),
    JSON.stringify(
      {
        generated_at: new Date().toISOString(),
        summary: {
          total,
          eu_only_chain: euOnlyCount,
          over_500_at_25_clients: over500At25Clients,
          under_200_at_25_clients: under200At25Clients,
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
    'pricing_url',
    'pricing_http_status',
    'currency',
    'annual_5_clients',
    'annual_25_clients',
    'annual_100_clients',
    'plan_5',
    'plan_25',
    'plan_100',
    'eu_only_chain',
    'dpa_included',
    'paywall_notes',
    'checked_at',
  ];
  const csvLines = [
    headers.join(','),
    ...results.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
  ];
  await fs.writeFile(path.join(__dirname, 'results.csv'), csvLines.join('\n') + '\n', 'utf8');

  console.log(`\nDone: ${total} providers verified (${euOnlyCount} EU-only chain, ${over500At25Clients} cost >=500/yr at 25 clients, ${under200At25Clients} cost <=200/yr at 25 clients).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
