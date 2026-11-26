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
    questionCount: number;
  };
}

export interface QuizResult {
  score: number;
  total: number;
  passed: boolean;
  attempts: number;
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
  quizResults: Record<string, QuizResult>;
  reflections: Record<string, { text: string; submittedAt: string }>;
  position: Position;
}
/** A test the signed-in candidate may take, as listed by /api/test. */
export interface TestInfo {
  id: string;
  title: string;
  builtIn: boolean;
  minutes: number;
  questionCount: number;
  passPercent: number;
  maxAttempts: number;
  maxViolations: number;
  attempts: number;
  passed: boolean;
  best: { score: number; total: number } | null;
  active: boolean;
}
