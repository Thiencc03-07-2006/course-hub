import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type {
  QuizAttempt,
  QuizConfig,
  QuizQuestion,
  QuizQuestionPayload,
} from '../types/learning.types';

export const quizService = {
  // Student quiz taking
  getConfig: async (lessonId: string) => {
    const res = await axiosInstance.get<ApiResponse<QuizConfig>>(`/quiz/${lessonId}/config`);
    return res.data;
  },

  getQuestions: async (lessonId: string) => {
    const res = await axiosInstance.get<ApiResponse<QuizQuestion[]>>(`/quiz/${lessonId}/questions`);
    return res.data;
  },

  startAttempt: async (lessonId: string) => {
    const res = await axiosInstance.post<ApiResponse<QuizAttempt>>(`/quiz/${lessonId}/attempts`);
    return res.data;
  },

  submitAttempt: async (
    lessonId: string,
    attemptId: string,
    selectedAnswers: Record<string, string[]>
  ) => {
    const res = await axiosInstance.post<ApiResponse<QuizAttempt>>(
      `/quiz/${lessonId}/attempts/${attemptId}/submit`,
      { selectedAnswers }
    );
    return res.data;
  },

  getMyAttempts: async (lessonId: string) => {
    const res = await axiosInstance.get<ApiResponse<QuizAttempt[]>>(`/quiz/${lessonId}/attempts`);
    return res.data;
  },

  // Instructor quiz management
  getInstructorConfig: async (courseId: string, lessonId: string) => {
    const res = await axiosInstance.get<ApiResponse<QuizConfig>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/config`
    );
    return res.data;
  },

  saveInstructorConfig: async (courseId: string, lessonId: string, config: QuizConfig) => {
    const res = await axiosInstance.post<ApiResponse<QuizConfig>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/config`,
      config
    );
    return res.data;
  },

  getInstructorQuestions: async (courseId: string, lessonId: string) => {
    const res = await axiosInstance.get<ApiResponse<QuizQuestion[]>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/questions`
    );
    return res.data;
  },

  addQuestion: async (courseId: string, lessonId: string, payload: QuizQuestionPayload) => {
    const res = await axiosInstance.post<ApiResponse<QuizQuestion>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/questions`,
      payload
    );
    return res.data;
  },

  updateQuestion: async (
    courseId: string,
    lessonId: string,
    questionId: string,
    payload: QuizQuestionPayload
  ) => {
    const res = await axiosInstance.put<ApiResponse<QuizQuestion>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/questions/${questionId}`,
      payload
    );
    return res.data;
  },

  deleteQuestion: async (courseId: string, lessonId: string, questionId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/questions/${questionId}`
    );
    return res.data;
  },

  reorderQuestions: async (courseId: string, lessonId: string, questionIds: string[]) => {
    const res = await axiosInstance.put<ApiResponse<void>>(
      `/instructor/courses/${courseId}/lessons/${lessonId}/quiz/questions/reorder`,
      { questionIds }
    );
    return res.data;
  },
};

