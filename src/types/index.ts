export interface QuizOption {
  letter: 'A' | 'B' | 'C' | 'D' | 'E';
  text: string;
}

export interface QuizQuestion {
  questionNumber: number;
  stem: string;
  options: QuizOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D' | 'E';
}

export interface ModulePart {
  id: string; // e.g. "1.1" (unit.part)
  partNumber: number;
  title: string;
  suggestedMinutes: number;
  contentMarkdown: string;
}

/** One unit = the modules covered by one checkpoint quiz in the Word guide. */
export interface ModuleData {
  id: string; // "module-1"
  number: number;
  label: string; // e.g. "Modules 1 and 2"
  title: string; // module names, joined
  parts: ModulePart[];
  quiz: {
    intro: string;
    passingPercentage: number;
    questions: QuizQuestion[];
  };
}

export interface QuizResult {
  score: number;
  total: number;
  passed: boolean;
  attempts: number;
  answers: Record<string, string>; // questionNumber -> letter
}

export type ViewKind = 'part' | 'quiz' | 'reflection';

export interface Position {
  moduleId: string;
  partId: string;
  view: ViewKind;
}

export interface Progress {
  doctorId: string;
  doctorName: string;
  completedPartIds: string[];
  partSeconds: Record<string, number>;
  quizResults: Record<string, QuizResult>;
  reflections: Record<string, { text: string; submittedAt: string }>;
  position: Position;
  tabSwitchCount: number;
}