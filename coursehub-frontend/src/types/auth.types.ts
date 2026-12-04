export type { ApiResponse, PageResponse } from './api.types';

export interface User {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  roles: string[];
}

export interface AuthResponse {
  accessToken: string;
  tokenType: string;
  expiresInMs: number;
  user: User;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateProfileRequest {
  fullName: string;
  phoneNumber?: string;
  bio?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface InstructorProfileResponse {
  id: string;
  headline: string;
  detailedBio: string;
  websiteUrl?: string;
  linkedinUrl?: string;
  totalStudents?: number;
  totalCourses?: number;
  averageRating?: number;
}

export interface BecomeInstructorRequest {
  headline: string;
  detailedBio: string;
  websiteUrl?: string;
  linkedinUrl?: string;
}

export interface UserProfileResponse {
  id: string;
  email?: string;
  fullName: string;
  phoneNumber?: string;
  avatarUrl?: string;
  bio?: string;
  status?: string;
  roles?: string[];
  createdAt?: string;
  instructorProfile?: InstructorProfileResponse | null;
}
