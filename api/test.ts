import type { VercelRequest, VercelResponse } from '@vercel/node';
import { pipeline } from './_redis.js';
import { requireCandidate } from './_auth.js';
import {
  Attempt, TestDef, allTests, loadTest, candidateAttempts, getAttempt, putAttempt, buildOrder, publicQuestions,
  finalize, violationCount, isExpired, withinGrace, newAttemptId, VIOLATION_KINDS
} from './_tests.js';

const percent = (a: Attempt) => Math.round(((a.score ?? 0) / (a.total || 1)) * 100);

function resultOf(t: TestDef, a: Attempt) {
  return {
    score: a.score, total: a.total, percent: percent(a), passed: a.passed, reason: a.reason,
    violations: violationCount(a), passPercent: t.passPercent,
    missed: t.showMissed ? (a.responses ?? []).map((r, i) => (r.ok ? -1 : i)).filter(i => i >= 0) : []
  };
}

function cleanAnswers(raw: unknown, a: Attempt, t: TestDef): Record<string, string> {
  const out: Record<string, string> = { ...a.answers };
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const i = Number(k);
      if (Number.isInteger(i) && i >= 0 && i < a.order.length && typeof v === 'string' && v.length === 1) {
        if (v.charCodeAt(0) - 65 >= 0 && v.charCodeAt(0) - 65 < t.questions[a.order[i].q].options.length) out[String(i)] = v;
      }
    }
  }
  return out;
}

async function close(t: TestDef, a: Attempt, reason: NonNullable<Attempt['reason']>) {
  const done = finalize(t, a, reason);
  await putAttempt(done);
  return done;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    const c = await requireCandidate(req, res);
    if (!c) return;

    if (req.method === 'GET') {
      const [tests, attempts] = await Promise.all([allTests(), candidateAttempts(c.id)]);
      const list = tests.filter(t => t.published).map(t => {
        const mine = attempts.filter(a => a.testId === t.id);
        const done = mine.filter(a => a.status === 'submitted');
        const best = done.reduce<Attempt | null>((b, a) => (!b || (a.score ?? 0) > (b.score ?? 0) ? a : b), null);
        return {
          id: t.id, title: t.title, builtIn: t.builtIn, minutes: t.minutes, questionCount: t.questions.length,
          passPercent: t.passPercent, maxAttempts: t.maxAttempts, maxViolations: t.maxViolations, attempts: mine.length,
          passed: done.some(a => a.passed), best: best ? { score: best.score, total: best.total } : null,
          active: mine.some(a => a.status === 'active' && !isExpired(a))
        };
      });
      return res.status(200).json({ tests: list });
    }

    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST only' });
    const { action, testId, attemptId, answers, kind, secs } = req.body ?? {};

    if (action === 'start') {
      const t = typeof testId === 'string' ? await loadTest(testId) : null;
      if (!t || !t.published) return res.status(404).json({ error: 'Test not found' });
      const mine = (await candidateAttempts(c.id)).filter(a => a.testId === t.id);
      const active = mine.find(a => a.status === 'active');
      if (active && !isExpired(active)) {
        return res.status(200).json({
          attemptId: active.id, endsAt: active.endsAt, serverNow: Date.now(),
          test: { title: t.title, passPercent: t.passPercent, maxViolations: t.maxViolations, showMissed: t.showMissed },
          questions: publicQuestions(t, active.order), answers: active.answers, violations: violationCount(active)
        });
      }
      if (active) await close(t, active, 'time');
      if (t.maxAttempts > 0 && mine.length >= t.maxAttempts) return res.status(403).json({ error: 'No attempts left' });
      const now = Date.now();
      const a: Attempt = {
        id: newAttemptId(), cand: c.id, name: c.name, testId: t.id, title: t.title, startedAt: now,
        endsAt: now + t.minutes * 60000, status: 'active', order: buildOrder(t), answers: {}, events: []
      };
      await pipeline([['SET', `mtm:att:${a.id}`, JSON.stringify(a)], ['RPUSH', `mtm:atts:${c.id}`, a.id]]);
      return res.status(200).json({
        attemptId: a.id, endsAt: a.endsAt, serverNow: now,
        test: { title: t.title, passPercent: t.passPercent, maxViolations: t.maxViolations, showMissed: t.showMissed },
        questions: publicQuestions(t, a.order), answers: {}, violations: 0
      });
    }

    const a = typeof attemptId === 'string' && /^[0-9a-f]{24}$/.test(attemptId) ? await getAttempt(attemptId) : null;
    if (!a || a.cand !== c.id) return res.status(404).json({ error: 'Attempt not found' });
    const t = await loadTest(a.testId);
    if (!t) return res.status(404).json({ error: 'Test not found' });

    if (a.status === 'submitted') return res.status(200).json({ result: resultOf(t, a) });

    if (action === 'save') {
      if (!withinGrace(a)) return res.status(200).json({ result: resultOf(t, await close(t, a, 'time')) });
      await putAttempt({ ...a, answers: cleanAnswers(answers, a, t) });
      return res.status(200).json({ ok: true });
    }

    if (action === 'submit') {
      const merged = withinGrace(a) ? cleanAnswers(answers, a, t) : a.answers;
      const done = await close(t, { ...a, answers: merged }, isExpired(a) ? 'time' : 'user');
      return res.status(200).json({ result: resultOf(t, done) });
    }

    if (action === 'event') {
      if (!VIOLATION_KINDS.includes(kind)) return res.status(400).json({ error: 'Invalid event' });
      const next: Attempt = {
        ...a,
        answers: cleanAnswers(answers, a, t),
        events: [...a.events, { kind, secs: Number.isInteger(secs) && secs >= 0 && secs < 86400 ? secs : 0, at: new Date().toISOString() }].slice(-200)
      };
      const count = violationCount(next);
      if (t.maxViolations > 0 && count >= t.maxViolations) {
        return res.status(200).json({ violations: count, terminated: true, result: resultOf(t, await close(t, next, 'violations')) });
      }
      await putAttempt(next);
      return res.status(200).json({ violations: count, terminated: false });
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch {
    return res.status(500).json({ error: 'Storage unavailable' });
  }
}

