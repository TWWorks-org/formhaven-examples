import crypto from 'node:crypto';

export interface SignatureVerifyResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies FormHaven's `FormHaven-Signature` header:
 * `t=<unix timestamp>,v1=<hex HMAC-SHA256 of "<t>.<rawBody>">`
 */
export function verifyFormHavenSignature(
  headerValue: string | undefined,
  rawBody: string,
  secret: string,
  maxAgeSeconds = 300,
  nowUnixSeconds = Math.floor(Date.now() / 1000),
): SignatureVerifyResult {
  if (!headerValue) {
    return { valid: false, reason: 'Missing FormHaven-Signature header.' };
  }

  const parts = Object.fromEntries(
    headerValue
      .split(',')
      .map((part) => part.trim().split('='))
      .filter(([k, v]) => Boolean(k) && Boolean(v)),
  );

  const timestamp = Number(parts.t);
  const signatureHex = parts.v1;

  if (!Number.isFinite(timestamp) || !signatureHex) {
    return { valid: false, reason: 'Malformed FormHaven-Signature header.' };
  }

  if (maxAgeSeconds > 0 && Math.abs(nowUnixSeconds - timestamp) > maxAgeSeconds) {
    return { valid: false, reason: 'Webhook signature timestamp outside allowed window.' };
  }

  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');

  const sigBuf = Buffer.from(signatureHex, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: 'Invalid FormHaven-Signature HMAC.' };
  }

  return { valid: true };
}
