import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline, ID_RE } from './_redis.js';
import { UNIT_IDS } from './_units.js';

const MIN_WORDS = 40;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { doctorId, doctorName, unitId, unitLabel, text } = req.body ?? {};
  const name = typeof doctorName === 'string' ? doctorName.trim().replace(/\s+/g, ' ') : '';
  const body = typeof text === 'string' ? text.trim() : '';
  if (
    typeof doctorId !== 'string' || !ID_RE.test(doctorId) ||
    name.length < 3 || name.length > 100 ||
    typeof unitId !== 'string' || !UNIT_IDS.includes(unitId) ||
    body.split(/\s+/).length < MIN_WORDS || body.length > 5000
  ) {
    return res.status(400).json({ error: 'Invalid submission' });
  }
  const label = typeof unitLabel === 'string' ? unitLabel.slice(0, 120) : unitId;
  try {
    await pipeline([
      ['SADD', 'mtm:doctors', doctorId],
      ['HSET', `mtm:doc:${doctorId}`, 'name', name],
      // First submission wins; a repeat call is harmless.
      ['HSETNX', `mtm:refl:${doctorId}`, unitId, JSON.stringify({ label, text: body, date: new Date().toISOString() })]
    ]);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}