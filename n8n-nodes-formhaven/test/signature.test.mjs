import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { verifyFormHavenSignature } from '../dist/nodes/FormHaven/signature.js';

const SECRET = 'whsec_test_secret_123';
const BODY = JSON.stringify({ event: 'submission.created', id: 'sub_1' });

function sign(ts, body, secret = SECRET) {
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

test('accepts valid FormHaven-Signature header within window', () => {
  const now = 1766250000;
  const header = sign(now - 10, BODY);
  const res = verifyFormHavenSignature(header, BODY, SECRET, 300, now);
  assert.equal(res.valid, true);
});

test('rejects tampered body', () => {
  const now = 1766250000;
  const header = sign(now, BODY);
  const res = verifyFormHavenSignature(header, `${BODY} `, SECRET, 300, now);
  assert.equal(res.valid, false);
});

test('rejects expired timestamp outside replay window', () => {
  const now = 1766250000;
  const header = sign(now - 600, BODY);
  const res = verifyFormHavenSignature(header, BODY, SECRET, 300, now);
  assert.equal(res.valid, false);
});

test('rejects missing header', () => {
  const res = verifyFormHavenSignature(undefined, BODY, SECRET);
  assert.equal(res.valid, false);
});
