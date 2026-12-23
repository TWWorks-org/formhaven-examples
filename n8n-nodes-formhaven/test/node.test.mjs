import test from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';
import { createRequire } from 'node:module';

// Mock n8n-workflow so unit tests instantiate compiled nodes without host n8n runtime.
const originalLoad = Module._load;
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'n8n-workflow') {
    return {
      NodeConnectionTypes: { Main: 'main' },
      NodeOperationError: class NodeOperationError extends Error {},
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const require = createRequire(import.meta.url);
const { FormHaven } = require('../dist/nodes/FormHaven/FormHaven.node.js');
const { FormHavenTrigger } = require('../dist/nodes/FormHaven/FormHavenTrigger.node.js');
const { resolveFormId, normalizeBaseUrl } = require('../dist/nodes/FormHaven/helpers.js');

test('helpers resolveFormId and normalizeBaseUrl handle locator objects and strings', () => {
  assert.equal(resolveFormId({ mode: 'list', value: ' abc123 ' }), 'abc123');
  assert.equal(resolveFormId(' raw456 '), 'raw456');
  assert.equal(resolveFormId(null), '');
  assert.equal(normalizeBaseUrl({ baseUrl: 'https://formhaven.net///' }), 'https://formhaven.net');
  assert.equal(normalizeBaseUrl({}), 'https://formhaven.net');
});

test('FormHaven node exposes 4 resources, 17 operations, resourceLocator, and searchForms', () => {
  const node = new FormHaven();
  const props = node.description.properties;

  const resourceProp = props.find((p) => p.name === 'resource');
  assert.ok(resourceProp && Array.isArray(resourceProp.options));
  assert.deepEqual(
    resourceProp.options.map((o) => o.value).sort(),
    ['delivery', 'form', 'recipient', 'submission'],
  );

  const opProps = props.filter((p) => p.name === 'operation');
  const totalOps = opProps.reduce((sum, p) => sum + (Array.isArray(p.options) ? p.options.length : 0), 0);
  assert.equal(totalOps, 17);

  const locator = props.find((p) => p.name === 'formId');
  assert.equal(locator?.type, 'resourceLocator');
  assert.equal(typeof node.methods.listSearch.searchForms, 'function');
  assert.equal(node.description.usableAsTool, true);
});

test('FormHavenTrigger exposes resourceLocator and webhook lifecycle methods', () => {
  const trigger = new FormHavenTrigger();
  const locator = trigger.description.properties.find((p) => p.name === 'formId');
  assert.equal(locator?.type, 'resourceLocator');
  assert.equal(typeof trigger.methods.listSearch.searchForms, 'function');
  assert.equal(typeof trigger.webhookMethods.default.checkExists, 'function');
  assert.equal(typeof trigger.webhookMethods.default.create, 'function');
  assert.equal(typeof trigger.webhookMethods.default.delete, 'function');
});
