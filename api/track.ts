import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline } from './_redis.js';
import { requireCandidate } from './_auth.js';

const KINDS = ['away', 'copy', 'screenshot'];
const MAX_EVENTS = 500;

// Appends one reading-time integrity event (tab switch, copy attempt, screenshot key) to the candidate's log.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const c = await requireCandidate(req, res);
    if (!c) return;
    const { kind, secs, where } = req.body ?? {};
    if (!KINDS.includes(kind) || !Number.isInteger(secs) || secs < 0 || secs > 86400) {
      return res.status(400).json({ error: 'Invalid event' });
    }
    const event = { kind, secs, where: typeof where === 'string' ? where.slice(0, 40) : '', at: new Date().toISOString() };
    await pipeline([
      ['RPUSH', `mtm:log:${c.id}`, JSON.stringify(event)],
      ['LTRIM', `mtm:log:${c.id}`, -MAX_EVENTS, -1]
    ]);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}
