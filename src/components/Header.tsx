import React from 'react';
import { Stethoscope, Award, LogOut, BookOpen, ClipboardList } from 'lucide-react';

interface HeaderProps {
  name: string;
  page: 'learn' | 'tests';
  onPage: (p: 'learn' | 'tests') => void;
  certificateEarned: boolean;
  onOpenCertificate: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({ name, page, onPage, certificateEarned, onOpenCertificate, onSignOut }) => (
  <header className="sticky top-0 z-40 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center">
    <div className="w-full max-w-7xl mx-auto flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
          <Stethoscope className="w-5 h-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-semibold text-slate-900 leading-tight truncate">Microtopic Mastery</h1>
          <p className="text-xs text-slate-500 hidden sm:block leading-tight">Question Author Training</p>
        </div>
      </div>

      <nav className="flex items-center gap-1" aria-label="Sections">
        {([['learn', 'Training', BookOpen], ['tests', 'Tests', ClipboardList]] as const).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => onPage(key)}
            aria-current={page === key ? 'page' : undefined}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium ${page === key ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </nav>

      <div className="flex items-center gap-2">
        <span className="text-sm text-slate-700 truncate max-w-[10rem] sm:max-w-xs">{name}</span>
        {certificateEarned && (
          <button
            onClick={onOpenCertificate}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Certificate</span>
          </button>
        )}
        <button
          onClick={onSignOut}
          title="Sign out"
          aria-label="Sign out"
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  </header>
);