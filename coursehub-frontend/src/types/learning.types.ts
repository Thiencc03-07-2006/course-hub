import type { ChapterItem, CourseSummary } from './course.types';

export interface LearningCourseResponse {
  course: CourseSummary;
  chapters: ChapterItem[];
}

export interface NoteItem {
  id: string;
  content: string;
  timestampSeconds?: number;
  createdAt: string;
  lessonId?: string;
  lessonTitle?: string;
}

export interface CreateNotePayload {
  courseId: string;
  lessonId: string;
  content: string;
  timestampSeconds?: number;
}

export interface UpdateNotePayload {
  content: string;
  timestampSeconds?: number;
}

export interface QuizConfig {
  id?: string;
  timeLimitMinutes: number;
  passingScore: number;
  maxAttempts: number;
  questionCount?: number;
  shuffleQuestions: boolean;
  shuffleAnswers: boolean;
}

export interface QuizAnswerOption {
  id?: string;
  content: string;
  orderIndex?: number;
  isCorrect?: boolean;
}

export interface QuizQuestion {
  id: string;
  content: string;
  questionType: string;
  points: number;
  orderIndex: number;
  explanation?: string;
  answers: QuizAnswerOption[];
}

export interface QuizQuestionPayload {
  content: string;
  questionType: string;
  points: number;
  orderIndex?: number;
  explanation?: string;
  answers: Array<{
    content: string;
    isCorrect: boolean;
    orderIndex: number;
  }>;
}

export interface QuizAttempt {
  id: string;
  enrollmentId: string;
  lessonId: string;
  score?: number;
  passed: boolean;
  status: string;
  answersSnapshot?: string;
  startedAt: string;
  submittedAt?: string;
}

