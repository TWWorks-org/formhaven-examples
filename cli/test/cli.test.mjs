import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN = path.resolve(__dirname, '../bin/formhaven.mjs');

function startMockServer() {
  return new Promise((resolve) => {
    const requests = [];
    const server = http.createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        requests.push({ method: req.method, url: req.url, headers: req.headers, body });
        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'GET' && req.url.startsWith('/api/v1/check?url=')) {
          res.statusCode = 200;
          res.end(JSON.stringify({
            data: {
              url: 'https://agency.nl/contact',
              apex_domain: 'agency.nl',
              http_status: 200,
              verdict: { status: 'us_processor', title: 'US-based form or captcha processor detected' },
            },
            markdown_report: '## Contact Form & Email Delivery Check: agency.nl\n\n- **Verdict:** US-based form or captcha processor detected',
            next: 'To replace a flagged form with a 100% EU endpoint without an account, POST https://formhaven.net/api/v1/start.',
          }));
          return;
        }

        if (req.method === 'POST' && req.url === '/api/v1/start') {
          const parsed = JSON.parse(body || '{}');
          if (parsed.name === 'FAIL') {
            res.statusCode = 422;
            res.end(JSON.stringify({ message: 'The name field is invalid.' }));
            return;
          }
          res.statusCode = 201;
          res.end(JSON.stringify({
            data: {
              id: 'abc123def4567890',
              endpoint: 'https://formhaven.net/f/abc123def4567890',
              status: 'waiting_for_owner',
              claim_url: 'https://formhaven.net/claim/testtoken',
              setup_key: 'fhs_testsetupkey123',
              expires_at: '2026-12-27T12:00:00Z',
            },
            next: 'Open claim_url and press Activate.',
          }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/v1/start/abc123def4567890') {
          res.statusCode = 200;
          res.end(JSON.stringify({
            data: {
              id: 'abc123def4567890',
              endpoint: 'https://formhaven.net/f/abc123def4567890',
              status: 'active',
              setup_key_expires_at: '2027-01-03T12:00:00Z',
            },
          }));
          return;
        }

        if (req.method === 'GET' && req.url === '/api/v1/forms/abc123def4567890/privacy-text?lang=de') {
          res.statusCode = 200;
          res.end(JSON.stringify({
            data: {
              heading: 'Kontaktformular',
              paragraph: 'Formularnachrichten werden ueber FormHaven (Deutschland) verarbeitet.',
              form_notice_html: '<p>Ihre Angaben werden ueber FormHaven verarbeitet.</p>',
            },
          }));
          return;
        }

        res.statusCode = 404;
        res.end(JSON.stringify({ message: 'Not found' }));
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}`, requests });
    });
  });
}

test('init auto-detects Astro, calls POST /api/v1/start, writes component, and outputs JSON', async () => {
  const { server, baseUrl, requests } = await startMockServer();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fh-cli-astro-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'astro.config.mjs'), 'export default {};\n');
    fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'acme-agency' }));

    const { stdout } = await execFileAsync(process.execPath, [
      BIN, 'init', '--write', '--json', '--site', 'https://acme.eu', '--api-base', baseUrl,
    ], { cwd: tmpDir, encoding: 'utf8' });

    const parsed = JSON.parse(stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.stack, 'astro');
    assert.equal(parsed.id, 'abc123def4567890');
    assert.equal(parsed.written_path, 'src/components/ContactForm.astro');

    const written = fs.readFileSync(path.join(tmpDir, 'src/components/ContactForm.astro'), 'utf8');
    assert.match(written, /https:\/\/formhaven\.net\/f\/abc123def4567890/);
    assert.match(written, /_gotcha/);

    assert.equal(requests.length, 1);
    const reqBody = JSON.parse(requests[0].body);
    assert.equal(reqBody.name, 'acme agency contact form');
    assert.equal(reqBody.site_url, 'https://acme.eu');
    assert.equal(reqBody.client, 'cli');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('status and privacy commands send Bearer header and print response', async () => {
  const { server, baseUrl, requests } = await startMockServer();
  try {
    const statusRes = await execFileAsync(process.execPath, [
      BIN, 'status', 'abc123def4567890', '--key', 'fhs_testsetupkey123', '--api-base', baseUrl,
    ], { encoding: 'utf8' });
    assert.match(statusRes.stdout, /Status:\s+active/);

    const privacyRes = await execFileAsync(process.execPath, [
      BIN, 'privacy', 'abc123def4567890', '--key', 'fhs_testsetupkey123', '--lang', 'de', '--api-base', baseUrl,
    ], { encoding: 'utf8' });
    assert.match(privacyRes.stdout, /Kontaktformular/);
    assert.match(privacyRes.stdout, /FormHaven \(Deutschland\)/);
    assert.equal(requests[0].headers.authorization, 'Bearer fhs_testsetupkey123');
    assert.equal(requests[1].headers.authorization, 'Bearer fhs_testsetupkey123');
  } finally {
    server.close();
  }
});

test('check command prints Markdown client audit and supports --json', async () => {
  const { server, baseUrl } = await startMockServer();
  try {
    const mdRes = await execFileAsync(process.execPath, [
      BIN, 'check', 'https://agency.nl/contact', '--api-base', baseUrl,
    ], { encoding: 'utf8' });
    assert.match(mdRes.stdout, /## Contact Form & Email Delivery Check: agency\.nl/);

    const jsonRes = await execFileAsync(process.execPath, [
      BIN, 'check', 'https://agency.nl/contact', '--json', '--api-base', baseUrl,
    ], { encoding: 'utf8' });
    const parsed = JSON.parse(jsonRes.stdout);
    assert.equal(parsed.data.verdict.status, 'us_processor');
    assert.match(parsed.markdown_report, /agency\.nl/);
  } finally {
    server.close();
  }
});

test('mcp command outputs Claude Code and Cursor config', async () => {
  const { stdout } = await execFileAsync(process.execPath, [BIN, 'mcp', '--json'], { encoding: 'utf8' });
  const parsed = JSON.parse(stdout);
  assert.equal(parsed.mcp_url, 'https://formhaven.net/mcp');
  assert.match(parsed.claude_code, /claude mcp add --transport http formhaven/);
});

test('API 422 surfaces raw server error message and exits non-zero', async () => {
  const { server, baseUrl } = await startMockServer();
  try {
    await assert.rejects(
      execFileAsync(process.execPath, [
        BIN, 'init', '--name', 'FAIL', '--api-base', baseUrl,
      ], { encoding: 'utf8' }),
      (err) => {
        assert.match(String(err.stderr), /FormHaven API 422: The name field is invalid\./);
        return true;
      }
    );
  } finally {
    server.close();
  }
});
