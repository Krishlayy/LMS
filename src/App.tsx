import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { MODULES_DATA } from './data/modulesData';
import { Progress, QuizResult, TestInfo, ViewKind } from './types';
import {
  loadProgress,
  saveProgress,
  isUnitUnlocked,
  allPartsRead,
  allUnitsComplete
} from './utils/storage';
import { api, getSession, clearSession, Session } from './utils/api';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { PartReader } from './components/PartReader';
import { TestPlayer } from './components/TestPlayer';
import { TestsPage } from './components/TestsPage';
import { Watermark } from './components/Watermark';
import { Reflection } from './components/Reflection';
import { Login } from './components/Login';
import { CertificateModal } from './components/CertificateModal';
import { installContentGuard, logActivity, testIsRunning, ActivityKind } from './utils/guard';
import { Menu } from 'lucide-react';

export const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(getSession);
  const [base, setBase] = useState<Progress | null>(null);
  const [tests, setTests] = useState<TestInfo[]>([]);
  const [page, setPage] = useState<'learn' | 'tests'>('learn');
  const [openTestId, setOpenTestId] = useState<string | null>(null);
  const [showCertificate, setShowCertificate] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isTabFocused, setIsTabFocused] = useState(() => !document.hidden && document.hasFocus());

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setBase(prev => {
      if (!prev) return prev;
      const next = fn(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const refreshTests = useCallback(() => {
    api<{ tests: TestInfo[] }>('/api/test').then(r => setTests(r.tests)).catch(() => {});
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setSession(null);
    setBase(null);
    setTests([]);
    setPage('learn');
    setOpenTestId(null);
  }, []);

  useEffect(() => {
    window.addEventListener('mtm:signout', signOut);
    return () => window.removeEventListener('mtm:signout', signOut);
  }, [signOut]);

  useEffect(() => {
    if (!session) return;
    let live = true;
    loadProgress(session).then(p => live && setBase(p));
    refreshTests();
    return () => { live = false; };
  }, [session, refreshTests]);

  // Quiz status is server-graded; it is derived from the test list, never stored client-side.
  const progress = useMemo<Progress | null>(() => {
    if (!base) return null;
    const quizResults: Record<string, QuizResult> = {};
    for (const t of tests) {
      if (t.builtIn && t.attempts > 0) {
        quizResults[t.id] = { score: t.best?.score ?? 0, total: t.best?.total ?? t.questionCount, passed: t.passed, attempts: t.attempts };
      }
    }
    return { ...base, quizResults };
  }, [base, tests]);

  const positionRef = useRef(base?.position);
  positionRef.current = base?.position;
  const log = useCallback((kind: ActivityKind, secs = 0) => {
    const pos = positionRef.current;
    if (pos) logActivity({ kind, secs, where: `${pos.partId} ${pos.view}` });
  }, []);

  // Tab presence: content is hidden while the tab or window is not in view.
  useEffect(() => {
    const sync = () => setIsTabFocused(!document.hidden && document.hasFocus());
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('blur', sync);
    window.addEventListener('focus', sync);
    return () => {
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('blur', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  // Log every absence while reading (a running test records its own violations).
  const awaySince = useRef<number | null>(null);
  useEffect(() => {
    if (!isTabFocused) {
      awaySince.current ??= Date.now();
    } else if (awaySince.current !== null) {
      const secs = Math.round((Date.now() - awaySince.current) / 1000);
      awaySince.current = null;
      if (!testIsRunning()) log('away', secs);
    }
  }, [isTabFocused, log]);

  useEffect(() => installContentGuard(log), [log]);

  const position = progress?.position;
  const unit = position ? MODULES_DATA.find(m => m.id === position.moduleId) : undefined;
  const part = unit && position ? unit.parts.find(p => p.id === position.partId) : undefined;
  const partDone = !!progress && !!position && progress.completedPartIds.includes(position.partId);

  if (!session) return <Login onSignedIn={setSession} />;
  if (!progress || !position || !unit || !part) {
    return <p className="min-h-screen flex items-center justify-center text-slate-600">Loading your account…</p>;
  }
  const go = (moduleId: string, partId: string, view: ViewKind) => {
    update(p => ({ ...p, position: { moduleId, partId, view } }));
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0 });
  };

  const unitIdx = MODULES_DATA.findIndex(m => m.id === unit.id);
  const partIdx = unit.parts.findIndex(p => p.id === part.id);
  const hasQuiz = unit.quiz.questionCount > 0;
  const quizPassed = !!progress.quizResults[unit.id]?.passed;
  const reflectionReady = allPartsRead(progress, unit.id) && (!hasQuiz || quizPassed);

  const selectPart = (moduleId: string, partId: string) => {
    if (isUnitUnlocked(progress, moduleId)) go(moduleId, partId, 'part');
  };

  const markPartDone = () => {
    update(p => ({
      ...p,
      completedPartIds: p.completedPartIds.includes(part.id) ? p.completedPartIds : [...p.completedPartIds, part.id]
    }));
    if (partIdx < unit.parts.length - 1) go(unit.id, unit.parts[partIdx + 1].id, 'part');
    else go(unit.id, part.id, hasQuiz ? 'quiz' : 'reflection');
  };

  const selectQuiz = (moduleId: string) => {
    const u = MODULES_DATA.find(m => m.id === moduleId)!;
    if (isUnitUnlocked(progress, moduleId) && allPartsRead(progress, moduleId)) go(moduleId, u.parts[0].id, 'quiz');
  };

  const selectReflection = (moduleId: string) => {
    const u = MODULES_DATA.find(m => m.id === moduleId)!;
    go(moduleId, u.parts[0].id, 'reflection');
  };

  const goToNextUnit = () => {
    const next = MODULES_DATA[unitIdx + 1];
    if (next) go(next.id, next.parts[0].id, 'part');
    else setShowCertificate(true);
  };

  const quizInfo = tests.find(t => t.id === unit.id);
  const openTest = tests.find(t => t.id === openTestId);
  const learn = page === 'learn';

  return (
    <div className="guarded min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Watermark text={`${session.name} · ${session.id}`} />
      <Header
        name={progress.doctorName}
        page={page}
        onPage={p => { setPage(p); setOpenTestId(null); }}
        certificateEarned={allUnitsComplete(progress)}
        onOpenCertificate={() => setShowCertificate(true)}
        onSignOut={signOut}
      />

      <div className="flex-1 flex">
        {learn && (
          <Sidebar
            modules={MODULES_DATA}
            activeModuleId={unit.id}
            activePartId={part.id}
            activeView={position.view}
            onSelectPart={selectPart}
            onSelectQuiz={selectQuiz}
            onSelectReflection={selectReflection}
            progress={progress}
            isOpen={mobileSidebarOpen}
            onToggle={() => setMobileSidebarOpen(prev => !prev)}
          />
        )}

        <main className={`flex-1 ${learn ? 'lg:pl-80' : ''} flex flex-col min-w-0 ${isTabFocused || testIsRunning() ? '' : 'blur-2xl pointer-events-none'}`}>
          {learn && (
            <div className="lg:hidden bg-white border-b border-slate-200 p-3 flex items-center justify-between sticky top-16 z-20">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="flex items-center gap-2 text-sm font-medium text-slate-700 px-3 py-1.5 rounded-lg bg-white border border-slate-300"
              >
                <Menu className="w-4 h-4 text-blue-700" />
                <span>Contents</span>
              </button>
              <div className="text-sm text-slate-500 truncate ml-3">{unit.label}</div>
            </div>
          )}

          <div className="flex-1 p-4 md:p-8">
            {!learn ? (
              openTest ? (
                <TestPlayer key={openTest.id} info={openTest} onChanged={refreshTests} onExit={() => setOpenTestId(null)} />
              ) : (
                <TestsPage tests={tests.filter(t => !t.builtIn)} onOpen={t => setOpenTestId(t.id)} />
              )
            ) : position.view === 'quiz' ? (
              quizInfo ? (
                <TestPlayer
                  key={unit.id}
                  info={quizInfo}
                  onChanged={refreshTests}
                  onExit={() => go(unit.id, unit.parts[0].id, 'part')}
                  onPassed={() => go(unit.id, part.id, 'reflection')}
                />
              ) : (
                <p className="max-w-3xl mx-auto text-slate-600">Loading quiz…</p>
              )
            ) : position.view === 'reflection' ? (
              reflectionReady ? (
                <Reflection
                  key={unit.id}
                  module={unit}
                  submittedText={progress.reflections[unit.id]?.text}
                  isLastUnit={unitIdx === MODULES_DATA.length - 1}
                  onSubmitted={text =>
                    update(p => ({
                      ...p,
                      reflections: { ...p.reflections, [unit.id]: { text, submittedAt: new Date().toISOString() } }
                    }))
                  }
                  onContinue={goToNextUnit}
                />
              ) : (
                <p className="max-w-3xl mx-auto text-slate-600">Finish the reading and pass the quiz first.</p>
              )
            ) : (
              <PartReader
                module={unit}
                part={part}
                alreadyDone={partDone}
                isFirstPart={partIdx === 0}
                isLastPart={partIdx === unit.parts.length - 1}
                nextLabel={hasQuiz ? 'Start module quiz' : 'Write your explanation'}
                onNext={markPartDone}
                onPrevious={() => partIdx > 0 && go(unit.id, unit.parts[partIdx - 1].id, 'part')}
              />
            )}
          </div>
        </main>
      </div>

      {showCertificate && allUnitsComplete(progress) && (
        <CertificateModal progress={progress} onClose={() => setShowCertificate(false)} />
      )}
    </div>
  );
};

export default App;