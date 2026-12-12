#!/usr/bin/env node
/**
 * Reproducible Developer SaaS MCP & Agent-Readiness Audit
 *
 * Probes 30 developer SaaS tools (form backends, email APIs, static hosts,
 * and developer infrastructure/analytics) across 6 machine-checkable signals:
 *   1. /llms.txt (HTTP 200 plain text / markdown, not an HTML fallback)
 *   2. Remote MCP endpoint or OAuth Protected Resource metadata (RFC 9728)
 *   3. OAuth 2.0 Authorization Server metadata with RFC 7591 DCR (registration_endpoint)
 *   4. Machine-readable OpenAPI spec at standard paths
 *   5. Real HTTP 404 with JSON body on unmatched API paths
 *   6. Markdown content negotiation (Accept: text/markdown on homepage)
 *
 * Usage: node audit.mjs
 * Requires: Node.js 18+ (zero external dependencies)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TOOLS = [
  // Form backends (8)
  { name: 'FormHaven', category: 'Form backend', web: 'https://formhaven.net', api: 'https://formhaven.net/api/v1', mcp: 'https://formhaven.net/mcp' },
  { name: 'Formspree', category: 'Form backend', web: 'https://formspree.io', api: 'https://formspree.io/api/0', mcp: 'https://mcp.formspree.io' },
  { name: 'Formspark', category: 'Form backend', web: 'https://formspark.io', api: 'https://api.formspark.io', mcp: 'https://formspark.io/mcp' },
  { name: 'Web3Forms', category: 'Form backend', web: 'https://web3forms.com', api: 'https://api.web3forms.com', mcp: 'https://web3forms.com/mcp' },
  { name: 'Basin', category: 'Form backend', web: 'https://usebasin.com', api: 'https://usebasin.com/api/v1', mcp: 'https://usebasin.com/mcp' },
  { name: 'Forminit', category: 'Form backend', web: 'https://forminit.com', api: 'https://api.forminit.com', mcp: 'https://mcp.forminit.com' },
  { name: 'Tally', category: 'Form backend', web: 'https://tally.so', api: 'https://api.tally.so', mcp: 'https://mcp.tally.so' },
  { name: 'Formcarry', category: 'Form backend', web: 'https://formcarry.com', api: 'https://formcarry.com/api', mcp: 'https://formcarry.com/mcp' },

  // Email APIs (6)
  { name: 'Resend', category: 'Email API', web: 'https://resend.com', api: 'https://api.resend.com', mcp: 'https://mcp.resend.com' },
  { name: 'Postmark', category: 'Email API', web: 'https://postmarkapp.com', api: 'https://api.postmarkapp.com', mcp: 'https://postmarkapp.com/mcp' },
  { name: 'Brevo', category: 'Email API', web: 'https://www.brevo.com', api: 'https://api.brevo.com/v3', mcp: 'https://mcp.brevo.com' },
  { name: 'Mailgun', category: 'Email API', web: 'https://www.mailgun.com', api: 'https://api.mailgun.net/v3', mcp: 'https://mcp.mailgun.com' },
  { name: 'Loops', category: 'Email API', web: 'https://loops.so', api: 'https://app.loops.so/api/v1', mcp: 'https://loops.so/mcp' },
  { name: 'Buttondown', category: 'Email API', web: 'https://buttondown.com', api: 'https://api.buttondown.com/v1', mcp: 'https://buttondown.com/mcp' },

  // Static hosts & edge platforms (6)
  { name: 'Cloudflare', category: 'Static / Edge', web: 'https://developers.cloudflare.com', api: 'https://api.cloudflare.com/client/v4', mcp: 'https://docs.mcp.cloudflare.com/mcp' },
  { name: 'Vercel', category: 'Static / Edge', web: 'https://vercel.com', api: 'https://api.vercel.com', mcp: 'https://mcp.vercel.com' },
  { name: 'Netlify', category: 'Static / Edge', web: 'https://docs.netlify.com', api: 'https://api.netlify.com/api/v1', mcp: 'https://mcp.netlify.com' },
  { name: 'Render', category: 'Static / Edge', web: 'https://render.com', api: 'https://api.render.com/v1', mcp: 'https://mcp.render.com/mcp' },
  { name: 'Fly.io', category: 'Static / Edge', web: 'https://fly.io', api: 'https://api.machines.dev/v1', mcp: 'https://fly.io/mcp' },
  { name: 'Bunny.net', category: 'Static / Edge', web: 'https://docs.bunny.net', api: 'https://api.bunny.net', mcp: 'https://bunny.net/mcp' },

  // Developer infra, payments & analytics (10)
  { name: 'Stripe', category: 'Dev Infra', web: 'https://docs.stripe.com', api: 'https://api.stripe.com/v1', mcp: 'https://mcp.stripe.com' },
  { name: 'Supabase', category: 'Dev Infra', web: 'https://supabase.com', api: 'https://api.supabase.com/v1', mcp: 'https://mcp.supabase.com/mcp' },
  { name: 'Neon', category: 'Dev Infra', web: 'https://neon.tech', api: 'https://console.neon.tech/api/v2', mcp: 'https://mcp.neon.tech/mcp' },
  { name: 'Linear', category: 'Dev Infra', web: 'https://linear.app', api: 'https://api.linear.app', mcp: 'https://mcp.linear.app/mcp' },
  { name: 'Sentry', category: 'Dev Infra', web: 'https://docs.sentry.io', api: 'https://sentry.io/api/0', mcp: 'https://mcp.sentry.dev/mcp' },
  { name: 'Plausible', category: 'Analytics', web: 'https://plausible.io', api: 'https://plausible.io/api/v1', mcp: 'https://plausible.io/mcp' },
  { name: 'PostHog', category: 'Analytics', web: 'https://posthog.com', api: 'https://us.posthog.com/api', mcp: 'https://mcp.posthog.com/mcp' },
  { name: 'Mintlify', category: 'Dev Infra', web: 'https://mintlify.com', api: 'https://api.mintlify.com', mcp: 'https://mintlify.com/docs/mcp' },
  { name: 'Turso', category: 'Dev Infra', web: 'https://docs.turso.tech', api: 'https://api.turso.tech/v1', mcp: 'https://turso.tech/mcp' },
  { name: 'Clerk', category: 'Dev Infra', web: 'https://clerk.com', api: 'https://api.clerk.com/v1', mcp: 'https://clerk.com/mcp' },
];

const UA = 'FormHaven-Agent-Readiness-Audit/1.0 (+https://formhaven.net/guides/dev-saas-mcp-agent-readiness-audit)';

async function safeFetch(url, opts = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      ...opts,
      headers: {
        'User-Agent': UA,
        ...(opts.headers || {}),
      },
    });
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const text = await res.text();
    return { ok: res.ok, status: res.status, ct, text, headers: res.headers };
  } catch (err) {
    return { ok: false, status: 0, ct: '', text: '', headers: new Headers(), error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function looksLikeHtml(ct, text) {
  if (ct.includes('text/html')) return true;
  const trimmed = text.trimStart().slice(0, 200).toLowerCase();
  return trimmed.startsWith('<!doctype html') || trimmed.startsWith('<html');
}

async function checkLlmsTxt(webBase) {
  const res = await safeFetch(`${webBase.replace(/\/$/, '')}/llms.txt`);
  if (res.status === 200 && res.text.trim().length > 40 && !looksLikeHtml(res.ct, res.text)) {
    return { pass: true, detail: `HTTP 200 (${res.text.length} chars)` };
  }
  return { pass: false, detail: `HTTP ${res.status}` };
}

async function checkRemoteMcpAndOauth(webBase, mcpUrl) {
  const mcpOrigin = new URL(mcpUrl).origin;
  const webOrigin = new URL(webBase).origin;

  let mcpPass = false;
  let mcpDetail = 'none';
  let oauthDcrPass = false;
  let oauthDetail = 'none';

  // 1. Check RFC 9728 OAuth Protected Resource metadata on MCP origin and web origin
  const prCandidates = Array.from(new Set([
    `${mcpOrigin}/.well-known/oauth-protected-resource`,
    `${webOrigin}/.well-known/oauth-protected-resource`,
  ]));

  let authServerOrigin = mcpOrigin;
  for (const url of prCandidates) {
    const res = await safeFetch(url, { headers: { Accept: 'application/json' } });
    if (res.status === 200 && res.ct.includes('json')) {
      try {
        const json = JSON.parse(res.text);
        if (json.resource || json.authorization_servers) {
          mcpPass = true;
          mcpDetail = 'RFC 9728 metadata';
          if (Array.isArray(json.authorization_servers) && json.authorization_servers[0]) {
            authServerOrigin = String(json.authorization_servers[0]).replace(/\/$/, '');
          }
          break;
        }
      } catch {
        // ignore invalid JSON
      }
    }
  }

  // 2. If not yet proven via RFC 9728, send a Streamable HTTP MCP initialize POST or GET
  if (!mcpPass) {
    const res = await safeFetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'audit', version: '1.0' },
        },
      }),
    });
    const wwwAuth = (res.headers.get('www-authenticate') || '').toLowerCase();
    if (
      (res.status === 200 && (res.ct.includes('json') || res.ct.includes('event-stream')) && res.text.includes('jsonrpc')) ||
      (res.status === 401 && (wwwAuth.includes('bearer') || wwwAuth.includes('resource_metadata'))) ||
      (res.status === 405 && !looksLikeHtml(res.ct, res.text))
    ) {
      mcpPass = true;
      mcpDetail = `HTTP ${res.status} (${wwwAuth ? 'Bearer/OAuth' : 'JSON-RPC'})`;
    }
  }

  // 3. Check RFC 8414 OAuth Authorization Server metadata + RFC 7591 registration_endpoint
  const asCandidates = Array.from(new Set([
    `${authServerOrigin}/.well-known/oauth-authorization-server`,
    `${mcpOrigin}/.well-known/oauth-authorization-server`,
    `${webOrigin}/.well-known/oauth-authorization-server`,
  ]));

  for (const url of asCandidates) {
    const res = await safeFetch(url, { headers: { Accept: 'application/json' } });
    if (res.status === 200 && res.ct.includes('json')) {
      try {
        const json = JSON.parse(res.text);
        if (json.registration_endpoint) {
          oauthDcrPass = true;
          oauthDetail = 'DCR supported';
          break;
        } else if (json.authorization_endpoint) {
          oauthDetail = 'OAuth (no DCR)';
        }
      } catch {
        // ignore
      }
    }
  }

  return { mcpPass, mcpDetail, oauthDcrPass, oauthDetail };
}

async function checkOpenApi(webBase, apiBase) {
  const webOrigin = new URL(webBase).origin;
  const apiOrigin = new URL(apiBase).origin;
  const candidates = Array.from(new Set([
    `${webOrigin}/openapi.json`,
    `${webOrigin}/openapi.yaml`,
    `${webOrigin}/api/openapi.json`,
    `${apiOrigin}/openapi.json`,
    `${apiOrigin}/v1/openapi.json`,
  ]));

  for (const url of candidates) {
    const res = await safeFetch(url, { headers: { Accept: 'application/json, application/yaml, text/yaml' } });
    if (res.status === 200 && !looksLikeHtml(res.ct, res.text)) {
      const sample = res.text.slice(0, 600);
      if (/"openapi"\s*:|^openapi\s*:/m.test(sample) || /"swagger"\s*:|^swagger\s*:/m.test(sample)) {
        return { pass: true, detail: new URL(url).pathname };
      }
    }
  }
  return { pass: false, detail: 'none at standard paths' };
}

async function checkJsonApi404(apiBase) {
  const probeUrl = `${apiBase.replace(/\/$/, '')}/__agent_readiness_nonexistent_check__`;
  const res = await safeFetch(probeUrl, { headers: { Accept: 'application/json' } });
  const isJson = res.ct.includes('json') || res.text.trimStart().startsWith('{');
  if (res.status === 404 && isJson) {
    return { pass: true, detail: 'HTTP 404 JSON' };
  }
  return { pass: false, detail: `HTTP ${res.status} (${res.ct.split(';')[0] || 'no-ct'})` };
}

async function checkMarkdownNegotiation(webBase) {
  const res = await safeFetch(`${webBase.replace(/\/$/, '')}/`, {
    headers: { Accept: 'text/markdown' },
  });
  if (res.status === 200 && res.ct.includes('text/markdown')) {
    return { pass: true, detail: 'text/markdown' };
  }
  return { pass: false, detail: res.ct.split(';')[0] || `HTTP ${res.status}` };
}

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function auditTool(tool) {
  const checkedAt = new Date().toISOString().slice(0, 10);
  const [llms, mcpOauth, openapi, api404, md] = await Promise.all([
    checkLlmsTxt(tool.web),
    checkRemoteMcpAndOauth(tool.web, tool.mcp),
    checkOpenApi(tool.web, tool.api),
    checkJsonApi404(tool.api),
    checkMarkdownNegotiation(tool.web),
  ]);

  const score =
    (llms.pass ? 1 : 0) +
    (mcpOauth.mcpPass ? 1 : 0) +
    (mcpOauth.oauthDcrPass ? 1 : 0) +
    (openapi.pass ? 1 : 0) +
    (api404.pass ? 1 : 0) +
    (md.pass ? 1 : 0);

  return {
    name: tool.name,
    category: tool.category,
    web_url: tool.web,
    api_base: tool.api,
    mcp_url: tool.mcp,
    llms_txt: llms.pass ? 'Yes' : 'No',
    remote_mcp: mcpOauth.mcpPass ? 'Yes' : 'No',
    oauth_dcr: mcpOauth.oauthDcrPass ? 'Yes' : 'No',
    openapi_spec: openapi.pass ? 'Yes' : 'No',
    json_api_404: api404.pass ? 'Yes' : 'No',
    markdown_negotiation: md.pass ? 'Yes' : 'No',
    score,
    checked_at: checkedAt,
  };
}

async function main() {
  const results = [];
  // Run in small batches of 5 to be polite to target servers
  for (let i = 0; i < TOOLS.length; i += 5) {
    const batch = TOOLS.slice(i, i + 5);
    const batchResults = await Promise.all(batch.map(auditTool));
    for (const row of batchResults) {
      results.push(row);
      console.log(
        `${row.name.padEnd(14)} | ${row.score}/6 | llms=${row.llms_txt} mcp=${row.remote_mcp} dcr=${row.oauth_dcr} oapi=${row.openapi_spec} 404=${row.json_api_404} md=${row.markdown_negotiation}`,
      );
    }
  }

  // Sort by score descending, then alphabetically
  results.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  const total = results.length;
  const countYes = (key) => results.filter((r) => r[key] === 'Yes').length;
  const summary = {
    total,
    llms_txt: countYes('llms_txt'),
    remote_mcp: countYes('remote_mcp'),
    oauth_dcr: countYes('oauth_dcr'),
    openapi_spec: countYes('openapi_spec'),
    json_api_404: countYes('json_api_404'),
    markdown_negotiation: countYes('markdown_negotiation'),
    scoring_4_or_more: results.filter((r) => r.score >= 4).length,
    scoring_0_or_1: results.filter((r) => r.score <= 1).length,
  };

  await fs.writeFile(
    path.join(__dirname, 'results.json'),
    JSON.stringify({ generated_at: new Date().toISOString(), summary, results }, null, 2) + '\n',
    'utf8',
  );

  const headers = [
    'name',
    'category',
    'web_url',
    'api_base',
    'mcp_url',
    'llms_txt',
    'remote_mcp',
    'oauth_dcr',
    'openapi_spec',
    'json_api_404',
    'markdown_negotiation',
    'score',
    'checked_at',
  ];
  const csvLines = [
    headers.join(','),
    ...results.map((r) => headers.map((h) => csvEscape(r[h])).join(',')),
  ];
  await fs.writeFile(path.join(__dirname, 'results.csv'), csvLines.join('\n') + '\n', 'utf8');

  console.log('\nSummary:', JSON.stringify(summary));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
