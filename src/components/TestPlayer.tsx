import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Clock, Loader2, Maximize, XCircle } from 'lucide-react';
import { TestInfo } from '../types';
import { api } from '../utils/api';
import { ActivityKind, setGuardSink } from '../utils/guard';

interface Question { id: number; stem: string; options: { letter: string; text: string }[] }
interface Result {
  score: number; total: number; percent: number; passed: boolean; reason: 'user' | 'time' | 'violations';
  violations: number; passPercent: number; missed: number[];
}
interface Started {
  attemptId: string; endsAt: number; serverNow: number; questions: Question[]; answers: Record<string, string>;
  violations: number; test: { maxViolations: number };
}
interface EventReply { violations: number; terminated: boolean; result?: Result }

interface Props {
  info: TestInfo;
  onExit: () => void;
  onChanged: () => void; // refresh test list after an attempt ends
  onPassed?: () => void;
}

const canFullscreen = () => !!document.documentElement.requestFullscreen;
const KIND_TEXT: Record<string, string> = {
  away: 'You left the test window', fullscreen: 'You left fullscreen', copy: 'Copying is not allowed', screenshot: 'Screenshots are not allowed', paste: 'Pasting is not allowed'
};
const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const TestPlayer: React.FC<Props> = ({ info, onExit, onChanged, onPassed }) => {
  const [phase, setPhase] = useState<'intro' | 'starting' | 'running' | 'result'>('intro');
  const [error, setError] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [idx, setIdx] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [violations, setViolations] = useState(0);
  const [notice, setNotice] = useState('');
  const [away, setAway] = useState(false);
  const [needFs, setNeedFs] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const attemptRef = useRef('');
  const answersRef = useRef<Record<string, string>>({});
  const doneRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const awaySince = useRef<number | null>(null);

  const finish = useCallback((r: Result) => {
    doneRef.current = true;
    clearTimeout(saveTimer.current);
    setResult(r);
    setPhase('result');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onChanged();
  }, [onChanged]);

  const report = useCallback(async (kind: ActivityKind | 'paste' | 'fullscreen', secs = 0) => {
    if (!attemptRef.current || doneRef.current) return;
    try {
      const r = await api<EventReply>('/api/test', { body: { action: 'event', attemptId: attemptRef.current, kind, secs, answers: answersRef.current } });
      setViolations(r.violations);
      setNotice(`${KIND_TEXT[kind] ?? 'Violation'}. Recorded.`);
      if (r.terminated && r.result) finish(r.result);
    } catch { /* the server is the judge; a failed report is retried by the next event */ }
  }, [finish]);

  const submit = async () => {
    if (busy || doneRef.current) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<{ result: Result }>('/api/test', { body: { action: 'submit', attemptId: attemptRef.current, answers: answersRef.current } });
      finish(r.result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit. Try again.');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const start = async () => {
    setPhase('starting');
    setError('');
    try {
      if (canFullscreen()) await document.documentElement.requestFullscreen();
    } catch {
      setError('Allow fullscreen to start. The test must run in fullscreen.');
      setPhase('intro');
      return;
    }
    try {
      const s = await api<Started>('/api/test', { body: { action: 'start', testId: info.id } });
      attemptRef.current = s.attemptId;
      answersRef.current = s.answers;
      doneRef.current = false;
      setQuestions(s.questions);
      setAnswers(s.answers);
      setViolations(s.violations);
      setDeadline(s.endsAt - s.serverNow + Date.now());
      setIdx(0);
      setNotice('');
      setPhase('running');
    } catch (e) {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setError(e instanceof Error ? e.message : 'Could not start the test.');
      setPhase('intro');
    }
  };

  const choose = (qid: number, letter: string) => {
    const next = { ...answersRef.current, [String(qid)]: letter };
    answersRef.current = next;
    setAnswers(next);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api('/api/test', { body: { action: 'save', attemptId: attemptRef.current, answers: answersRef.current } }).catch(() => {});
    }, 700);
  };

  // Everything below runs only while the test is running.
  useEffect(() => {
    if (phase !== 'running') return;
    setGuardSink(kind => report(kind));

    const sync = () => {
      const present = !document.hidden && document.hasFocus();
      setAway(!present);
      if (!present && awaySince.current === null) awaySince.current = Date.now();
      if (present && awaySince.current !== null) {
        const secs = Math.round((Date.now() - awaySince.current) / 1000);
        awaySince.current = null;
        report('away', secs);
      }
    };
    const onFs = () => {
      if (!canFullscreen()) return;
      const out = !document.fullscreenElement;
      setNeedFs(out);
      if (out) report('fullscreen');
    };
    const onPaste = (e: Event) => { e.preventDefault(); report('paste'); };
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    const tick = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    document.addEventListener('visibilitychange', sync);
    window.addEventListener('blur', sync);
    window.addEventListener('focus', sync);
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('paste', onPaste);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      setGuardSink(null);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('blur', sync);
      window.removeEventListener('focus', sync);
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [phase, report]);

  const remaining = deadline - now;
  useEffect(() => {
    if (phase === 'running' && remaining <= 0 && deadline > 0) submitRef.current();
  }, [phase, remaining, deadline]);

  const btnPrimary = 'flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors disabled:bg-slate-200 disabled:text-slate-500';
  const btnSecondary = 'flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium transition-colors disabled:opacity-50';
  const attemptsLeft = info.maxAttempts > 0 ? info.maxAttempts - info.attempts : Infinity;

  if (phase === 'intro' || phase === 'starting') {
    const noAttempts = attemptsLeft <= 0 && !info.active;
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-16">
        <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{info.title}</h2>
        <dl className="grid grid-cols-3 gap-3 text-center">
          {[
            [String(info.questionCount), 'questions'],
            [`${info.minutes} min`, 'time limit'],
            [`${info.passPercent}%`, 'to pass']
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl bg-white border border-slate-200 p-4">
              <dt className="text-xs uppercase tracking-wide text-slate-500">{l}</dt>
              <dd className="mt-1 text-xl font-semibold text-slate-900">{v}</dd>
            </div>
          ))}
        </dl>
        <section className="rounded-xl bg-amber-50 border border-amber-200 p-5 text-sm text-slate-800 space-y-2">
          <p className="font-semibold text-amber-900">Before you start</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>The test runs in fullscreen. The timer runs on the server and does not stop if you leave.</li>
            <li>Leaving the window or fullscreen, copying, or pressing a screenshot key is a violation.</li>
            <li>
              {info.maxViolations > 0
                ? `After ${info.maxViolations} violations your attempt ends automatically and counts as failed.`
                : 'Violations are recorded and shown to your reviewer.'}
            </li>
            <li>Your answers save as you go. If your connection drops, sign in and resume.</li>
            {info.maxAttempts > 0 && <li>Attempts left: {Math.max(0, attemptsLeft)} of {info.maxAttempts}.</li>}
          </ul>
        </section>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onExit} className={btnSecondary}>Back</button>
          <button onClick={start} disabled={phase === 'starting' || noAttempts} className={btnPrimary}>
            {phase === 'starting' && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {noAttempts ? 'No attempts left' : info.active ? 'Resume test' : 'Start test'}
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'result' && result) {
    const missed = questions.filter(q => result.missed.includes(q.id));
    const heading =
      result.reason === 'violations' ? 'Attempt ended: too many violations'
      : result.passed ? 'Passed' : 'Not passed yet';
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-16">
        <section className={`p-6 rounded-xl border ${result.passed ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
          <p className={`flex items-center gap-2 text-xl font-bold ${result.passed ? 'text-emerald-900' : 'text-red-900'}`}>
            {result.passed ? <CheckCircle2 className="w-6 h-6" aria-hidden="true" /> : <XCircle className="w-6 h-6" aria-hidden="true" />}
            {heading}
          </p>
          <p className="mt-2 text-slate-800">
            {result.score} of {result.total} correct ({result.percent}%). Pass mark {result.passPercent}%.
          </p>
          {result.reason === 'time' && <p className="mt-1 text-sm text-slate-700">Time ran out; answers saved so far were graded.</p>}
          {result.violations > 0 && <p className="mt-1 text-sm text-slate-700">{result.violations} violation{result.violations > 1 ? 's' : ''} recorded.</p>}
        </section>
        {missed.length > 0 && (
          <section className="rounded-xl bg-white border border-slate-200 p-5">
            <p className="font-semibold text-slate-900">Questions to review</p>
            <ul className="mt-2 space-y-2 text-sm text-slate-700 list-disc pl-5">
              {missed.map(q => <li key={q.id}>{q.stem}</li>)}
            </ul>
          </section>
        )}
        <div className="flex flex-wrap gap-3">
          <button onClick={onExit} className={btnSecondary}>Back</button>
          {result.passed && onPassed && <button onClick={onPassed} className={btnPrimary}>Continue<ChevronRight className="w-4 h-4" aria-hidden="true" /></button>}
          {!result.passed && attemptsLeft - 1 > 0 && <button onClick={() => { setResult(null); setPhase('intro'); }} className={btnSecondary}>Try again</button>}
        </div>
      </div>
    );
  }

  const q = questions[idx];
  const answered = questions.filter(x => answers[String(x.id)]).length;
  const hidden = away || needFs;
  const low = remaining < 60000;

  return (
    <div className="max-w-3xl mx-auto space-y-5 pb-16">
      <div className="sticky top-16 z-30 -mx-1 px-1 py-2 bg-slate-50/95 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Question {idx + 1} of {questions.length} · {answered} answered</p>
        <p className={`flex items-center gap-1.5 text-lg font-semibold tabular-nums ${low ? 'text-red-700' : 'text-slate-900'}`} role="timer">
          <Clock className="w-4 h-4" aria-hidden="true" />{clock(remaining)}
        </p>
      </div>

      {(notice || violations > 0) && (
        <p role="alert" className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          {notice || 'Violations recorded.'}{' '}
          {info.maxViolations > 0 && `Violations: ${violations} of ${info.maxViolations}.`}
        </p>
      )}

      <div className="relative">
        <div className={hidden ? 'blur-2xl pointer-events-none' : ''} aria-hidden={hidden}>
          <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-5">
            <p className="text-[17px] leading-relaxed text-slate-900 whitespace-pre-wrap">{q.stem}</p>
            <div role="radiogroup" className="space-y-2.5">
              {q.options.map(o => {
                const on = answers[String(q.id)] === o.letter;
                return (
                  <button
                    key={o.letter}
                    role="radio"
                    aria-checked={on}
                    onClick={() => choose(q.id, o.letter)}
                    className={`w-full text-left flex items-start gap-3 p-3.5 rounded-lg border text-[15px] transition-colors ${on ? 'border-blue-700 bg-blue-50' : 'border-slate-300 bg-white hover:bg-slate-50'}`}
                  >
                    <span className={`shrink-0 w-6 h-6 rounded-full border text-xs font-semibold flex items-center justify-center ${on ? 'bg-blue-700 border-blue-700 text-white' : 'border-slate-400 text-slate-600'}`}>{o.letter}</span>
                    <span className="text-slate-900">{o.text}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Question navigator">
            {questions.map((x, i) => (
              <button
                key={x.id}
                onClick={() => setIdx(i)}
                aria-label={`Question ${i + 1}${answers[String(x.id)] ? ', answered' : ''}`}
                className={`w-9 h-9 rounded-md text-sm font-medium border ${i === idx ? 'border-blue-700 ring-2 ring-blue-200' : 'border-slate-300'} ${answers[String(x.id)] ? 'bg-blue-700 text-white' : 'bg-white text-slate-700'}`}
              >{i + 1}</button>
            ))}
          </div>
        </div>

        {hidden && (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="rounded-xl bg-white border border-slate-300 shadow-lg p-6 text-center max-w-sm">
              <p className="font-semibold text-slate-900">{needFs ? 'Fullscreen required' : 'Return to the test window'}</p>
              <p className="mt-1 text-sm text-slate-600">The timer is still running.</p>
              {needFs && (
                <button onClick={() => document.documentElement.requestFullscreen().catch(() => {})} className={`${btnPrimary} mt-4 mx-auto`}>
                  <Maximize className="w-4 h-4" aria-hidden="true" />Return to fullscreen
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      <div className="flex items-center justify-between gap-3">
        <button onClick={() => setIdx(i => Math.max(0, i - 1))} disabled={idx === 0} className={btnSecondary}>
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />Previous
        </button>
        {idx < questions.length - 1 ? (
          <button onClick={() => setIdx(i => i + 1)} className={btnPrimary}>Next<ChevronRight className="w-4 h-4" aria-hidden="true" /></button>
        ) : (
          <button onClick={() => setConfirming(true)} className={btnPrimary}>Review and submit</button>
        )}
      </div>

      {confirming && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[70] bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl p-6 max-w-sm w-full space-y-4">
            <p className="font-semibold text-slate-900">Submit your answers?</p>
            <p className="text-sm text-slate-700">
              {answered === questions.length ? 'All questions are answered.' : `${questions.length - answered} question${questions.length - answered > 1 ? 's are' : ' is'} unanswered.`} You cannot change answers after submitting.
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setConfirming(false)} className={btnSecondary}>Keep working</button>
              <button onClick={submit} disabled={busy} className={btnPrimary}>
                {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
