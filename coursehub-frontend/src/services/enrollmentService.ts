import axiosInstance from '../api/axiosInstance';
import type { ApiResponse, PageResponse } from '../types/api.types';
import type { EnrollmentRecord } from '../types/course.types';
import type { LearningCourseResponse } from '../types/learning.types';

export const enrollmentService = {
  enrollCourse: async (courseId: string) => {
    const res = await axiosInstance.post<ApiResponse<EnrollmentRecord>>(`/enrollments/${courseId}`);
    return res.data;
  },

  getMyEnrollments: async (page = 0, size = 12) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<EnrollmentRecord>>>('/enrollments/me', {
      params: { page, size },
    });
    return res.data;
  },

  checkEnrollment: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<boolean>>(`/enrollments/check/${courseId}`);
    return res.data;
  },

  getEnrollmentDetails: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<EnrollmentRecord>>(
      `/enrollments/course/${courseId}/details`
    );
    return res.data;
  },

  getLearningCourseContent: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<LearningCourseResponse>>(
      `/learning/courses/${courseId}`
    );
    return res.data;
  },

  updateProgress: async (courseId: string, lessonId: string) => {
    const res = await axiosInstance.post<ApiResponse<void>>('/progress', { courseId, lessonId });
    return res.data;
  },
};

