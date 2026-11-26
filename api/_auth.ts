import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { pipeline, hashToObject, ID_RE } from './_redis.js';
import { verifySession } from './_sign.js';

const sha = (s: string) => createHash('sha256').update(s).digest();
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export const newCandidateId = () => 'MTM-' + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const newPin = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

export function hashPin(pin: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(pin, salt, 32).toString('hex') };
}

export function checkPin(pin: string, salt: string, hash: string): boolean {
  const a = scryptSync(pin, salt, 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface Candidate { id: string; name: string }

/** Verifies the bearer token and that the candidate still exists and is enabled. */
export async function requireCandidate(req: VercelRequest, res: VercelResponse): Promise<Candidate | null> {
  const header = req.headers.authorization;
  const s = typeof header === 'string' && header.startsWith('Bearer ') ? verifySession(header.slice(7)) : null;
  const id = s?.id ?? '';
  if (!s || !ID_RE.test(id)) {
    res.status(401).json({ error: 'Please sign in again' });
    return null;
  }
  const [row] = await pipeline([['HGETALL', `mtm:doc:${id}`]]);
  const doc = hashToObject(row);
  // A PIN reset or disable (epoch) ends every earlier session.
  if (!doc.name || doc.disabled === '1' || s.issuedAt < Number(doc.epoch || 0)) {
    res.status(401).json({ error: 'Account unavailable' });
    return null;
  }
  return { id, name: doc.name };
}

const ADMIN_MAX_FAILS = 10;

/** Constant-time password check; 10 wrong passwords from one IP lock admin access for 15 minutes. */
export async function requireAdmin(req: VercelRequest, res: VercelResponse): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    res.status(500).json({ error: 'Server not configured' });
    return false;
  }
  const fwd = req.headers['x-forwarded-for'];
  const ip = (typeof fwd === 'string' ? fwd.split(',')[0] : '').trim().slice(0, 64) || 'unknown';
  const key = `mtm:afail:${ip}`;
  const given = req.headers['x-admin-password'];
  if (typeof given === 'string' && timingSafeEqual(sha(given), sha(expected))) return true;
  const [fails] = await pipeline([['INCR', key], ['EXPIRE', key, 900]]);
  if ((fails as number) > ADMIN_MAX_FAILS) res.status(429).json({ error: 'Too many attempts. Try again later.' });
  else res.status(401).json({ error: 'Wrong password' });
  return false;
}