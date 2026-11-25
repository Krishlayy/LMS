import type { VercelRequest, VercelResponse } from '@vercel/node';
import { verifyCert } from './_sign.js';

export default function handler(req: VercelRequest, res: VercelResponse) {
  const t = typeof req.query.t === 'string' ? req.query.t : '';
  try {
    const p = verifyCert(t);
    if (!p) return res.status(200).json({ valid: false });
    return res.status(200).json({ valid: true, id: p.i, name: p.n, date: p.d });
  } catch {
    return res.status(500).json({ error: 'Server not configured' });
  }
}