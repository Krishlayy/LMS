import { randomBytes, randomInt } from 'node:crypto';
import { pipeline } from './_redis.js';
import { QUIZZES } from './_quizzes.js';

export interface TestQuestion { stem: string; options: { letter: string; text: string }[]; correct: string }
export interface TestDef {
  id: string;
  title: string;
  intro: string;
  minutes: number;
  passPercent: number;
  maxViolations: number; // violations that auto-submit and fail the attempt; 0 = never
  maxAttempts: number; // 0 = unlimited
  shuffle: boolean;
  showMissed: boolean; // tell the candidate which questions were wrong (never the answers)
  published: boolean;
  builtIn: boolean;
  questions: TestQuestion[];
}

export interface AttemptEvent { kind: string; secs: number; at: string }
export interface Attempt {
  id: string;
  cand: string;
  name: string;
  testId: string;
  title: string;
  startedAt: number;
  endsAt: number;
  status: 'active' | 'submitted';
  order: { q: number; o: number[] }[]; // displayed question i -> original question q, displayed option -> original option
  answers: Record<string, string>; // displayed question i -> displayed letter
  events: AttemptEvent[];
  submittedAt?: number;
  reason?: 'user' | 'time' | 'violations';
  score?: number;
  total?: number;
  passed?: boolean;
  responses?: { stem: string; chosen: string | null; correct: string; ok: boolean }[];
}

export const TEST_ID_RE = /^t-[0-9a-f]{8}$/;
export const VIOLATION_KINDS = ['away', 'fullscreen', 'copy', 'paste', 'screenshot'];
const GRACE_MS = 15000;

const letters = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));

function builtIn(id: string): TestDef | null {
  const z = QUIZZES[id];
  if (!z || !z.questions.length) return null;
  return {
    id,
    title: `${z.title}: checkpoint quiz`,
    intro: z.intro,
    minutes: Math.max(10, Math.ceil(z.questions.length * 1.5)),
    passPercent: 80,
    maxViolations: 3,
    maxAttempts: 0,
    shuffle: true,
    showMissed: true,
    published: true,
    builtIn: true,
    questions: z.questions.map(q => ({ stem: q.stem, options: q.options, correct: q.correctAnswer }))
  };
}

export async function loadTest(id: string): Promise<TestDef | null> {
  if (QUIZZES[id]) return builtIn(id);
  if (!TEST_ID_RE.test(id)) return null;
  const [raw] = await pipeline([['GET', `mtm:test:${id}`]]);
  return typeof raw === 'string' ? (JSON.parse(raw) as TestDef) : null;
}

export async function customTestIds(): Promise<string[]> {
  const [ids] = (await pipeline([['SMEMBERS', 'mtm:tests']])) as [string[]];
  return ids;
}

export async function allTests(): Promise<TestDef[]> {
  const ids = await customTestIds();
  const custom = ids.length ? await pipeline(ids.map(id => ['GET', `mtm:test:${id}`])) : [];
  const built = Object.keys(QUIZZES).map(builtIn).filter((t): t is TestDef => !!t);
  return [...built, ...custom.filter((r): r is string => typeof r === 'string').map(r => JSON.parse(r) as TestDef)];
}

/** Light validation for admin-authored tests. Returns an error string or null. */
export function validateTest(t: Partial<TestDef>): string | null {
  const int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (typeof t.title !== 'string' || t.title.trim().length < 3 || t.title.length > 120) return 'Title must be 3 to 120 characters';
  if (typeof t.intro !== 'string' || t.intro.length > 2000) return 'Instructions too long';
  if (!int(t.minutes, 1, 600)) return 'Time limit must be 1 to 600 minutes';
  if (!int(t.passPercent, 1, 100)) return 'Pass mark must be 1 to 100';
  if (!int(t.maxViolations, 0, 20)) return 'Violation limit must be 0 to 20';
  if (!int(t.maxAttempts, 0, 20)) return 'Attempts must be 0 to 20';
  if (!Array.isArray(t.questions) || t.questions.length < 1 || t.questions.length > 200) return 'Add 1 to 200 questions';
  for (const [i, q] of t.questions.entries()) {
    const n = i + 1;
    if (typeof q.stem !== 'string' || !q.stem.trim() || q.stem.length > 4000) return `Question ${n}: missing text`;
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 8) return `Question ${n}: needs 2 to 8 options`;
    if (q.options.some(o => typeof o.text !== 'string' || !o.text.trim() || o.text.length > 1000)) return `Question ${n}: empty option`;
    if (!letters(q.options.length).includes(q.correct)) return `Question ${n}: pick the correct option`;
  }
  return null;
}

