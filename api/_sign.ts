import { createHmac, timingSafeEqual } from 'node:crypto';

export interface CertPayload {
  i: string; // certificate id
  n: string; // doctor name
  d: string; // ISO issue date
}

function secret(): string {
  const s = process.env.CERT_SECRET;
  if (!s || s.length < 16) throw new Error('CERT_SECRET not configured');
  return s;
}

const b64 = (b: Buffer) => b.toString('base64url');

export function signCert(p: CertPayload): string {
  const body = b64(Buffer.from(JSON.stringify(p)));
  const sig = b64(createHmac('sha256', secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyCert(token: string): CertPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret()).update(body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return typeof p.i === 'string' && typeof p.n === 'string' && typeof p.d === 'string' ? p : null;
  } catch {
    return null;
  }
}
// Session tokens: { i: candidate id, e: expiry (ms epoch) }, HMAC-signed with the same secret.
export function signSession(i: string, ttlMs: number): string {
  const body = b64(Buffer.from(JSON.stringify({ i, e: Date.now() + ttlMs, t: Date.now() })));
  return `${body}.${b64(createHmac('sha256', secret()).update('s:' + body).digest())}`;
}

export function verifySession(token: string): { id: string; issuedAt: number } | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret()).update('s:' + body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return typeof p.i === 'string' && typeof p.e === 'number' && typeof p.t === 'number' && p.e > Date.now() ? { id: p.i, issuedAt: p.t } : null;
  } catch {
    return null;
  }
}
