import React, { useCallback, useState } from 'react';
import { Copy, Download, Plus } from 'lucide-react';
import { TestEditor, EditableTest, blankTest } from './AdminTests';

interface CandidateRow {
  id: string; name: string; disabled: boolean; createdAt: string | null; certificate: boolean;
  explanations: number; totalUnits: number; attempts: number; passed: number; flagged: number; readingEvents: number;
}
interface TestRow { id: string; title: string; builtIn: boolean; published: boolean; minutes: number; questionCount: number; passPercent: number; maxAttempts: number; maxViolations: number }
interface AttemptDetail {
  id: string; title: string; startedAt: number; submittedAt: number | null; status: string; reason: string | null;
  score: number | null; total: number | null; passed: boolean | null; violations: number;
  events: { kind: string; secs: number; at: string }[];
  responses: { stem: string; chosen: string | null; correct: string; ok: boolean }[];
}
interface Detail {
  explanations: { unitId: string; label: string; text: string; date: string }[];
  readingEvents: { kind: string; secs: number; where: string; at: string }[];
  attempts: AttemptDetail[];
}
interface ResultRow extends Omit<AttemptDetail, 'events' | 'responses'> { candidateId: string; name: string }
interface Created { id: string; name: string; pin: string }

const fmt = (d: string | number) => new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
const KIND: Record<string, string> = { away: 'Left the page', copy: 'Copy attempt', screenshot: 'Screenshot key', fullscreen: 'Left fullscreen', paste: 'Paste attempt' };
const pct = (a: { score: number | null; total: number | null }) => (a.total ? Math.round(((a.score ?? 0) / a.total) * 100) : 0);

