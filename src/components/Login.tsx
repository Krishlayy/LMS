import React, { useState } from 'react';
import { Stethoscope, Loader2 } from 'lucide-react';
import { api, setSession, Session } from '../utils/api';

interface LoginProps {
  onSignedIn: (s: Session) => void;
}

export const Login: React.FC<LoginProps> = ({ onSignedIn }) => {
  const [id, setId] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = id.trim().length >= 8 && pin.trim().length >= 4;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await api<Session>('/api/login', { body: { id, pin }, auth: false });
      setSession(r);
      onSignedIn(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in');
    } finally {
      setBusy(false);
    }
  };

  const field = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base text-slate-900 uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-8">
        <div className="w-11 h-11 rounded-lg bg-blue-700 flex items-center justify-center">
          <Stethoscope className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Microtopic Mastery</h1>
        <p className="text-slate-600">Question Author Training</p>

        <label htmlFor="cid" className="block mt-6 text-sm font-medium text-slate-800">Candidate ID</label>
        <input id="cid" autoFocus autoComplete="username" spellCheck={false} value={id} onChange={e => setId(e.target.value)} placeholder="MTM-XXXXXXXX" className={field} />

        <label htmlFor="pin" className="block mt-4 text-sm font-medium text-slate-800">PIN</label>
        <input id="pin" type="password" autoComplete="current-password" value={pin} onChange={e => setPin(e.target.value)} placeholder="Your PIN" className={field} />

        <button
          type="submit"
          disabled={!valid || busy}
          className={`mt-5 w-full flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
            valid && !busy ? 'bg-blue-700 hover:bg-blue-800 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
          Sign in
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

        <p className="mt-6 text-sm text-slate-600">
          Your ID and PIN were issued by your administrator. Progress is saved to your account, so you can continue on any device.
        </p>
      </form>
    </div>
  );
};
