import React, { useState } from 'react';
import { Stethoscope } from 'lucide-react';
import { MODULES_DATA } from '../data/modulesData';
import { REQUIRED_STUDY_SECONDS, PASS_PERCENT } from '../utils/storage';

interface LoginProps {
  onStart: (name: string) => void;
}

export const Login: React.FC<LoginProps> = ({ onStart }) => {
  const [name, setName] = useState('');
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const valid = trimmed.length >= 3;
  const parts = MODULES_DATA.reduce((n, m) => n + m.parts.length, 0);

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <form
        onSubmit={e => {
          e.preventDefault();
          if (valid) onStart(trimmed);
        }}
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-8"
      >
        <div className="w-11 h-11 rounded-lg bg-blue-700 flex items-center justify-center">
          <Stethoscope className="w-6 h-6 text-white" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">Microtopic Mastery</h1>
        <p className="text-slate-600">Question Author Training</p>

        <label htmlFor="name" className="block mt-6 text-sm font-medium text-slate-800">
          Your full name
        </label>
        <p className="text-sm text-slate-500">This name will appear on your certificate.</p>
        <input
          id="name"
          autoFocus
          autoComplete="name"
          value={name}
          onChange={e => setName(e.target.value)}
          maxLength={100}
          placeholder="e.g. Dr. Priya Sharma"
          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400"
        />

        <button
          type="submit"
          disabled={!valid}
          className={`mt-5 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
            valid ? 'bg-blue-700 hover:bg-blue-800 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          Start training
        </button>

        <ul className="mt-6 space-y-1.5 text-sm text-slate-600 list-disc pl-5">
          <li>{parts} short parts. Stay on each page for {REQUIRED_STUDY_SECONDS < 60 ? `${REQUIRED_STUDY_SECONDS} seconds` : `${REQUIRED_STUDY_SECONDS / 60} minutes`}.</li>
          <li>A quiz after each section. You need {PASS_PERCENT}% to continue.</li>
          <li>A short written explanation after each section.</li>
          <li>Your progress is saved in this browser. Close it and return any time to continue where you stopped.</li>
        </ul>
      </form>
    </div>
  );
};