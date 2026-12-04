import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type { AdminDashboardStats } from '../types/admin.types';

export const dashboardService = {
  getAdminStatistics: async () => {
    const res = await axiosInstance.get<ApiResponse<Record<string, unknown>>>('/admin/statistics');
    return res.data;
  },

  getInstructorStatistics: async () => {
    const res = await axiosInstance.get<ApiResponse<Record<string, unknown>>>('/instructor/dashboard');
    return res.data;
  },

  getAdminDashboardOverview: async () => {
    const res = await axiosInstance.get<ApiResponse<AdminDashboardStats>>('/admin/dashboard/stats');
    return res.data;
  },
};
