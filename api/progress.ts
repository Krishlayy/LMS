import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline } from './_redis.js';
import { requireCandidate } from './_auth.js';

const MAX_BYTES = 60000;

// Reading progress lives on the server so a candidate can continue on any device.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const c = await requireCandidate(req, res);
    if (!c) return;
    const key = `mtm:progress:${c.id}`;
    if (req.method === 'GET') {
      const [raw] = await pipeline([['GET', key]]);
      return res.status(200).json({ progress: typeof raw === 'string' ? JSON.parse(raw) : null });
    }
    if (req.method !== 'PUT') return res.status(405).json({ error: 'GET or PUT only' });
    const p = req.body?.progress ?? {};
    const safe = {
      completedPartIds: Array.isArray(p.completedPartIds) ? p.completedPartIds.filter((x: unknown) => typeof x === 'string').slice(0, 200) : [],
      reflections: p.reflections && typeof p.reflections === 'object' ? p.reflections : {},
      position: p.position && typeof p.position === 'object' ? p.position : null
    };
    const body = JSON.stringify(safe);
    if (body.length > MAX_BYTES) return res.status(413).json({ error: 'Too large' });
    await pipeline([['SET', key, body]]);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}
