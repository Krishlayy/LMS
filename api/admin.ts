import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline, hashToObject, ID_RE } from './_redis.js';
import { requireAdmin, newCandidateId, newPin, hashPin } from './_auth.js';
import { UNIT_IDS } from './_units.js';
import {
  Attempt, TestDef, TEST_ID_RE, allTests, candidateAttempts, loadTest, normalizeTest, validateTest, newTestId, violationCount
} from './_tests.js';

const attemptRow = (a: Attempt) => ({
  id: a.id, testId: a.testId, title: a.title, startedAt: a.startedAt, submittedAt: a.submittedAt ?? null, status: a.status,
  reason: a.reason ?? null, score: a.score ?? null, total: a.total ?? null, passed: a.passed ?? null, violations: violationCount(a)
});

async function setPin(id: string) {
  const pin = newPin();
  const { salt, hash } = hashPin(pin);
  await pipeline([['HSET', `mtm:doc:${id}`, 'salt', salt, 'pinHash', hash, 'epoch', Date.now()], ['DEL', `mtm:fail:${id}`]]);
  return pin;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const b = req.body ?? {};
  try {
    if (!(await requireAdmin(req, res))) return;
    switch (b.action) {
      case 'overview': {
        const [ids] = (await pipeline([['SMEMBERS', 'mtm:doctors']])) as [string[]];
        const rows = ids.length ? await pipeline(ids.flatMap(id => [['HGETALL', `mtm:doc:${id}`], ['HGETALL', `mtm:refl:${id}`], ['LLEN', `mtm:log:${id}`]])) : [];
        const attempts = await Promise.all(ids.map(candidateAttempts));
        const candidates = ids.map((id, i) => {
          const info = hashToObject(rows[i * 3]);
          const done = attempts[i].filter(a => a.status === 'submitted');
          return {
            id, name: info.name || '(unknown)', disabled: info.disabled === '1', createdAt: info.createdAt || null,
            certificate: !!info.cert, explanations: Object.keys(hashToObject(rows[i * 3 + 1])).length, totalUnits: UNIT_IDS.length,
            attempts: done.length, passed: done.filter(a => a.passed).length,
            flagged: attempts[i].filter(a => violationCount(a) > 0).length, readingEvents: rows[i * 3 + 2] as number
          };
        });
        candidates.sort((a, b2) => a.name.localeCompare(b2.name));
        const tests = (await allTests()).map(t => ({
          id: t.id, title: t.title, builtIn: t.builtIn, published: t.published, minutes: t.minutes,
          questionCount: t.questions.length, passPercent: t.passPercent, maxAttempts: t.maxAttempts, maxViolations: t.maxViolations
        }));
        return res.status(200).json({ candidates, tests });
      }

      case 'candidate': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return res.status(400).json({ error: 'Bad id' });
        const [refl, log] = (await pipeline([['HGETALL', `mtm:refl:${b.id}`], ['LRANGE', `mtm:log:${b.id}`, 0, -1]])) as [unknown, string[]];
        const r = hashToObject(refl);
        const attempts = await candidateAttempts(b.id);
        return res.status(200).json({
          explanations: UNIT_IDS.filter(u => r[u]).map(u => ({ unitId: u, ...JSON.parse(r[u]) })),
          readingEvents: log.map(e => JSON.parse(e)),
          attempts: attempts.map(a => ({ ...attemptRow(a), events: a.events, responses: a.responses ?? [] }))
        });
      }

      case 'results': {
        const [ids] = (await pipeline([['SMEMBERS', 'mtm:doctors']])) as [string[]];
        const all = await Promise.all(ids.map(candidateAttempts));
        const out = all.flatMap((list, i) => list.filter(a => a.status === 'submitted').map(a => ({ candidateId: ids[i], name: a.name, ...attemptRow(a) })));
        return res.status(200).json({ results: out });
      }

      case 'createCandidates': {
        const names: string[] = (Array.isArray(b.names) ? b.names : [])
          .filter((n: unknown): n is string => typeof n === 'string')
          .map((n: string) => n.trim().replace(/\s+/g, ' '))
          .filter((n: string) => n.length >= 3 && n.length <= 100)
          .slice(0, 200);
        if (!names.length) return res.status(400).json({ error: 'Enter at least one name (3+ characters)' });
        const created = [];
        for (const name of names) {
          const id = newCandidateId();
          const pin = newPin();
          const { salt, hash } = hashPin(pin);
          await pipeline([
            ['SADD', 'mtm:doctors', id],
            ['HSET', `mtm:doc:${id}`, 'name', name, 'salt', salt, 'pinHash', hash, 'createdAt', new Date().toISOString()]
          ]);
          created.push({ id, name, pin });
        }
        return res.status(200).json({ created });
      }

      case 'resetPin': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return res.status(400).json({ error: 'Bad id' });
        return res.status(200).json({ pin: await setPin(b.id) });
      }

      case 'setDisabled': {
        if (typeof b.id !== 'string' || !ID_RE.test(b.id)) return res.status(400).json({ error: 'Bad id' });
        await pipeline([['HSET', `mtm:doc:${b.id}`, 'disabled', b.disabled ? '1' : '0', 'epoch', Date.now()]]);
        return res.status(200).json({ ok: true });
      }

      case 'getTest': {
        const t = typeof b.id === 'string' ? await loadTest(b.id) : null;
        return t ? res.status(200).json({ test: t }) : res.status(404).json({ error: 'Not found' });
      }

      case 'saveTest': {
        const input = b.test as Partial<TestDef>;
        const bad = validateTest(input ?? {});
        if (bad) return res.status(400).json({ error: bad });
        const id = typeof input.id === 'string' && TEST_ID_RE.test(input.id) ? input.id : newTestId();
        const test = normalizeTest({
          ...(input as TestDef), id, builtIn: false, published: !!input.published, shuffle: !!input.shuffle, showMissed: !!input.showMissed
        });
        await pipeline([['SET', `mtm:test:${id}`, JSON.stringify(test)], ['SADD', 'mtm:tests', id]]);
        return res.status(200).json({ id });
      }

      case 'deleteTest': {
        if (typeof b.id !== 'string' || !TEST_ID_RE.test(b.id)) return res.status(400).json({ error: 'Only custom tests can be deleted' });
        await pipeline([['DEL', `mtm:test:${b.id}`], ['SREM', 'mtm:tests', b.id]]);
        return res.status(200).json({ ok: true });
      }

      default:
        return res.status(400).json({ error: 'Unknown action' });
    }
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}
