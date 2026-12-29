export type QuizDifficulty = "easy" | "medium" | "hard";
export type QuizQuestionType = "mcq" | "true_false";
export type QuizQuestionCount = 5 | 10 | 15;

/**
 * Metadata for a saved quiz set in `public.quiz_sets`.
 * Does NOT contain answer keys.
 */
export interface QuizSet {
  id: string;
  notebookId: string;
  title: string;
  difficulty: QuizDifficulty;
  questionType: QuizQuestionType;
  createdAt: string;
  questionCount?: number;
}

/**
 * Public quiz question returned by the `generate-quiz` Edge Function.
 * `correct_answer` and `explanation` are intentionally omitted until Stage 4 (`submit-quiz`).
 */
export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  difficulty: QuizDifficulty;
  questionOrder: number;
}

export interface GenerateQuizPayload {
  notebookId: string;
  questionCount: QuizQuestionCount;
  difficulty: QuizDifficulty;
  questionType: QuizQuestionType;
  topic?: string;
}

export interface GeneratedQuizSession {
  quiz: QuizSet;
  questions: QuizQuestion[];
}

export interface QuizAnswerSubmission {
  questionId: string;
  selectedAnswer: string;
}

export interface SubmitQuizPayload {
  quizId: string;
  answers: QuizAnswerSubmission[];
}

export interface QuizScore {
  correct: number;
  total: number;
  answered: number;
  percentage: number;
}

export interface QuizResultItem {
  questionId: string;
  question: string;
  options: string[];
  difficulty: QuizDifficulty;
  questionOrder: number;
  selectedAnswer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface QuizSubmissionResult {
  quizId: string;
  title: string;
  score: QuizScore;
  results: QuizResultItem[];
}
