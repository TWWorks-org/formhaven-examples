#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  SUPPORTED_STACKS,
  defaultOutPath,
  detectStack,
  inferFormName,
  renderSnippet,
} from '../src/stacks.mjs';

const require = createRequire(import.meta.url);
const pkg = require('../package.json');

const DEFAULT_API_BASE = 'https://formhaven.net';

function printHelp() {
  console.log(`formhaven v${pkg.version} - 100% EU GDPR contact form backend CLI

Usage:
  npx formhaven init [options]           Reserve a form endpoint (no account needed)
  npx formhaven check <url> [options]    Audit a live contact form for EU/GDPR & DNS gaps
  npx formhaven status <id> --key <key>  Check whether the site owner activated the form
  npx formhaven privacy <id> --key <key> Fetch GDPR privacy-policy text (after activation)
  npx formhaven mcp                      Print Claude Code & Cursor MCP setup commands

Init options:
  --name <name>       Form name (default: inferred from project folder/package.json)
  --site <url>        Site URL (optional, e.g. https://example.eu)
  --stack <stack>     auto | astro | next | react | hugo | html (default: auto)
  --write             Write the generated component/snippet to disk
  --out <path>        Output file path (implies --write)
  --client <label>    Client label sent to FormHaven (default: formhaven-cli/${pkg.version})
  --json              Output machine-readable JSON (for AI coding agents)
  --api-base <url>    Override API base URL (default: https://formhaven.net)
  -h, --help          Show this help
  -v, --version       Show version

Check options:
  --markdown          Print copy-ready Markdown client audit report
  --json              Output machine-readable JSON

Privacy options:
  --key <setup_key>   Setup key or API key (or set FORMHAVEN_KEY env var)
  --lang <code>       en | nl | de | fr | es | it | pt | pl (default: en)
  --json              Output machine-readable JSON

Docs: https://formhaven.net/guides/form-backend-for-ai-agents
MCP:  https://formhaven.net/mcp`);
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      flags.help = true;
    } else if (arg === '-v' || arg === '--version') {
      flags.version = true;
    } else if (arg === '--write' || arg === '--json' || arg === '--markdown' || arg === '-y' || arg === '--yes') {
      flags[arg.replace(/^-+/, '')] = true;
    } else if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next === undefined || next.startsWith('-')) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i++;
        }
      }
    } else {
      positionals.push(arg);
    }
  }

  return { positionals, flags };
}

async function requestJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!res.ok) {
    const detail = json?.message || text || `HTTP ${res.status}`;
    const err = new Error(`FormHaven API ${res.status}: ${detail}`);
    err.status = res.status;
    err.body = json || text;
    throw err;
  }

  return json;
}

