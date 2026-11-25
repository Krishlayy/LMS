import React, { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { ModuleData } from '../types';
import { MIN_REFLECTION_WORDS } from '../utils/storage';

interface ReflectionProps {
  module: ModuleData;
  doctorId: string;
  doctorName: string;
  submittedText?: string;
  isLastUnit: boolean;
  onSubmitted: (text: string) => void;
  onContinue: () => void;
}

const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

export const Reflection: React.FC<ReflectionProps> = ({
  module,
  doctorId,
  doctorName,
  submittedText,
  isLastUnit,
  onSubmitted,
  onContinue
}) => {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const words = countWords(text);
  const enough = words >= MIN_REFLECTION_WORDS;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/reflect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ doctorId, doctorName, unitId: module.id, unitLabel: module.label, text: text.trim() })
      });
      if (!res.ok) throw new Error();
      onSubmitted(text.trim());
    } catch {
      setError('Could not send your explanation. Check your connection and try again. Your text is still here.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div>
        <p className="text-sm text-slate-500">{module.label}</p>
        <h2 className="mt-1 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Explain it in your own words</h2>
      </div>

      {submittedText ? (
        <section className="p-6 rounded-xl bg-emerald-50 border border-emerald-200 space-y-4">
          <p className="flex items-center gap-2 font-semibold text-emerald-900">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            Explanation submitted
          </p>
          <p className="whitespace-pre-wrap text-[15px] text-slate-800 leading-relaxed">{submittedText}</p>
          <button
            onClick={onContinue}
            className="px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
          >
            {isLastUnit ? 'View your certificate' : 'Continue to next section'}
          </button>
        </section>
      ) : (
        <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-4">
          <p className="text-[15px] text-slate-800 leading-relaxed">
            In at least {MIN_REFLECTION_WORDS} words, summarise what you learned in <strong>{module.label}</strong>
            {module.title ? ` (${module.title})` : ''} and how you will apply it when writing your questions. Write it yourself.
            Our team reads these.
          </p>
          <label htmlFor="reflection" className="sr-only">Your explanation</label>
          <textarea
            id="reflection"
            value={text}
            onChange={e => setText(e.target.value)}
            rows={10}
            maxLength={5000}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base text-slate-900 leading-relaxed"
          />
          <div className="flex items-center justify-between gap-3">
            <span className={`text-sm ${enough ? 'text-emerald-700' : 'text-slate-500'}`}>
              {words} / {MIN_REFLECTION_WORDS} words
            </span>
            <button
              onClick={submit}
              disabled={!enough || busy}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold ${
                enough && !busy ? 'bg-blue-700 hover:bg-blue-800 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>Submit explanation</span>
            </button>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        </section>
      )}
    </div>
  );
};