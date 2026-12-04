import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type { Category, CategoryRequest } from '../types/course.types';

export const categoryService = {
  getCategories: async () => {
    const res = await axiosInstance.get<ApiResponse<Category[]>>('/categories');
    return res.data;
  },

  createCategory: async (payload: CategoryRequest) => {
    const res = await axiosInstance.post<ApiResponse<Category>>('/admin/categories', payload);
    return res.data;
  },

  updateCategory: async (id: number, payload: CategoryRequest) => {
    const res = await axiosInstance.put<ApiResponse<Category>>(`/admin/categories/${id}`, payload);
    return res.data;
  },

  deleteCategory: async (id: number) => {
    const res = await axiosInstance.delete<ApiResponse<void>>(`/admin/categories/${id}`);
    return res.data;
  },
};

