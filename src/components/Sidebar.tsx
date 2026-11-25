import React from 'react';
import { CheckCircle2, Lock, Circle, HelpCircle, PenLine } from 'lucide-react';
import { ModuleData, Progress, ViewKind } from '../types';
import { allPartsRead, isUnitComplete, isUnitUnlocked } from '../utils/storage';

interface SidebarProps {
  modules: ModuleData[];
  activeModuleId: string;
  activePartId: string;
  activeView: ViewKind;
  onSelectPart: (moduleId: string, partId: string) => void;
  onSelectQuiz: (moduleId: string) => void;
  onSelectReflection: (moduleId: string) => void;
  progress: Progress;
  isOpen: boolean;
  onToggle: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  modules,
  activeModuleId,
  activePartId,
  activeView,
  onSelectPart,
  onSelectQuiz,
  onSelectReflection,
  progress,
  isOpen,
  onToggle
}) => {
  const totalParts = modules.reduce((acc, m) => acc + m.parts.length, 0);
  const completedParts = progress.completedPartIds.length;
  const percent = Math.round((completedParts / totalParts) * 100);
  const unitsDone = modules.filter(m => isUnitComplete(progress, m.id)).length;

  const rowBase = 'w-full text-left px-2.5 py-1.5 rounded-md flex items-center gap-2 text-sm';

  return (
    <>
      {isOpen && <div onClick={onToggle} className="fixed inset-0 bg-slate-900/40 z-20 lg:hidden" />}

      <aside
        className={`fixed top-16 bottom-0 left-0 z-30 w-80 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 border-b border-slate-200 shrink-0">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="font-medium text-slate-800">Your progress</span>
            <span className="font-semibold text-blue-700">{percent}%</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="bg-blue-700 h-full transition-all duration-500" style={{ width: `${percent}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {completedParts} of {totalParts} parts read &middot; {unitsDone} of {modules.length} sections finished
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Course contents">
          {modules.map(mod => {
            const unlocked = isUnitUnlocked(progress, mod.id);
            const complete = isUnitComplete(progress, mod.id);
            const active = activeModuleId === mod.id;
            const read = allPartsRead(progress, mod.id);
            const hasQuiz = mod.quiz.questions.length > 0;
            const quiz = progress.quizResults[mod.id];
            const reflectionReady = read && (!hasQuiz || !!quiz?.passed);

            return (
              <div key={mod.id} className={`rounded-lg ${active ? 'bg-slate-50' : ''}`}>
                <button
                  disabled={!unlocked}
                  onClick={() => onSelectPart(mod.id, mod.parts[0].id)}
                  className={`w-full text-left p-2.5 flex items-start gap-2.5 rounded-lg ${unlocked ? 'hover:bg-slate-50' : 'cursor-not-allowed opacity-60'}`}
                >
                  <span className="mt-0.5 shrink-0">
                    {complete ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-label="Finished" />
                    ) : !unlocked ? (
                      <Lock className="w-4 h-4 text-slate-400" aria-label="Locked" />
                    ) : (
                      <Circle className={`w-4 h-4 ${active ? 'text-blue-700' : 'text-slate-400'}`} />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm leading-snug ${active ? 'font-semibold text-slate-900' : 'text-slate-800'}`}>{mod.label}</span>
                    <span className="block mt-0.5 text-xs text-slate-500">{mod.title}</span>
                  </span>
                </button>

                {active && unlocked && (
                  <div className="px-2.5 pb-2.5 pl-9 space-y-0.5">
                    {mod.parts.map(part => {
                      const done = progress.completedPartIds.includes(part.id);
                      const isActive = activeView === 'part' && activePartId === part.id;
                      return (
                        <button
                          key={part.id}
                          onClick={() => onSelectPart(mod.id, part.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={`${rowBase} ${isActive ? 'bg-blue-50 text-blue-800 font-medium' : 'text-slate-600 hover:bg-slate-100'}`}
                        >
                          {done ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Circle className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
                          <span className="truncate">{part.title}</span>
                        </button>
                      );
                    })}

                    {hasQuiz && (
                      <button
                        disabled={!read}
                        onClick={() => onSelectQuiz(mod.id)}
                        className={`${rowBase} ${activeView === 'quiz' ? 'bg-blue-50 text-blue-800 font-medium' : read ? 'text-blue-700 hover:bg-blue-50 font-medium' : 'text-slate-400 cursor-not-allowed'}`}
                      >
                        {quiz?.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : read ? <HelpCircle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        <span>Quiz{quiz ? ` (best ${quiz.score}/${quiz.total})` : ''}</span>
                      </button>
                    )}

                    <button
                      disabled={!reflectionReady}
                      onClick={() => onSelectReflection(mod.id)}
                      className={`${rowBase} ${activeView === 'reflection' ? 'bg-blue-50 text-blue-800 font-medium' : reflectionReady ? 'text-blue-700 hover:bg-blue-50 font-medium' : 'text-slate-400 cursor-not-allowed'}`}
                    >
                      {complete ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : reflectionReady ? <PenLine className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                      <span>Your explanation</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </aside>
    </>
  );
};