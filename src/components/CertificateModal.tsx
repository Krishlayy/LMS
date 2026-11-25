import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Award, CheckCircle2, Printer, X } from 'lucide-react';
import { Progress } from '../types';
import { MODULES_DATA } from '../data/modulesData';

interface CertificateModalProps {
  progress: Progress;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  progress,
  onClose
}) => {
  const certId = `MTM-${progress.doctorId.replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  const [token, setToken] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);

  // Server signs name + ID + date once; token is cached so the QR and date stay stable.
  useEffect(() => {
    const key = `mtm_cert_${progress.doctorId}`;
    let cached: string | null = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const c = JSON.parse(raw);
        if (c.name === progress.doctorName) cached = c.token;
      }
    } catch { /* ignore */ }
    if (cached) { setToken(cached); return; }

    fetch('/api/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doctorId: progress.doctorId })
    })
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => {
        try { localStorage.setItem(key, JSON.stringify({ name: progress.doctorName, token: d.token })); } catch { /* ignore */ }
        setToken(d.token);
      })
      .catch(() => setQrFailed(true));
  }, [progress.doctorId, progress.doctorName, certId]);

  useEffect(() => {
    if (!token) return;
    QRCode.toDataURL(`${window.location.origin}/verify?t=${encodeURIComponent(token)}`, { margin: 1, width: 160 })
      .then(setQr)
      .catch(() => setQrFailed(true));
  }, [token]);

  let issued = new Date();
  if (token) {
    try { issued = new Date(JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).d); } catch { /* ignore */ }
  }
  const currentDate = issued.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Certificate">
      <div className="bg-white rounded-2xl w-full max-w-3xl shadow-xl my-8 print-area">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between print:hidden">
          <h2 className="text-sm font-semibold text-slate-900">Your certificate</h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="m-6 p-8 md:p-12 border-2 border-slate-300 rounded-lg text-center space-y-6">
          <Award className="w-12 h-12 text-blue-700 mx-auto" aria-hidden="true" />

          <div>
            <p className="text-sm uppercase tracking-widest text-slate-500 font-medium">Microtopic Mastery</p>
            <h1 className="mt-2 text-2xl md:text-3xl font-serif font-semibold text-slate-900">
              Certificate of Completion
            </h1>
          </div>

          <div>
            <p className="text-sm text-slate-500">This certifies that</p>
            <p className="mt-2 text-3xl md:text-4xl font-serif font-semibold text-slate-900">
              {progress.doctorName}
            </p>
            <p className="text-[15px] text-slate-700 max-w-xl mx-auto mt-4 leading-relaxed">
              has completed the Microtopic Mastery Question Author training: every section read, every quiz passed, and a written explanation submitted for each.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl mx-auto text-left">
            {MODULES_DATA.map(m => m.label).map((comp) => (
              <div key={comp} className="flex items-center gap-2 text-sm text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                <span>{comp}</span>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-sm text-slate-600 gap-4">
            <div className="text-left">
              <div>Certificate ID: <span className="font-semibold text-slate-900">{certId}</span></div>
              <div>Issued: {currentDate}</div>
            </div>
            <div className="flex flex-col items-center gap-1">
              {qr ? (
                <img src={qr} alt="QR code to verify this certificate" className="w-24 h-24" />
              ) : (
                <div className="w-24 h-24 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-300 rounded">
                  {qrFailed ? 'QR unavailable' : 'Loading...'}
                </div>
              )}
              <span className="text-xs text-slate-500">Scan to verify</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};