function download(name: string, rows: (string | number | null)[][]) {
  const csv = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

const btn = 'px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50';
const btnPrimary = 'px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold disabled:bg-slate-200 disabled:text-slate-500';

export const AdminPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [authed, setAuthed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'candidates' | 'tests' | 'results'>('candidates');
  const [candidates, setCandidates] = useState<CandidateRow[]>([]);
  const [tests, setTests] = useState<TestRow[]>([]);
  const [results, setResults] = useState<ResultRow[]>([]);
  const [details, setDetails] = useState<Record<string, Detail>>({});
  const [names, setNames] = useState('');
  const [created, setCreated] = useState<Created[]>([]);
  const [editing, setEditing] = useState<EditableTest | null>(null);

  const call = useCallback(async <T,>(body: Record<string, unknown>): Promise<T> => {
    const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-password': password }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) setAuthed(false);
    if (!res.ok) throw new Error(res.status === 401 ? 'Wrong password.' : data.error || 'Request failed');
    return data as T;
  }, [password]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Failed'); } finally { setBusy(false); }
  };

  const refresh = () => call<{ candidates: CandidateRow[]; tests: TestRow[] }>({ action: 'overview' }).then(r => { setCandidates(r.candidates); setTests(r.tests); });
  const loadResults = () => call<{ results: ResultRow[] }>({ action: 'results' }).then(r => setResults(r.results));
  const loadDetail = (id: string) => call<Detail>({ action: 'candidate', id }).then(d => setDetails(p => ({ ...p, [id]: d })));

  const signIn = (e: React.FormEvent) => { e.preventDefault(); run(async () => { await refresh(); setAuthed(true); }); };

  if (!authed) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form onSubmit={signIn} className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-8">
          <h1 className="text-xl font-semibold text-slate-900">Admin sign in</h1>
          <label htmlFor="pw" className="block mt-5 text-sm font-medium text-slate-800">Password</label>
          <input id="pw" type="password" autoFocus value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          <button disabled={!password || busy} className={`mt-4 w-full ${btnPrimary}`}>Sign in</button>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </form>
      </div>
    );
  }

  const createIds = () => run(async () => {
    const r = await call<{ created: Created[] }>({ action: 'createCandidates', names: names.split('\n') });
    setCreated(r.created);
    setNames('');
    await refresh();
  });

  const resetPin = (c: CandidateRow) => run(async () => {
    if (!window.confirm(`Reset PIN for ${c.name}? Their old PIN stops working.`)) return;
    const r = await call<{ pin: string }>({ action: 'resetPin', id: c.id });
    setCreated([{ id: c.id, name: c.name, pin: r.pin }]);
  });

  const toggle = (c: CandidateRow) => run(async () => {
    await call({ action: 'setDisabled', id: c.id, disabled: !c.disabled });
    await refresh();
  });

  const openTest = (id: string) => run(async () => {
    const r = await call<{ test: EditableTest }>({ action: 'getTest', id });
    setEditing(r.test);
  });

  const saveTest = async (t: EditableTest) => {
    try {
      await call({ action: 'saveTest', test: t });
      await refresh();
      setEditing(null);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : 'Could not save';
    }
  };

  const removeTest = (t: TestRow) => run(async () => {
    if (!window.confirm(`Delete "${t.title}"? Past attempts stay in Results.`)) return;
    await call({ action: 'deleteTest', id: t.id });
    await refresh();
  });

  const tabBtn = (k: typeof tab, label: string) => (
    <button
      onClick={() => { setTab(k); setEditing(null); if (k === 'results') run(loadResults); }}
      aria-current={tab === k ? 'page' : undefined}
      className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === k ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'}`}
    >{label}</button>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">Administration</h1>
          <nav className="flex gap-1" aria-label="Admin sections">{tabBtn('candidates', 'Candidates')}{tabBtn('tests', 'Tests')}{tabBtn('results', 'Results')}</nav>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

        {tab === 'candidates' && (
          <>
            <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-semibold text-slate-900">Create candidate IDs</h2>
              <textarea rows={3} value={names} onChange={e => setNames(e.target.value)} placeholder={'One full name per line\nDr. Priya Sharma\nDr. Arun Rao'} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button onClick={createIds} disabled={busy || !names.trim()} className={btnPrimary}><Plus className="inline w-4 h-4 -mt-0.5 mr-1" />Create IDs</button>
            </section>

            {created.length > 0 && (
              <section className="bg-amber-50 rounded-xl border border-amber-200 p-5 space-y-3">
                <p className="font-semibold text-amber-900">Copy these now. PINs are shown only once.</p>
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-600"><th className="py-1">Name</th><th>ID</th><th>PIN</th></tr></thead>
                  <tbody>{created.map(c => <tr key={c.id}><td className="py-1">{c.name}</td><td className="font-mono">{c.id}</td><td className="font-mono">{c.pin}</td></tr>)}</tbody>
                </table>
                <div className="flex gap-2">
                  <button className={btn} onClick={() => navigator.clipboard.writeText(created.map(c => `${c.name}\t${c.id}\t${c.pin}`).join('\n'))}><Copy className="inline w-4 h-4 -mt-0.5 mr-1" />Copy</button>
                  <button className={btn} onClick={() => download('candidate-ids.csv', [['Name', 'ID', 'PIN'], ...created.map(c => [c.name, c.id, c.pin])])}><Download className="inline w-4 h-4 -mt-0.5 mr-1" />CSV</button>
                  <button className={btn} onClick={() => setCreated([])}>Done</button>
                </div>
              </section>
            )}

            {candidates.length === 0 && <p className="text-slate-600">No candidates yet.</p>}
            {candidates.map(c => {
              const d = details[c.id];
              return (
                <details key={c.id} onToggle={e => { if ((e.target as HTMLDetailsElement).open && !d) run(() => loadDetail(c.id)); }} className="bg-white rounded-xl border border-slate-200 p-5">
                  <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{c.name} <span className="font-mono text-xs font-normal text-slate-500">{c.id}</span>{c.disabled && <span className="ml-2 text-xs text-red-700">disabled</span>}</span>
                    <span className="text-sm text-slate-600">
                      {c.explanations}/{c.totalUnits} sections · {c.passed}/{c.attempts} attempts passed{c.flagged > 0 && <span className="text-amber-800"> · {c.flagged} flagged</span>}{c.certificate ? ' · certificate' : ''}
                    </span>
                  </summary>
                  <div className="mt-4 space-y-4">
                    <div className="flex gap-2">
                      <button className={btn} onClick={() => resetPin(c)}>Reset PIN</button>
                      <button className={btn} onClick={() => toggle(c)}>{c.disabled ? 'Enable' : 'Disable'}</button>
                    </div>
                    {d && (
                      <>
                        {d.attempts.map(a => (
                          <details key={a.id} className="border border-slate-200 rounded-lg p-3">
                            <summary className="cursor-pointer text-sm text-slate-800">
                              {a.title} · {a.score ?? '?'}/{a.total ?? '?'} ({pct(a)}%) · {a.passed ? 'passed' : a.status === 'active' ? 'in progress' : 'failed'}{a.reason === 'violations' ? ' (ended by violations)' : ''} · {fmt(a.startedAt)}{a.violations > 0 && <span className="text-amber-800"> · {a.violations} violations</span>}
                            </summary>
                            <ul className="mt-2 space-y-1 text-sm">
                              {a.responses.map((r, i) => <li key={i} className={r.ok ? 'text-emerald-800' : 'text-red-800'}>{r.ok ? '✓' : '✗'} {r.stem.slice(0, 120)} · chose {r.chosen ?? 'nothing'}, correct {r.correct}</li>)}
                            </ul>
                            {a.events.length > 0 && <ul className="mt-2 text-sm text-slate-700 list-disc pl-5">{a.events.map((e, i) => <li key={i}>{fmt(e.at)} · {KIND[e.kind] ?? e.kind}{e.kind === 'away' ? ` for ${e.secs}s` : ''}</li>)}</ul>}
                          </details>
                        ))}
                        {d.explanations.map(x => (
                          <div key={x.unitId}>
                            <p className="text-sm font-medium text-slate-800">{x.label} <span className="text-slate-500 font-normal">· {fmt(x.date)}</span></p>
                            <p className="mt-1 whitespace-pre-wrap text-[15px] text-slate-800 leading-relaxed">{x.text}</p>
                          </div>
                        ))}
                        {d.readingEvents.length > 0 && (
                          <details className="border-t border-slate-200 pt-3">
                            <summary className="cursor-pointer text-sm font-medium text-slate-800">Reading activity: {d.readingEvents.length} events</summary>
                            <ul className="mt-2 space-y-1 text-sm text-slate-700">{d.readingEvents.map((e, i) => <li key={i}>{fmt(e.at)} · {KIND[e.kind] ?? e.kind}{e.kind === 'away' ? ` for ${e.secs}s` : ''} · page {e.where}</li>)}</ul>
                          </details>
                        )}
                      </>
                    )}
                  </div>
                </details>
              );
            })}
          </>
        )}

        {tab === 'tests' && (editing ? (
          <TestEditor initial={editing} onSave={saveTest} onCancel={() => setEditing(null)} />
        ) : (
          <>
            <button className={btnPrimary} onClick={() => setEditing(blankTest())}><Plus className="inline w-4 h-4 -mt-0.5 mr-1" />New test</button>
            {tests.map(t => (
              <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{t.title} {t.builtIn && <span className="text-xs font-normal text-slate-500">· training quiz (fixed)</span>}{!t.published && <span className="ml-2 text-xs text-amber-800">draft</span>}</p>
                  <p className="text-sm text-slate-600">{t.questionCount} questions · {t.minutes} min · pass {t.passPercent}% · attempts {t.maxAttempts || 'unlimited'} · violation limit {t.maxViolations || 'none'}</p>
                </div>
                {!t.builtIn && (
                  <div className="flex gap-2">
                    <button className={btn} onClick={() => openTest(t.id)}>Edit</button>
                    <button className={btn} onClick={() => removeTest(t)}>Delete</button>
                  </div>
                )}
              </div>
            ))}
          </>
        ))}

        {tab === 'results' && (
          <>
            <button className={btn} disabled={!results.length} onClick={() => download('results.csv', [
              ['Candidate ID', 'Name', 'Test', 'Score', 'Total', 'Percent', 'Result', 'Ended by', 'Violations', 'Started', 'Submitted'],
              ...results.map(r => [r.candidateId, r.name, r.title, r.score, r.total, pct(r), r.passed ? 'Passed' : 'Failed', r.reason, r.violations, new Date(r.startedAt).toISOString(), r.submittedAt ? new Date(r.submittedAt).toISOString() : ''])
            ])}><Download className="inline w-4 h-4 -mt-0.5 mr-1" />Export CSV</button>
            {results.length === 0 ? <p className="text-slate-600">No submitted attempts yet.</p> : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-slate-600 border-b border-slate-200"><th className="p-3">Candidate</th><th>Test</th><th>Score</th><th>Result</th><th>Violations</th><th>Submitted</th></tr></thead>
                  <tbody>
                    {results.map(r => (
                      <tr key={r.id} className="border-b border-slate-100 last:border-0">
                        <td className="p-3">{r.name}<span className="block font-mono text-xs text-slate-500">{r.candidateId}</span></td>
                        <td>{r.title}</td>
                        <td>{r.score}/{r.total} ({pct(r)}%)</td>
                        <td className={r.passed ? 'text-emerald-800' : 'text-red-800'}>{r.passed ? 'Passed' : r.reason === 'violations' ? 'Failed (violations)' : 'Failed'}</td>
                        <td className={r.violations ? 'text-amber-800' : ''}>{r.violations}</td>
                        <td>{r.submittedAt ? fmt(r.submittedAt) : ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
