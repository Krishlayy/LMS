import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, Loader2 } from 'lucide-react';

type State =
  | { status: 'loading' }
  | { status: 'valid'; name: string; id: string; date: string }
  | { status: 'invalid' }
  | { status: 'error' };

export const VerifyPage: React.FC = () => {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('t') || '';
    fetch(`/api/verify?t=${encodeURIComponent(t)}`)
      .then(r => r.json())
      .then(d => {
        if (d.valid) setState({ status: 'valid', name: d.name, id: d.id, date: d.date });
        else if (d.error) setState({ status: 'error' });
        else setState({ status: 'invalid' });
      })
      .catch(() => setState({ status: 'error' }));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-8 text-center">
        <p className="text-sm uppercase tracking-widest text-slate-500">Microtopic Mastery</p>
        <h1 className="mt-1 text-xl font-semibold text-slate-900">Certificate verification</h1>

        {state.status === 'loading' && (
          <Loader2 className="w-8 h-8 mx-auto mt-8 text-slate-400 animate-spin" aria-label="Checking" />
        )}

        {state.status === 'valid' && (
          <div className="mt-6 space-y-3">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" aria-hidden="true" />
            <p className="text-lg font-semibold text-emerald-800">Genuine certificate</p>
            <div className="text-left text-[15px] text-slate-800 bg-slate-50 rounded-lg p-4 space-y-1">
              <p><span className="text-slate-500">Name: </span><strong>{state.name}</strong></p>
              <p><span className="text-slate-500">Certificate ID: </span>{state.id}</p>
              <p><span className="text-slate-500">Issued: </span>{new Date(state.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
            <p className="text-sm text-slate-600">
              Check that the name and ID above match the certificate you were given. If they differ, the certificate was edited.
            </p>
          </div>
        )}

        {state.status === 'invalid' && (
          <div className="mt-6 space-y-3">
            <XCircle className="w-12 h-12 mx-auto text-red-600" aria-hidden="true" />
            <p className="text-lg font-semibold text-red-800">Not valid</p>
            <p className="text-sm text-slate-600">This code was not issued by Microtopic Mastery or has been altered.</p>
          </div>
        )}

        {state.status === 'error' && (
          <p className="mt-6 text-sm text-slate-600">Verification is unavailable right now. Try again later.</p>
        )}
      </div>
    </div>
  );
};