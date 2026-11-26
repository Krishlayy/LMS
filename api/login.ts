import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline, hashToObject, ID_RE } from './_redis.js';
import { checkPin } from './_auth.js';
import { signSession } from './_sign.js';

const MAX_FAILS = 5;
const LOCK_SECONDS = 900;
const SESSION_MS = 12 * 3600 * 1000;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const id = typeof req.body?.id === 'string' ? req.body.id.trim().toUpperCase() : '';
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim().toUpperCase() : '';
  if (!ID_RE.test(id) || pin.length < 4 || pin.length > 32) return res.status(400).json({ error: 'Enter your ID and PIN' });
  try {
    const failKey = `mtm:fail:${id}`;
    const [fails] = await pipeline([['INCR', failKey], ['EXPIRE', failKey, LOCK_SECONDS]]);
    if ((fails as number) > MAX_FAILS) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    const [row] = await pipeline([['HGETALL', `mtm:doc:${id}`]]);
    const doc = hashToObject(row);
    const ok = !!doc.salt && !!doc.pinHash && doc.disabled !== '1' && checkPin(pin, doc.salt, doc.pinHash);
    if (!ok) return res.status(401).json({ error: 'ID or PIN is wrong' });
    await pipeline([['DEL', failKey]]);
    return res.status(200).json({ token: signSession(id, SESSION_MS), id, name: doc.name });
  } catch {
    return res.status(500).json({ error: 'Server unavailable' });
  }
}
