import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type {
  ChapterItem,
  CreateChapterPayload,
  CreateLessonPayload,
  LessonItem,
  UpdateResourcePayload,
} from '../types/course.types';

export const curriculumService = {
  getChapters: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<ChapterItem[]>>(
      `/instructor/courses/${courseId}/chapters`
    );
    return res.data;
  },

  createChapter: async (courseId: string, payload: CreateChapterPayload) => {
    const res = await axiosInstance.post<ApiResponse<ChapterItem>>(
      `/instructor/courses/${courseId}/chapters`,
      payload
    );
    return res.data;
  },

  updateChapter: async (chapterId: string, payload: CreateChapterPayload) => {
    const res = await axiosInstance.put<ApiResponse<ChapterItem>>(
      `/instructor/chapters/${chapterId}`,
      payload
    );
    return res.data;
  },

  deleteChapter: async (chapterId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/instructor/chapters/${chapterId}`);
    return res.data;
  },

  getLessons: async (chapterId: string) => {
    const res = await axiosInstance.get<ApiResponse<LessonItem[]>>(
      `/instructor/chapters/${chapterId}/lessons`
    );
    return res.data;
  },

  createLesson: async (chapterId: string, payload: CreateLessonPayload) => {
    const res = await axiosInstance.post<ApiResponse<LessonItem>>(
      `/instructor/chapters/${chapterId}/lessons`,
      payload
    );
    return res.data;
  },

  updateLesson: async (lessonId: string, payload: CreateLessonPayload) => {
    const res = await axiosInstance.put<ApiResponse<LessonItem>>(
      `/instructor/lessons/${lessonId}`,
      payload
    );
    return res.data;
  },

  deleteLesson: async (lessonId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/instructor/lessons/${lessonId}`);
    return res.data;
  },

  updateLessonResource: async (
    courseId: string,
    chapterId: string,
    lessonId: string,
    payload: UpdateResourcePayload
  ) => {
    const res = await axiosInstance.put<ApiResponse<LessonItem>>(
      `/instructor/courses/${courseId}/chapters/${chapterId}/lessons/${lessonId}/resource`,
      payload
    );
    return res.data;
  },
};

