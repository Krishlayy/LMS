import React, { useState } from 'react';

interface Explanation { unitId: string; label: string; text: string; date: string }
interface DoctorRow { id: string; name: string; certificate: boolean; done: number; total: number; explanations: Explanation[] }

export const AdminPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [doctors, setDoctors] = useState<DoctorRow[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin', { headers: { 'x-admin-password': password } });
      if (res.status === 401) throw new Error('Wrong password.');
      if (!res.ok) throw new Error('Could not load. Check the server setup.');
      setDoctors((await res.json()).doctors);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load.');
    } finally {
      setBusy(false);
    }
  };

  const fmt = (d: string) => new Date(d).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

  if (!doctors) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form onSubmit={load} className="w-full max-w-sm bg-white rounded-xl border border-slate-200 p-8">
          <h1 className="text-xl font-semibold text-slate-900">Reviewer sign in</h1>
          <label htmlFor="pw" className="block mt-5 text-sm font-medium text-slate-800">Password</label>
          <input
            id="pw"
            type="password"
            autoFocus
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5"
          />
          <button
            disabled={!password || busy}
            className={`mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-semibold ${password && !busy ? 'bg-blue-700 hover:bg-blue-800 text-white' : 'bg-slate-200 text-slate-500'}`}
          >
            View explanations
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Doctor explanations</h1>
        {doctors.length === 0 && <p className="text-slate-600">No submissions yet.</p>}
        {doctors.map(d => (
          <details key={d.id} className="bg-white rounded-xl border border-slate-200 p-5">
            <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">{d.name}</span>
              <span className="text-sm text-slate-600">
                {d.done} of {d.total} sections{d.certificate ? ' · certificate issued' : ''}
              </span>
            </summary>
            <div className="mt-4 space-y-4">
              {d.explanations.map(x => (
                <div key={x.unitId}>
                  <p className="text-sm font-medium text-slate-800">{x.label} <span className="text-slate-500 font-normal">· {fmt(x.date)}</span></p>
                  <p className="mt-1 whitespace-pre-wrap text-[15px] text-slate-800 leading-relaxed">{x.text}</p>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
};