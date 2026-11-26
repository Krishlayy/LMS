import React, { useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';

export interface EditableTest {
  id?: string;
  title: string;
  intro: string;
  minutes: number;
  passPercent: number;
  maxViolations: number;
  maxAttempts: number;
  shuffle: boolean;
  showMissed: boolean;
  published: boolean;
  questions: { stem: string; options: { letter: string; text: string }[]; correct: string }[];
}

export const blankTest = (): EditableTest => ({
  title: '', intro: '', minutes: 30, passPercent: 70, maxViolations: 3, maxAttempts: 1,
  shuffle: true, showMissed: false, published: false,
  questions: [{ stem: '', options: ['A', 'B', 'C', 'D'].map(l => ({ letter: l, text: '' })), correct: 'A' }]
});

interface Props {
  initial: EditableTest;
  onSave: (t: EditableTest) => Promise<string | null>; // returns an error message or null
  onCancel: () => void;
}

const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm';
const num = (v: string) => (v === '' ? 0 : Number(v));

export const TestEditor: React.FC<Props> = ({ initial, onSave, onCancel }) => {
  const [t, setT] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof EditableTest>(k: K, v: EditableTest[K]) => setT(prev => ({ ...prev, [k]: v }));
  const setQ = (i: number, fn: (q: EditableTest['questions'][number]) => EditableTest['questions'][number]) =>
    set('questions', t.questions.map((q, j) => (j === i ? fn(q) : q)));
  const relabel = (opts: { text: string }[]) => opts.map((o, i) => ({ ...o, letter: String.fromCharCode(65 + i) }));

  const save = async () => {
    setBusy(true);
    setError('');
    const err = await onSave(t);
    setBusy(false);
    if (err) setError(err);
  };

  const numField = (label: string, k: 'minutes' | 'passPercent' | 'maxViolations' | 'maxAttempts', hint?: string) => (
    <label className="block text-sm font-medium text-slate-800">
      {label}
      <input type="number" min={0} className={`${input} mt-1`} value={t[k]} onChange={e => set(k, num(e.target.value))} />
      {hint && <span className="block text-xs font-normal text-slate-500 mt-0.5">{hint}</span>}
    </label>
  );
  const check = (label: string, k: 'shuffle' | 'showMissed' | 'published') => (
    <label className="flex items-center gap-2 text-sm text-slate-800">
      <input type="checkbox" checked={t[k]} onChange={e => set(k, e.target.checked)} />{label}
    </label>
  );

  return (
    <div className="space-y-5">
      <button onClick={onCancel} className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"><ArrowLeft className="w-4 h-4" />Back to tests</button>
      <h2 className="text-xl font-bold text-slate-900">{t.id ? 'Edit test' : 'New test'}</h2>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <label className="block text-sm font-medium text-slate-800">Title
          <input className={`${input} mt-1`} value={t.title} onChange={e => set('title', e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-slate-800">Instructions (optional)
          <textarea className={`${input} mt-1`} rows={2} value={t.intro} onChange={e => set('intro', e.target.value)} />
        </label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {numField('Time limit (min)', 'minutes')}
          {numField('Pass mark (%)', 'passPercent')}
          {numField('Violation limit', 'maxViolations', '0 = never auto-submit')}
          {numField('Attempts', 'maxAttempts', '0 = unlimited')}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {check('Shuffle questions and options', 'shuffle')}
          {check('Show which questions were missed', 'showMissed')}
          {check('Published (visible to candidates)', 'published')}
        </div>
      </div>

      {t.questions.map((q, i) => (
        <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-900">Question {i + 1}</p>
            <button
              onClick={() => set('questions', t.questions.filter((_, j) => j !== i))}
              disabled={t.questions.length === 1}
              aria-label={`Remove question ${i + 1}`}
              className="p-1.5 text-slate-500 hover:text-red-700 disabled:opacity-30"
            ><Trash2 className="w-4 h-4" /></button>
          </div>
          <textarea className={input} rows={3} placeholder="Question text" value={q.stem} onChange={e => setQ(i, x => ({ ...x, stem: e.target.value }))} />
          {q.options.map((o, oi) => (
            <div key={oi} className="flex items-center gap-2">
              <input type="radio" name={`c${i}`} checked={q.correct === o.letter} onChange={() => setQ(i, x => ({ ...x, correct: o.letter }))} aria-label={`Option ${o.letter} is correct`} />
              <span className="w-5 text-sm font-medium text-slate-700">{o.letter}</span>
              <input className={input} placeholder="Option text" value={o.text} onChange={e => setQ(i, x => ({ ...x, options: x.options.map((p, pi) => (pi === oi ? { ...p, text: e.target.value } : p)) }))} />
              <button
                onClick={() => setQ(i, x => {
                  const c = x.correct.charCodeAt(0) - 65;
                  const nc = oi === c ? 0 : oi < c ? c - 1 : c;
                  return { ...x, options: relabel(x.options.filter((_, pi) => pi !== oi)) as typeof x.options, correct: String.fromCharCode(65 + nc) };
                })}
                disabled={q.options.length <= 2}
                aria-label={`Remove option ${o.letter}`}
                className="p-1.5 text-slate-500 hover:text-red-700 disabled:opacity-30"
              ><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button
            onClick={() => setQ(i, x => ({ ...x, options: relabel([...x.options, { text: '' }]) as typeof x.options }))}
            disabled={q.options.length >= 8}
            className="flex items-center gap-1 text-sm text-blue-700 hover:text-blue-900 disabled:opacity-40"
          ><Plus className="w-4 h-4" />Add option</button>
        </div>
      ))}

      <button
        onClick={() => set('questions', [...t.questions, { stem: '', options: ['A', 'B', 'C', 'D'].map(l => ({ letter: l, text: '' })), correct: 'A' }])}
        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white border border-slate-300 text-sm font-medium text-slate-800 hover:bg-slate-50"
      ><Plus className="w-4 h-4" />Add question</button>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button onClick={save} disabled={busy} className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold disabled:bg-slate-200 disabled:text-slate-500">Save test</button>
        <button onClick={onCancel} className="px-4 py-2.5 rounded-lg bg-white border border-slate-300 text-sm font-medium text-slate-700">Cancel</button>
      </div>
    </div>
  );
};
