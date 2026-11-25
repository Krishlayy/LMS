import React, { useState, useEffect, useCallback } from 'react';
import { MODULES_DATA } from './data/modulesData';
import { Progress, ViewKind } from './types';
import {
  REQUIRED_STUDY_SECONDS,
  loadProgress,
  saveProgress,
  clearProgress,
  newProgress,
  isUnitUnlocked,
  allPartsRead,
  allUnitsComplete
} from './utils/storage';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { PartReader } from './components/PartReader';
import { ModuleQuiz } from './components/ModuleQuiz';
import { Reflection } from './components/Reflection';
import { Login } from './components/Login';
import { CertificateModal } from './components/CertificateModal';
import { Menu } from 'lucide-react';

export const App: React.FC = () => {
  const [progress, setProgress] = useState<Progress | null>(loadProgress);
  const [showCertificate, setShowCertificate] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isTabFocused, setIsTabFocused] = useState(() => !document.hidden && document.hasFocus());

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress(prev => {
      if (!prev) return prev;
      const next = fn(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  // Tab presence: the timer only runs while this tab is visible and focused.
  useEffect(() => {
    const onVisibility = () => {
      const visible = !document.hidden;
      setIsTabFocused(visible && document.hasFocus());
      if (!visible) update(p => ({ ...p, tabSwitchCount: p.tabSwitchCount + 1 }));
    };
    const onBlur = () => setIsTabFocused(false);
    const onFocus = () => setIsTabFocused(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [update]);

  const position = progress?.position;
  const unit = position ? MODULES_DATA.find(m => m.id === position.moduleId) : undefined;
  const part = unit && position ? unit.parts.find(p => p.id === position.partId) : undefined;
  const secondsSpent = progress && position ? progress.partSeconds[position.partId] || 0 : 0;
  const partDone = !!progress && !!position && progress.completedPartIds.includes(position.partId);
  const timerDone = secondsSpent >= REQUIRED_STUDY_SECONDS || partDone;
  const counting = !!position && position.view === 'part' && isTabFocused && !timerDone;

  // Study timer: counts real seconds on the active part and survives reloads.
  useEffect(() => {
    if (!counting || !position) return;
    const partId = position.partId;
    const id = setInterval(() => {
      update(p => ({
        ...p,
        partSeconds: { ...p.partSeconds, [partId]: (p.partSeconds[partId] || 0) + 1 }
      }));
    }, 1000);
    return () => clearInterval(id);
  }, [counting, position?.partId, update]);

  if (!progress || !position || !unit || !part) {
    return (
      <Login
        onStart={name => {
          const p = newProgress(name);
          saveProgress(p);
          setProgress(p);
        }}
      />
    );
  }

  const go = (moduleId: string, partId: string, view: ViewKind) => {
    update(p => ({ ...p, position: { moduleId, partId, view } }));
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0 });
  };

  const unitIdx = MODULES_DATA.findIndex(m => m.id === unit.id);
  const partIdx = unit.parts.findIndex(p => p.id === part.id);
  const hasQuiz = unit.quiz.questions.length > 0;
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

  const signOut = () => {
    if (window.confirm('Sign out and erase your progress from this browser? This cannot be undone.')) {
      clearProgress();
      setProgress(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Header
        name={progress.doctorName}
        certificateEarned={allUnitsComplete(progress)}
        onOpenCertificate={() => setShowCertificate(true)}
        onSignOut={signOut}
      />

      <div className="flex-1 flex">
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

        <main className="flex-1 lg:pl-80 flex flex-col min-w-0">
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

          <div className="flex-1 p-4 md:p-8">
            {position.view === 'quiz' ? (
              <ModuleQuiz
                key={unit.id}
                module={unit}
                onQuizCompleted={(score, total, passed, answers) =>
                  update(p => ({
                    ...p,
                    quizResults: {
                      ...p.quizResults,
                      [unit.id]: {
                        score,
                        total,
                        passed: passed || !!p.quizResults[unit.id]?.passed,
                        attempts: (p.quizResults[unit.id]?.attempts || 0) + 1,
                        answers
                      }
                    }
                  }))
                }
                onBackToStudy={() => go(unit.id, unit.parts[0].id, 'part')}
                onContinue={() => go(unit.id, part.id, 'reflection')}
                initialResult={progress.quizResults[unit.id]}
              />
            ) : position.view === 'reflection' ? (
              reflectionReady ? (
                <Reflection
                  key={unit.id}
                  module={unit}
                  doctorId={progress.doctorId}
                  doctorName={progress.doctorName}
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
                remainingSeconds={Math.max(0, REQUIRED_STUDY_SECONDS - secondsSpent)}
                totalSeconds={REQUIRED_STUDY_SECONDS}
                isTabFocused={isTabFocused}
                isCompleted={timerDone}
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