async function runInit(flags) {
  const cwd = process.cwd();
  const apiBase = (flags['api-base'] || process.env.FORMHAVEN_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
  const detectedStack = detectStack(cwd);
  const stack = (flags.stack && flags.stack !== 'auto') ? String(flags.stack).toLowerCase() : detectedStack;

  if (!SUPPORTED_STACKS.includes(stack)) {
    throw new Error(`Unsupported --stack "${stack}". Use one of: auto, ${SUPPORTED_STACKS.join(', ')}`);
  }

  const name = typeof flags.name === 'string' && flags.name.trim()
    ? flags.name.trim()
    : inferFormName(cwd);

  const clientLabel = typeof flags.client === 'string' && flags.client.trim()
    ? flags.client.trim()
    : `formhaven-cli/${pkg.version}`;

  const payload = {
    name,
    client: clientLabel,
  };
  if (typeof flags.site === 'string' && flags.site.trim()) {
    payload.site_url = flags.site.trim();
  }

  const res = await requestJson(`${apiBase}/api/v1/start`, {
    method: 'POST',
    headers: { 'X-FormHaven-Client': clientLabel },
    body: JSON.stringify(payload),
  });

  const data = res?.data || {};
  const snippet = renderSnippet(stack, data.endpoint);

  let writtenPath = null;
  if (flags.write || flags.out) {
    const relTarget = typeof flags.out === 'string' && flags.out.trim()
      ? flags.out.trim()
      : defaultOutPath(stack, cwd);
    const absTarget = path.resolve(cwd, relTarget);
    fs.mkdirSync(path.dirname(absTarget), { recursive: true });
    fs.writeFileSync(absTarget, snippet, 'utf8');
    writtenPath = relTarget;
  }

  if (flags.json) {
    console.log(JSON.stringify({
      ok: true,
      stack,
      id: data.id,
      endpoint: data.endpoint,
      status: data.status,
      claim_url: data.claim_url,
      setup_key: data.setup_key,
      expires_at: data.expires_at,
      written_path: writtenPath,
      snippet,
      next: res?.next,
    }, null, 2));
    return;
  }

  console.log(`\nFormHaven EU form reserved (${stack})\n`);
  console.log(`  Endpoint:   ${data.endpoint}`);
  console.log(`  Form ID:    ${data.id}`);
  console.log(`  Activate:   ${data.claim_url}`);
  console.log(`  Setup key:  ${data.setup_key}`);
  console.log(`  Expires:    ${data.expires_at}`);
  if (writtenPath) {
    console.log(`  Written to: ${writtenPath}`);
  }
  console.log('\nNext steps:');
  console.log(`  1. Open the Activate link above (14-day trial, no card) and press Activate.`);
  console.log(`  2. Check activation:  npx formhaven status ${data.id} --key ${data.setup_key}`);
  console.log(`  3. Get privacy text:  npx formhaven privacy ${data.id} --key ${data.setup_key} --lang en`);
  if (!writtenPath) {
    console.log(`\n--- ${stack} snippet (pass --write to save to ${defaultOutPath(stack, cwd)}) ---\n`);
    console.log(snippet);
  }
}

async function runCheck(positionals, flags) {
  const targetUrl = (positionals[1] || '').trim();
  if (!targetUrl) {
    throw new Error('Usage: npx formhaven check <url> [--markdown] [--json]');
  }

  const apiBase = (flags['api-base'] || process.env.FORMHAVEN_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
  const res = await requestJson(`${apiBase}/api/v1/check?url=${encodeURIComponent(targetUrl)}`, {
    method: 'GET',
    headers: { 'X-FormHaven-Client': `formhaven-cli/${pkg.version}` },
  });

  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  if (flags.markdown) {
    console.log(res?.markdown_report || JSON.stringify(res, null, 2));
    return;
  }

  const d = res?.data || {};
  const v = (d.verdict && typeof d.verdict === 'object') ? d.verdict : {};
  const grade = v.grade || d.grade;
  const headline = v.headline || v.title || (typeof d.verdict === 'string' ? d.verdict : '');
  const summary = v.summary || d.summary || '';
  const backends = Array.isArray(d.backends) ? d.backends.map((b) => `${b.label} (${b.region})`).join(', ') : '';

  console.log(`\nFormHaven EU Form & Delivery Audit\n`);
  console.log(`  URL:       ${d.url || targetUrl}`);
  if (grade) console.log(`  Grade:     ${grade}`);
  if (headline) console.log(`  Verdict:   ${headline}`);
  if (backends) console.log(`  Backends:  ${backends}`);
  if (summary) console.log(`  Summary:   ${summary}`);
  if (res?.markdown_report) {
    console.log('\nPass --markdown for the copy-ready client audit report, or --json for structured data.');
  }
  console.log(`Next: npx formhaven init --site ${d.url || targetUrl}`);
}

async function runStatus(positionals, flags) {
  const id = positionals[1];
  const key = flags.key || process.env.FORMHAVEN_KEY;
  if (!id || !key) {
    throw new Error('Usage: npx formhaven status <id> --key <setup_key>');
  }

  const apiBase = (flags['api-base'] || process.env.FORMHAVEN_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
  const res = await requestJson(`${apiBase}/api/v1/start/${encodeURIComponent(id)}`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${key}` },
  });

  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const d = res?.data || {};
  console.log(`Form ID:  ${d.id}`);
  console.log(`Endpoint: ${d.endpoint}`);
  console.log(`Status:   ${d.status}`);
  if (d.setup_key_expires_at) {
    console.log(`Key exp:  ${d.setup_key_expires_at}`);
  }
}

async function runPrivacy(positionals, flags) {
  const id = positionals[1];
  const key = flags.key || process.env.FORMHAVEN_KEY;
  const lang = typeof flags.lang === 'string' && flags.lang.trim() ? flags.lang.trim().toLowerCase() : 'en';
  if (!id || !key) {
    throw new Error('Usage: npx formhaven privacy <id> --key <setup_key> [--lang en]');
  }

  const apiBase = (flags['api-base'] || process.env.FORMHAVEN_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, '');
  const res = await requestJson(
    `${apiBase}/api/v1/forms/${encodeURIComponent(id)}/privacy-text?lang=${encodeURIComponent(lang)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${key}` },
    }
  );

  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
    return;
  }

  const d = res?.data || res || {};
  if (d.heading || d.paragraph) {
    if (d.heading) console.log(`${d.heading}\n`);
    if (d.paragraph) console.log(`${d.paragraph}\n`);
    if (d.form_notice_html) console.log(`Form notice HTML:\n${d.form_notice_html}`);
    return;
  }
  console.log(JSON.stringify(res, null, 2));
}

function runMcp(flags) {
  const output = {
    mcp_url: 'https://formhaven.net/mcp',
    claude_code: 'claude mcp add --transport http formhaven https://formhaven.net/mcp',
    cursor_mcp_json: {
      mcpServers: {
        formhaven: {
          url: 'https://formhaven.net/mcp',
        },
      },
    },
    docs: 'https://formhaven.net/guides/form-backend-for-ai-agents',
  };

  if (flags.json) {
    console.log(JSON.stringify(output, null, 2));
    return;
  }

  console.log('FormHaven Remote MCP Server (OAuth 2.1 + DCR or Bearer setup key)\n');
  console.log('Claude Code:');
  console.log(`  ${output.claude_code}\n`);
  console.log('Cursor (.cursor/mcp.json):');
  console.log(JSON.stringify(output.cursor_mcp_json, null, 2));
  console.log(`\nDocs: ${output.docs}`);
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));

  if (flags.version) {
    console.log(pkg.version);
    return;
  }

  const command = positionals[0] || 'init';
  if (flags.help || command === 'help') {
    printHelp();
    return;
  }

  if (command === 'init') {
    await runInit(flags);
  } else if (command === 'check') {
    await runCheck(positionals, flags);
  } else if (command === 'status') {
    await runStatus(positionals, flags);
  } else if (command === 'privacy') {
    await runPrivacy(positionals, flags);
  } else if (command === 'mcp') {
    runMcp(flags);
  } else {
    throw new Error(`Unknown command "${command}". Run "npx formhaven --help" for usage.`);
  }
}

main().catch((err) => {
  console.error(err.message || String(err));
  process.exit(1);
});
