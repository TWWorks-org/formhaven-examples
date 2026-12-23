import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import formhaven from '../src/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('package.json satisfies astro.build/integrations and astro add metadata', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.keywords.includes('astro-integration'), 'missing astro-integration keyword');
  assert.ok(pkg.keywords.includes('utility'), 'missing category keyword so Astro does not mark uncategorized');
  assert.ok(pkg.peerDependencies?.astro, 'missing astro peerDependency');
  assert.ok(pkg.homepage.startsWith('https://'), 'homepage must start with https://');
  assert.equal(pkg.type, 'module');
});

test('default export returns a valid AstroIntegration and wires virtual config', () => {
  const integration = formhaven({ endpoint: 'https://formhaven.net/f/demo1234', injectBotCheck: true });
  assert.equal(integration.name, '@formhaven/astro');
  assert.equal(typeof integration.hooks['astro:config:setup'], 'function');

  let updatedConfig = null;
  const injectedScripts = [];
  const logs = [];

  integration.hooks['astro:config:setup']({
    updateConfig: (cfg) => { updatedConfig = cfg; },
    injectScript: (stage, content) => { injectedScripts.push({ stage, content }); },
    logger: { info: (msg) => logs.push(msg) },
  });

  assert.ok(updatedConfig?.vite?.plugins?.length === 1);
  const plugin = updatedConfig.vite.plugins[0];
  assert.equal(plugin.resolveId('virtual:formhaven/config'), '\0virtual:formhaven/config');
  const virtualSource = plugin.load('\0virtual:formhaven/config');
  assert.match(virtualSource, /https:\/\/formhaven\.net\/f\/demo1234/);
  assert.equal(injectedScripts.length, 1);
  assert.match(injectedScripts[0].content, /https:\/\/formhaven\.net\/bot-check\.js/);
  assert.equal(logs.length, 0);
});

test('Form.astro includes _gotcha honeypot, slot support, and EU bot-check script', () => {
  const astro = fs.readFileSync(path.join(root, 'src/Form.astro'), 'utf8');
  assert.match(astro, /name="_gotcha"/);
  assert.match(astro, /<slot \/>/);
  assert.match(astro, /https:\/\/formhaven\.net\/bot-check\.js/);
  assert.match(astro, /PUBLIC_FORMHAVEN_ENDPOINT/);
});
