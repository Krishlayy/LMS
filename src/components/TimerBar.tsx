import React from 'react';
import { Clock, CheckCircle2, PauseCircle } from 'lucide-react';

interface TimerBarProps {
  remainingSeconds: number;
  totalSeconds: number;
  isTabFocused: boolean;
  isCompleted: boolean;
}

export const TimerBar: React.FC<TimerBarProps> = ({
  remainingSeconds,
  totalSeconds,
  isTabFocused,
  isCompleted}) => {
  const formatTime = (secs: number) => {
    const m = Math.floor(Math.max(0, secs) / 60);
    const s = Math.max(0, secs) % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const progressPercent = Math.min(
    100,
    Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100)
  );

  const paused = !isTabFocused;

  const tone = isCompleted
    ? { box: 'bg-emerald-50 border-emerald-200', icon: 'text-emerald-700', bar: 'bg-emerald-600' }
    : paused
    ? { box: 'bg-amber-50 border-amber-300', icon: 'text-amber-700', bar: 'bg-amber-500' }
    : { box: 'bg-white border-slate-200', icon: 'text-blue-700', bar: 'bg-blue-700' };

  const title = isCompleted
    ? 'Reading time complete'
    : paused
    ? 'Timer paused'
    : 'Reading timer';

  const message = isCompleted
    ? 'You can continue to the next step.'
    : paused
    ? 'Return to this tab to continue. The timer only runs while this page is open.'
    : 'Keep this tab open and in view. The timer pauses if you switch away.';

  return (
    <div className={`rounded-xl border p-4 ${tone.box}`} role="status" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {isCompleted ? (
            <CheckCircle2 className={`w-6 h-6 shrink-0 ${tone.icon}`} aria-hidden="true" />
          ) : paused ? (
            <PauseCircle className={`w-6 h-6 shrink-0 ${tone.icon}`} aria-hidden="true" />
          ) : (
            <Clock className={`w-6 h-6 shrink-0 ${tone.icon}`} aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900">{title}</p>
            <p className="text-sm text-slate-600">{message}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!isCompleted && (
            <span className="text-2xl font-semibold tabular-nums text-slate-900">
              {formatTime(remainingSeconds)}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3 w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 ${tone.bar}`}
          style={{ width: `${isCompleted ? 100 : progressPercent}%` }}
        />
      </div>
    </div>
  );
};
