import axiosInstance from '../api/axiosInstance';
import type { ApiResponse, PageResponse } from '../types/api.types';
import type { UserProfileResponse } from '../types/auth.types';
import type { AdminCourseDetail, AdminCourseSummary } from '../types/admin.types';
import type { ReportResponse } from './reportService';

export const adminService = {
  // Report Management
  getReports: async () => {
    const res = await axiosInstance.get<ApiResponse<ReportResponse[]>>('/admin/reports');
    return res.data;
  },

  updateReportStatus: async (reportId: string, status: string) => {
    const res = await axiosInstance.patch<ApiResponse<void>>(`/admin/reports/${reportId}/status`, null, {
      params: { status },
    });
    return res.data;
  },

  // User moderation & roles
  lockUser: async (userId: string) => {
    const res = await axiosInstance.put<ApiResponse<UserProfileResponse>>(`/admin/users/${userId}/lock`);
    return res.data;
  },

  unlockUser: async (userId: string) => {
    const res = await axiosInstance.put<ApiResponse<UserProfileResponse>>(`/admin/users/${userId}/unlock`);
    return res.data;
  },

  disableUser: async (userId: string) => {
    const res = await axiosInstance.put<ApiResponse<UserProfileResponse>>(`/admin/users/${userId}/disable`);
    return res.data;
  },

  searchUsers: async (params: {
    keyword?: string;
    status?: string;
    role?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<UserProfileResponse>>>('/admin/users', {
      params,
    });
    return res.data;
  },

  getUserDetail: async (userId: string) => {
    const res = await axiosInstance.get<ApiResponse<UserProfileResponse>>(`/admin/users/${userId}`);
    return res.data;
  },

  updateUserStatus: async (userId: string, status: 'ACTIVE' | 'SOFT_LOCKED' | 'BANNED') => {
    const res = await axiosInstance.put<ApiResponse<UserProfileResponse>>(
      `/admin/users/${userId}/status`,
      null,
      { params: { status } }
    );
    return res.data;
  },

  addUserRole: async (userId: string, role: string) => {
    const res = await axiosInstance.post<ApiResponse<UserProfileResponse>>(
      `/admin/users/${userId}/roles`,
      null,
      { params: { role } }
    );
    return res.data;
  },

  removeUserRole: async (userId: string, roleName: string) => {
    const res = await axiosInstance.delete<ApiResponse<UserProfileResponse>>(
      `/admin/users/${userId}/roles/${roleName}`
    );
    return res.data;
  },

  // Course management
  getCoursesForReview: async (params?: {
    keyword?: string;
    status?: string;
    instructor?: string;
    category?: string;
    page?: number;
    size?: number;
  }) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<AdminCourseSummary>>>('/admin/courses', {
      params,
    });
    return res.data;
  },

  getCourseDetail: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<AdminCourseDetail>>(`/admin/courses/${courseId}`);
    return res.data;
  },

  blockCourse: async (courseId: string, reason: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/admin/courses/${courseId}/block`, { reason });
    return res.data;
  },

  unblockCourse: async (courseId: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/admin/courses/${courseId}/unblock`);
    return res.data;
  },

  softDeleteCourse: async (courseId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/admin/courses/${courseId}`);
    return res.data;
  },
};
