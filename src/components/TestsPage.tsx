import React from 'react';
import { CheckCircle2, ClipboardList, Play } from 'lucide-react';
import { TestInfo } from '../types';

interface Props {
  tests: TestInfo[];
  onOpen: (t: TestInfo) => void;
}

export const TestsPage: React.FC<Props> = ({ tests, onOpen }) => (
  <div className="max-w-3xl mx-auto space-y-4 pb-16">
    <h2 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Tests</h2>
    {tests.length === 0 && <p className="text-slate-600">No tests have been assigned yet.</p>}
    {tests.map(t => {
      const left = t.maxAttempts > 0 ? t.maxAttempts - t.attempts : Infinity;
      return (
        <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-slate-900">
              {t.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-label="Passed" /> : <ClipboardList className="w-4 h-4 text-slate-500" aria-hidden="true" />}
              {t.title}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {t.questionCount} questions · {t.minutes} min · pass {t.passPercent}%
              {t.best ? ` · best ${t.best.score}/${t.best.total}` : ''}
              {t.maxAttempts > 0 ? ` · ${Math.max(0, left)} attempt${left === 1 ? '' : 's'} left` : ''}
            </p>
          </div>
          <button
            onClick={() => onOpen(t)}
            disabled={left <= 0 && !t.active}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            {t.active ? 'Resume' : t.attempts > 0 ? 'Retake' : 'Open'}
          </button>
        </div>
      );
    })}
  </div>
);
