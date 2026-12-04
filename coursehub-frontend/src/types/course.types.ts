export type CourseLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type CourseStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'BLOCKED'
  | 'BLOCKED_EDITED';
export type LessonType = 'VIDEO' | 'PDF' | 'TEXT' | 'QUIZ';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

export interface Category {
  id: number;
  name: string;
  slug: string;
  icon?: string;
  description?: string;
  parentId?: number;
  children?: Category[];
  courseCount?: number;
}

export interface CategoryRequest {
  name: string;
  slug?: string;
  icon?: string;
  description?: string;
  parentId?: number;
}

export interface CourseInstructorSummary {
  id: string;
  fullName: string;
  avatarUrl?: string;
  headline?: string;
}

export interface CourseCategorySummary {
  id: number;
  name: string;
  slug: string;
}

export interface BlockedBySummary {
  id: string;
  fullName: string;
  email?: string;
  avatarUrl?: string;
}

export interface LessonItem {
  id: string;
  title: string;
  orderIndex: number;
  lessonType: LessonType | string;
  isPreview: boolean;
  resourceUrl?: string;
  textContent?: string;
  durationSeconds?: number;
  isDownloadable?: boolean;
  videoStatus?: string;
  isCompleted?: boolean;
}

export interface ChapterItem {
  id: string;
  title: string;
  orderIndex: number;
  lessons?: LessonItem[];
}

export interface CourseSummary {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description?: string;
  price: number;
  thumbnailUrl?: string;
  promoVideoUrl?: string;
  level: CourseLevel | string;
  language?: string;
  status?: CourseStatus | string;
  averageRating: number;
  totalReviews: number;
  totalStudents: number;
  createdAt?: string;
  updatedAt?: string;
  rejectReason?: string;
  rejectedAt?: string;
  blockedReason?: string;
  blockedBy?: BlockedBySummary;
  blockedAt?: string;
  instructor: CourseInstructorSummary;
  category: CourseCategorySummary;
  chapters?: ChapterItem[];
  totalChapters?: number;
  totalLessons?: number;
}

export interface CreateCoursePayload {
  title: string;
  shortDescription: string;
  description?: string;
  price: number;
  categoryId: number;
  level: CourseLevel | string;
  language?: string;
  thumbnailUrl?: string | null;
}

export interface CreateChapterPayload {
  title: string;
  orderIndex?: number;
}

export interface CreateLessonPayload {
  title: string;
  lessonType: LessonType | string;
  isPreview: boolean;
}

export interface UpdateResourcePayload {
  resourceUrl?: string;
  durationSeconds?: number;
  textContent?: string;
  isDownloadable: boolean;
}

export interface EnrollmentRecord {
  id: string;
  enrollmentDate: string;
  progressPercent: number;
  status: string;
  course: CourseSummary;
}

export interface InstructorStudentItem {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentAvatarUrl?: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  enrollmentDate: string;
  progressPercent: number;
  status: string;
}

export interface OrderCourseItem {
  courseId?: string;
  courseTitle?: string;
  courseSlug?: string;
  thumbnailUrl?: string;
  price: number;
}

export interface OrderRecord {
  id: string;
  userId?: string;
  userEmail?: string;
  totalAmount: number;
  discountAmount: number;
  finalAmount: number;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  createdAt: string;
  items?: OrderCourseItem[];
}

