import type { BlockedBySummary, CourseSummary } from './course.types';
import type { QuizQuestion } from './learning.types';
import type { UserProfileResponse } from './auth.types';

export interface AdminCourseSummary {
  id: string;
  title: string;
  thumbnail?: string;
  instructor: string;
  status: string;
  createdAt: string;
  enrollmentCount: number;
  rating: number;
  blockedReason?: string;
  rejectReason?: string;
}

export interface AdminCourseLessonDetail {
  id: string;
  title: string;
  orderIndex: number;
  lessonType: string;
  isPreview: boolean;
  resourceUrl?: string;
  durationSeconds?: number;
  textContent?: string;
  isDownloadable?: boolean;
  questions?: QuizQuestion[];
}

export interface AdminCourseChapterDetail {
  id: string;
  title: string;
  orderIndex: number;
  lessons: AdminCourseLessonDetail[];
}

export interface AdminCourseReviewItem {
  id: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string;
  rating: number;
  comment: string;
  isEdited?: boolean;
  createdAt: string;
}

export interface AdminCourseDetail {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  thumbnailUrl?: string;
  promoVideoUrl?: string;
  level: string;
  language: string;
  status: string;
  averageRating: number;
  totalReviews: number;
  enrollmentCount: number;
  createdAt: string;
  updatedAt: string;
  blockedReason?: string;
  blockedBy?: BlockedBySummary | string;
  blockedAt?: string;
  rejectReason?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  instructor: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    email?: string;
  };
  category: {
    id: number;
    name: string;
    slug: string;
  };
  chapters: AdminCourseChapterDetail[];
  reviews: AdminCourseReviewItem[];
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalCourses: number;
  totalCategories: number;
  totalEnrollments: number;
  recentUsers: UserProfileResponse[];
  recentCourses: CourseSummary[];
  totalWishlist: number;
  top10FavoriteCourses: CourseSummary[];
  totalCourseReports: number;
  totalCommentReports: number;
  pendingReportsCount: number;
  resolvedReportsCount: number;
}

