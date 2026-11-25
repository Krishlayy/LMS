import type { VercelRequest, VercelResponse } from '@vercel/node';
import { signCert } from './_sign.js';
import { pipeline, hashToObject, ID_RE, certIdFor } from './_redis.js';
import { UNIT_IDS } from './_units.js';

// Issues a certificate only if the server holds an explanation for every unit.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { doctorId } = req.body ?? {};
  if (typeof doctorId !== 'string' || !ID_RE.test(doctorId)) return res.status(400).json({ error: 'doctorId required' });
  try {
    const [info, refl] = await pipeline([['HGETALL', `mtm:doc:${doctorId}`], ['HGETALL', `mtm:refl:${doctorId}`]]);
    const doc = hashToObject(info);
    const done = hashToObject(refl);
    if (!doc.name || !UNIT_IDS.every(u => done[u])) return res.status(403).json({ error: 'Training not complete' });
    if (doc.cert) return res.status(200).json({ token: doc.cert });
    const token = signCert({ i: certIdFor(doctorId), n: doc.name, d: new Date().toISOString() });
    await pipeline([['HSETNX', `mtm:doc:${doctorId}`, 'cert', token]]);
    return res.status(200).json({ token });
  } catch {
    return res.status(500).json({ error: 'Server not configured' });
  }
}