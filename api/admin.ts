import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createHash, timingSafeEqual } from 'node:crypto';
import { pipeline, hashToObject } from './_redis.js';
import { UNIT_IDS } from './_units.js';

const sha = (s: string) => createHash('sha256').update(s).digest();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return res.status(500).json({ error: 'Server not configured' });
  const given = req.headers['x-admin-password'];
  if (typeof given !== 'string' || !timingSafeEqual(sha(given), sha(expected))) {
    return res.status(401).json({ error: 'Wrong password' });
  }
  try {
    const [ids] = (await pipeline([['SMEMBERS', 'mtm:doctors']])) as [string[]];
    const rows = ids.length
      ? await pipeline(ids.flatMap(id => [['HGETALL', `mtm:doc:${id}`], ['HGETALL', `mtm:refl:${id}`]]))
      : [];
    const doctors = ids.map((id, i) => {
      const info = hashToObject(rows[i * 2]);
      const refl = hashToObject(rows[i * 2 + 1]);
      const explanations = UNIT_IDS.filter(u => refl[u]).map(u => ({ unitId: u, ...JSON.parse(refl[u]) }));
      return {
        id,
        name: info.name || '(unknown)',
        certificate: !!info.cert,
        done: explanations.length,
        total: UNIT_IDS.length,
        explanations
      };
    });
    doctors.sort((a, b) => a.name.localeCompare(b.name));
    return res.status(200).json({ doctors });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}