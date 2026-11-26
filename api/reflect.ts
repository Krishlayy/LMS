import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline } from './_redis.js';
import { requireCandidate } from './_auth.js';
import { UNIT_IDS } from './_units.js';
import { passedTestIds, unitHasQuiz } from './_tests.js';

const MIN_WORDS = 40;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const c = await requireCandidate(req, res);
    if (!c) return;
    const { unitId, unitLabel, text } = req.body ?? {};
    const body = typeof text === 'string' ? text.trim() : '';
    if (typeof unitId !== 'string' || !UNIT_IDS.includes(unitId) || body.split(/\s+/).length < MIN_WORDS || body.length > 5000) {
      return res.status(400).json({ error: 'Invalid submission' });
    }
    if (unitHasQuiz(unitId) && !(await passedTestIds(c.id)).has(unitId)) {
      return res.status(403).json({ error: 'Pass the quiz first' });
    }
    const label = typeof unitLabel === 'string' ? unitLabel.slice(0, 120) : unitId;
    await pipeline([
      // First submission wins; a repeat call is harmless.
      ['HSETNX', `mtm:refl:${c.id}`, unitId, JSON.stringify({ label, text: body, date: new Date().toISOString() })]
    ]);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}
