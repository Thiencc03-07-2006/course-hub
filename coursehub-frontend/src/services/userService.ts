import axiosInstance from '../api/axiosInstance';
import type { ApiResponse } from '../types/api.types';
import type {
  BecomeInstructorRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
  UserProfileResponse,
} from '../types/auth.types';

export const userService = {
  getMyProfile: async () => {
    const res = await axiosInstance.get<ApiResponse<UserProfileResponse>>('/users/me');
    return res.data;
  },

  updateMyProfile: async (payload: UpdateProfileRequest) => {
    const res = await axiosInstance.put<ApiResponse<UserProfileResponse>>('/users/me', payload);
    return res.data;
  },

  uploadAvatar: async (file: File | Blob) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await axiosInstance.post<ApiResponse<string>>('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  changePassword: async (payload: ChangePasswordRequest) => {
    const res = await axiosInstance.put<ApiResponse<void>>('/users/me/password', payload);
    return res.data;
  },

  becomeInstructor: async (payload: BecomeInstructorRequest) => {
    const res = await axiosInstance.post<ApiResponse<void>>('/instructor/register', payload);
    return res.data;
  },

  updateInstructorProfile: async (payload: BecomeInstructorRequest) => {
    const res = await axiosInstance.put<ApiResponse<void>>('/instructor/profile', payload);
    return res.data;
  },

  getInstructorPublicProfile: async (instructorId: string) => {
    const res = await axiosInstance.get<ApiResponse<UserProfileResponse>>(
      `/instructors/public/${instructorId}`
    );
    return res.data;
  },
};

