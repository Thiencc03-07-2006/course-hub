import axiosInstance from '../api/axiosInstance';
import type { ApiResponse, PageResponse } from '../types/api.types';

export interface NotificationItem {
  id: string;
  title: string;
  content: string;
  type: string;
  isRead: boolean;
  targetUrl?: string;
  createdAt: string;
}

export type NotificationPage = PageResponse<NotificationItem>;

export const notificationService = {
  getMyNotifications: async (page = 0, size = 20) => {
    const res = await axiosInstance.get<ApiResponse<NotificationPage>>('/notifications', {
      params: { page, size },
    });
    return res.data;
  },

  getUnreadCount: async () => {
    const res = await axiosInstance.get<ApiResponse<{ unreadCount: number }>>('/notifications/unread-count');
    return res.data;
  },

  markAsRead: async (notificationId: string) => {
    const res = await axiosInstance.put<ApiResponse<void>>(`/notifications/${notificationId}/read`);
    return res.data;
  },

  markAllAsRead: async () => {
    const res = await axiosInstance.put<ApiResponse<void>>('/notifications/read-all');
    return res.data;
  },
};
