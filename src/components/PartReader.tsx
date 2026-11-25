import React from 'react';
import { ModulePart, ModuleData } from '../types';
import { TimerBar } from './TimerBar';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ChevronLeft, ChevronRight, CheckCircle2, Lock } from 'lucide-react';

interface PartReaderProps {
  module: ModuleData;
  part: ModulePart;
  remainingSeconds: number;
  totalSeconds: number;
  isTabFocused: boolean;
  isCompleted: boolean;
  alreadyDone: boolean;
  isFirstPart: boolean;
  isLastPart: boolean;
  nextLabel: string;
  onNext: () => void;
  onPrevious: () => void;
}

export const PartReader: React.FC<PartReaderProps> = ({
  module,
  part,
  remainingSeconds,
  totalSeconds,
  isTabFocused,
  isCompleted,
  alreadyDone,
  isFirstPart,
  isLastPart,
  nextLabel,
  onNext,
  onPrevious
}) => {
  const minsLeft = Math.max(1, Math.ceil(remainingSeconds / 60));

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-16">
      <div>
        <p className="text-sm text-slate-500">
          {module.label}
          <span className="mx-2">&middot;</span>
          Part {part.partNumber} of {module.parts.length}
        </p>
        <h2 className="mt-1 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{part.title}</h2>
        {alreadyDone && (
          <p className="mt-2 inline-flex items-center gap-1 text-sm text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            Completed
          </p>
        )}
      </div>

      <TimerBar remainingSeconds={remainingSeconds} totalSeconds={totalSeconds} isTabFocused={isTabFocused} isCompleted={isCompleted} />

      <article className="bg-white rounded-xl border border-slate-200 p-6 md:p-10">
        <MarkdownRenderer content={part.contentMarkdown} />
      </article>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4">
        <button
          onClick={onPrevious}
          className={`flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border text-sm font-medium bg-white hover:bg-slate-50 text-slate-700 border-slate-300 ${isFirstPart ? 'invisible' : ''}`}
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          <span>Previous</span>
        </button>

        <button
          onClick={onNext}
          disabled={!isCompleted}
          className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
            isCompleted ? 'bg-blue-700 hover:bg-blue-800 text-white' : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          {isCompleted ? (
            <>
              <span>{isLastPart ? nextLabel : 'Next part'}</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </>
          ) : (
            <>
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>Keep reading &middot; about {minsLeft} min left</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};