/** Re-letters options A, B, C... by position so the stored letter always matches what the candidate sees. */
export function normalizeTest(t: TestDef): TestDef {
  return {
    ...t,
    title: t.title.trim(),
    questions: t.questions.map(q => ({
      stem: q.stem.trim(),
      correct: q.correct,
      options: q.options.map((o, i) => ({ letter: String.fromCharCode(65 + i), text: o.text.trim() }))
    }))
  };
}

export const newTestId = () => 't-' + randomBytes(4).toString('hex');
export const newAttemptId = () => randomBytes(12).toString('hex');

function shuffled(n: number, doShuffle: boolean): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  if (doShuffle) for (let i = n - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function buildOrder(t: TestDef): Attempt['order'] {
  return shuffled(t.questions.length, t.shuffle).map(q => ({ q, o: shuffled(t.questions[q].options.length, t.shuffle) }));
}

/** What the candidate may see: no answer key. */
export function publicQuestions(t: TestDef, order: Attempt['order']) {
  return order.map(({ q, o }, i) => ({
    id: i,
    stem: t.questions[q].stem,
    options: o.map((orig, p) => ({ letter: String.fromCharCode(65 + p), text: t.questions[q].options[orig].text }))
  }));
}

export const violationCount = (a: Attempt) => a.events.filter(e => VIOLATION_KINDS.includes(e.kind)).length;

/** Grades and closes the attempt. Violation-terminated attempts always fail. */
export function finalize(t: TestDef, a: Attempt, reason: NonNullable<Attempt['reason']>): Attempt {
  const responses = a.order.map(({ q, o }, i) => {
    const question = t.questions[q];
    const dp = (a.answers[String(i)] ?? '').charCodeAt(0) - 65;
    const chosen = dp >= 0 && dp < o.length ? question.options[o[dp]].letter : null;
    return { stem: question.stem, chosen, correct: question.correct, ok: chosen === question.correct };
  });
  const score = responses.filter(r => r.ok).length;
  const total = responses.length;
  const passed = reason !== 'violations' && Math.round((score / total) * 100) >= t.passPercent;
  return { ...a, status: 'submitted', submittedAt: Date.now(), reason, score, total, passed, responses };
}

export async function getAttempt(id: string): Promise<Attempt | null> {
  const [raw] = await pipeline([['GET', `mtm:att:${id}`]]);
  return typeof raw === 'string' ? (JSON.parse(raw) as Attempt) : null;
}

export const putAttempt = (a: Attempt) => pipeline([['SET', `mtm:att:${a.id}`, JSON.stringify(a)]]);

export async function candidateAttempts(cand: string): Promise<Attempt[]> {
  const [ids] = (await pipeline([['LRANGE', `mtm:atts:${cand}`, 0, -1]])) as [string[]];
  if (!ids.length) return [];
  const [rows] = (await pipeline([['MGET', ...ids.map(id => `mtm:att:${id}`)]])) as [(string | null)[]];
  return rows.filter((r): r is string => !!r).map(r => JSON.parse(r) as Attempt);
}

export const isExpired = (a: Attempt) => Date.now() > a.endsAt;
export const withinGrace = (a: Attempt) => Date.now() <= a.endsAt + GRACE_MS;

/** Ids of tests the candidate has passed (server-graded, not terminated for violations). */
export async function passedTestIds(cand: string): Promise<Set<string>> {
  return new Set((await candidateAttempts(cand)).filter(a => a.passed).map(a => a.testId));
}

/** Built-in units that have a quiz must be passed before the explanation or certificate. */
export const unitHasQuiz = (unitId: string) => !!QUIZZES[unitId]?.questions.length;
