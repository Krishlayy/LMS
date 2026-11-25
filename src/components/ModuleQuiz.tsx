import React, { useState } from 'react';
import { ModuleData, QuizResult } from '../types';
import { PASS_PERCENT } from '../utils/storage';
import { CheckCircle2, XCircle, ChevronRight, ChevronLeft, RotateCcw, Award, BookOpen, ArrowRight } from 'lucide-react';

interface ModuleQuizProps {
  module: ModuleData;
  onQuizCompleted: (score: number, total: number, passed: boolean, answers: Record<string, string>) => void;
  onBackToStudy: () => void;
  onContinue: () => void;
  initialResult?: QuizResult;
}

export const ModuleQuiz: React.FC<ModuleQuizProps> = ({
  module,
  onQuizCompleted,
  onBackToStudy,
  onContinue,
  initialResult
}) => {
  const questions = module.quiz.questions;
  const keyOf = (q: { questionNumber: number }) => String(q.questionNumber);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>(initialResult?.answers || {});
  const [submitted, setSubmitted] = useState<boolean>(!!initialResult);
  const [quizScore, setQuizScore] = useState<number>(initialResult ? initialResult.score : 0);

  const currentQ = questions[currentIdx];
  const passingRequirement = PASS_PERCENT;

  const handleSelectOption = (letter: string) => {
    if (submitted) return;
    setSelectedAnswers(prev => ({ ...prev, [keyOf(currentQ)]: letter }));
  };

  const handleSubmitQuiz = () => {
    const score = questions.filter(q => selectedAnswers[keyOf(q)] === q.correctAnswer).length;
    const passed = Math.round((score / questions.length) * 100) >= passingRequirement;
    setQuizScore(score);
    setSubmitted(true);
    onQuizCompleted(score, questions.length, passed, selectedAnswers);
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setSubmitted(false);
    setCurrentIdx(0);
  };

  const percentScore = Math.round((quizScore / questions.length) * 100);
  const isPassed = percentScore >= passingRequirement;
  const allAnswered = questions.every(q => !!selectedAnswers[keyOf(q)]);
  const answeredCount = questions.filter(q => !!selectedAnswers[keyOf(q)]).length;
  const missed = questions.filter(q => selectedAnswers[keyOf(q)] !== q.correctAnswer);
  const neededCorrect = Math.ceil((passingRequirement / 100) * questions.length);

  const btnPrimary =
    'flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors';
  const btnSecondary =
    'flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium transition-colors';

  const title = `${module.label} quiz`;

  if (submitted) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-16">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h2 className="mt-1 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{module.title || module.label}</h2>
        </div>

        <section
          className={`p-6 rounded-xl border ${
            isPassed ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-start gap-4">
            {isPassed ? (
              <Award className="w-8 h-8 text-emerald-700 shrink-0" aria-hidden="true" />
            ) : (
              <XCircle className="w-8 h-8 text-red-700 shrink-0" aria-hidden="true" />
            )}
            <div>
              <h3 className="text-xl font-semibold text-slate-900">
                {isPassed ? 'Passed' : 'Not passed yet'}
              </h3>
              <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">
                {quizScore} / {questions.length} <span className="text-lg font-medium text-slate-600">correct</span>
              </p>
              <p className="mt-2 text-[15px] text-slate-700">
                {isPassed
                  ? 'Next, write a short explanation of this section in your own words.'
                  : `You need at least ${neededCorrect} of ${questions.length} correct to continue. Review the guide, then try again.`}
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row gap-3">
            {isPassed && (
              <button onClick={onContinue} className={btnPrimary}>
                <span>Write your explanation</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            {!isPassed && (
              <button onClick={handleRetake} className={btnPrimary}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retake quiz</span>
              </button>
            )}
            <button onClick={onBackToStudy} className={btnSecondary}>
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Back to guide</span>
            </button>
            {isPassed && (
              <button onClick={handleRetake} className={btnSecondary}>
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Retake quiz</span>
              </button>
            )}
          </div>
        </section>

        {missed.length > 0 && (
          <section className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">
              Questions answered incorrectly ({missed.length})
            </h3>
            <p className="text-sm text-slate-600">
              Correct answers are not shown. Re-read the related part of the guide before retaking.
            </p>
            {missed.map(q => {
              const chosen = q.options.find(o => o.letter === selectedAnswers[keyOf(q)]);
              return (
                <div key={q.questionNumber} className="p-5 rounded-xl bg-white border border-slate-200">
                  <p className="text-sm font-semibold text-slate-500 mb-1">Question {q.questionNumber}</p>
                  <p className="text-[15px] text-slate-900 leading-relaxed">{q.stem}</p>
                  <p className="mt-3 flex items-start gap-2 text-sm text-red-800 bg-red-50 border border-red-100 rounded-lg p-3">
                    <XCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      Your answer was incorrect
                      {chosen ? `: ${chosen.letter}. ${chosen.text}` : ' (no answer)'}
                    </span>
                  </p>
                </div>
              );
            })}
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <h2 className="mt-1 text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">{module.title || module.label}</h2>
          <p className="mt-2 text-sm text-slate-600">
            {module.quiz.intro} Answer all {questions.length} questions. You need {neededCorrect} correct to pass. Answers are not shown after you submit.
          </p>
        </div>
        <button onClick={onBackToStudy} className={`${btnSecondary} shrink-0`}>
          <BookOpen className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Back to guide</span>
        </button>
      </div>

      <div>
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-medium text-slate-800">
            Question {currentIdx + 1} of {questions.length}
          </span>
          <span className="text-slate-500">{answeredCount} answered</span>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Question navigation">
          {questions.map((q, idx) => {
            const isAnswered = !!selectedAnswers[keyOf(q)];
            const isCurrent = currentIdx === idx;
            return (
              <button
                key={q.questionNumber}
                onClick={() => setCurrentIdx(idx)}
                aria-label={`Go to question ${idx + 1}${isAnswered ? ' (answered)' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`h-2 flex-1 rounded-full transition-colors ${
                  isCurrent ? 'bg-blue-700' : isAnswered ? 'bg-blue-300' : 'bg-slate-200'
                }`}
              />
            );
          })}
        </div>
      </div>

      <section className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
        <p className="text-base md:text-lg text-slate-900 leading-relaxed">{currentQ.stem}</p>

        <div className="space-y-3" role="radiogroup" aria-label="Answer options">
          {currentQ.options.map(opt => {
            const isSelected = selectedAnswers[keyOf(currentQ)] === opt.letter;
            return (
              <button
                key={opt.letter}
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelectOption(opt.letter)}
                className={`w-full text-left p-4 rounded-lg border flex items-start gap-3 transition-colors ${
                  isSelected
                    ? 'bg-blue-50 border-blue-600 ring-1 ring-blue-600'
                    : 'bg-white border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full border flex items-center justify-center text-sm font-semibold shrink-0 ${
                    isSelected ? 'bg-blue-700 border-blue-700 text-white' : 'border-slate-400 text-slate-600'
                  }`}
                >
                  {opt.letter}
                </span>
                <span className="text-[15px] text-slate-900 leading-relaxed pt-0.5">{opt.text}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => setCurrentIdx(prev => Math.max(0, prev - 1))}
            className={`${btnSecondary} ${currentIdx === 0 ? 'invisible' : ''}`}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Previous</span>
          </button>

          {currentIdx === questions.length - 1 ? (
            <button
              onClick={handleSubmitQuiz}
              disabled={!allAnswered}
              className={`${btnPrimary} ${!allAnswered ? '!bg-slate-200 !text-slate-500 cursor-not-allowed' : ''}`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>{allAnswered ? 'Submit quiz' : `Answer all questions (${answeredCount}/${questions.length})`}</span>
            </button>
          ) : (
            <button
              onClick={() => setCurrentIdx(prev => Math.min(questions.length - 1, prev + 1))}
              className={btnPrimary}
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
};