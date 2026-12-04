import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type { CourseSummary } from '../types/course.types';

export const favoriteService = {
  addFavorite: async (courseId: string) => {
    const res = await axiosInstance.post<ApiResponse<void>>(`/favorites/${courseId}`);
    return res.data;
  },

  removeFavorite: async (courseId: string) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/favorites/${courseId}`);
    return res.data;
  },

  checkFavorite: async (courseId: string) => {
    const res = await axiosInstance.get<ApiResponse<boolean>>(`/favorites/${courseId}/check`);
    return res.data;
  },

  getMyFavorites: async () => {
    const res = await axiosInstance.get<ApiResponse<CourseSummary[]>>('/favorites');
    return res.data;
  },
};
