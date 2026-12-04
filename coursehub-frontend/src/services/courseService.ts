import axiosInstance from '../api/axiosInstance';
import type { ApiResponse, PageResponse } from '../types/api.types';
import type {
  CourseSummary,
  CreateCoursePayload,
  InstructorStudentItem,
  LessonItem,
} from '../types/course.types';
import { quizService } from './quizService';
import { orderService } from './orderService';

export const courseService = {
  searchCourses: async (params: {
    keyword?: string;
    categoryId?: number | string;
    level?: string;
    minPrice?: number | string;
    maxPrice?: number | string;
    rating?: number | string;
    language?: string;
    instructorId?: string;
    sortBy?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<CourseSummary>>>('/courses/search', {
      params,
    });
    return res.data;
  },

  getPublicStats: async () => {
    const res = await axiosInstance.get<ApiResponse<{
      totalCourses: number;
      totalStudents: number;
      totalInstructors: number;
      totalCategories: number;
    }>>('/courses/public/stats');
    return res.data;
  },

  getCourseBySlug: async (slug: string) => {
    const res = await axiosInstance.get<ApiResponse<CourseSummary>>(`/courses/public/${slug}`);
    return res.data;
  },

  createCourse: async (data: CreateCoursePayload) => {
    const res = await axiosInstance.post<ApiResponse<CourseSummary>>('/instructor/courses', data);
    return res.data;
  },

  getInstructorCourses: async (page = 0, size = 12) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<CourseSummary>>>('/instructor/courses', {
      params: { page, size },
    });
    return res.data;
  },

  getCourseById: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<CourseSummary>>(`/instructor/courses/${courseId}`);
    return res.data;
  },

  updateCourse: async (courseId: string, data: CreateCoursePayload) => {
    const res = await axiosInstance.put<ApiResponse<CourseSummary>>(`/instructor/courses/${courseId}`, data);
    return res.data;
  },

  uploadThumbnail: async (courseId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await axiosInstance.post<ApiResponse<string>>(
      `/instructor/courses/${courseId}/thumbnail`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data;
  },

  submitForReview: async (courseId: string) => {
    const res = await axiosInstance.post<ApiResponse<void>>(`/instructor/courses/${courseId}/submit`);
    return res.data;
  },

  resubmitForReview: async (courseId: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/instructor/courses/${courseId}/resubmit`);
    return res.data;
  },

  deleteCourse: async (courseId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/instructor/courses/${courseId}`);
    return res.data;
  },

  // Admin moderation endpoints
  approveCourse: async (courseId: string, note?: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/admin/courses/${courseId}/approve`, null, {
      params: { note },
    });
    return res.data;
  },

  rejectCourse: async (courseId: string, note?: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/admin/courses/${courseId}/reject`, null, {
      params: { note },
    });
    return res.data;
  },

  uploadLessonResourceFile: async (
    courseId: string,
    chapterId: string,
    lessonId: string,
    file: File
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await axiosInstance.post<ApiResponse<LessonItem>>(
      `/instructor/courses/${courseId}/chapters/${chapterId}/lessons/${lessonId}/upload`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data;
  },

  getInstructorStudents: async (params: {
    courseId?: string;
    keyword?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<InstructorStudentItem>>>(
      '/instructor/students',
      { params }
    );
    return res.data;
  },

  // Backward-compatible delegates to dedicated services
  reorderQuizQuestions: (courseId: string, lessonId: string, questionIds: string[]) =>
    quizService.reorderQuestions(courseId, lessonId, questionIds),

  getQuizAttempts: (lessonId: string) => quizService.getMyAttempts(lessonId),

  getMyOrders: (page = 0, size = 20) => orderService.getMyOrders(page, size),
};
