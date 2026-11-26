import type { VercelRequest, VercelResponse } from '@vercel/node';
import { signCert } from './_sign.js';
import { pipeline, hashToObject, certIdFor } from './_redis.js';
import { requireCandidate } from './_auth.js';
import { UNIT_IDS } from './_units.js';
import { passedTestIds, unitHasQuiz } from './_tests.js';

// Issues a certificate only if every quiz is passed and an explanation is on record for every unit.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const c = await requireCandidate(req, res);
    if (!c) return;
    const [info, refl] = await pipeline([['HGETALL', `mtm:doc:${c.id}`], ['HGETALL', `mtm:refl:${c.id}`]]);
    const doc = hashToObject(info);
    const done = hashToObject(refl);
    const passed = await passedTestIds(c.id);
    if (!UNIT_IDS.every(u => done[u] && (!unitHasQuiz(u) || passed.has(u)))) return res.status(403).json({ error: 'Training not complete' });
    if (doc.cert) return res.status(200).json({ token: doc.cert });
    const token = signCert({ i: certIdFor(c.id), n: c.name, d: new Date().toISOString() });
    await pipeline([['HSETNX', `mtm:doc:${c.id}`, 'cert', token]]);
    return res.status(200).json({ token });
  } catch {
    return res.status(500).json({ error: 'Server not configured' });
  }
}
