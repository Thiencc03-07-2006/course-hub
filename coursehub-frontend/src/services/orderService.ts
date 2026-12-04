import axiosInstance from '../api/axiosInstance';
import type { ApiResponse, PageResponse } from '../types/api.types';
import type { OrderRecord } from '../types/course.types';

export const orderService = {
  checkout: async (courseId: string) => {
    const res = await axiosInstance.post<ApiResponse<OrderRecord>>('/orders/checkout', { courseId });
    return res.data;
  },

  completeOrder: async (orderId: string, transactionId?: string) => {
    const res = await axiosInstance.post<ApiResponse<OrderRecord>>(`/orders/${orderId}/complete`, null, {
      params: transactionId ? { transactionId } : undefined,
    });
    return res.data;
  },

  getMyOrders: async (page = 0, size = 20) => {
    const res = await axiosInstance.get<ApiResponse<PageResponse<OrderRecord>>>('/orders/me', {
      params: { page, size },
    });
    return res.data;
  },
};

