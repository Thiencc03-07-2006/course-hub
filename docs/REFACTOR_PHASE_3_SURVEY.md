# Khảo Sát Frontend Phase 3 — CourseHub (API Services & TypeScript Contract)

**Ngày khảo sát:** 2026-12-04  
**Phạm vi:** `coursehub-frontend/src/` (65 files: `api/`, `context/`, `services/`, `types/`, `pages/`, `components/`, `utils/`)  
**Chế độ:** Read-Only Survey trước khi chỉnh sửa code.

---

## 1. Tổng Quan Kiến Trúc Frontend Trước Refactor

- **HTTP Client:** Duy nhất 1 instance `axiosInstance` tại `src/api/axiosInstance.ts` (`baseURL` từ `VITE_API_URL` hoặc `/api/v1` ở prod, `withCredentials: true` gửi HttpOnly refresh token cookie, access token lưu trong biến module RAM JS).
- **Auth State:** `src/context/AuthContext.tsx` quản lý `user`, `loading`, khởi tạo session qua `refreshAccessTokenRequest()` + `GET /users/me`, lắng nghe sự kiện `auth:logout`.
- **Services hiện có (`10` files trong `src/services/`):**
  - `authService.ts`, `adminService.ts`, `commentService.ts`, `courseService.ts`, `dashboardService.ts`, `favoriteService.ts`, `notificationService.ts`, `reportService.ts`, `reviewService.ts`, `wishlistService.ts`.
  - Lưu ý: `courseService.ts` đang ôm lẫn cả endpoint của Order (`getMyOrders`), Quiz (`reorderQuizQuestions`, `getQuizAttempts`), Instructor Students (`getInstructorStudents`) và Admin (`approveCourse`, `rejectCourse`).
- **Types hiện có (`src/types/auth.types.ts`):**
  - Chỉ có 1 file `auth.types.ts` chứa `User`, `AuthResponse`, `RegisterRequest` (đang dư `confirmPassword` so với BE `RegisterRequest.java`), `LoginRequest`, `UpdateProfileRequest`, `UserProfileResponse`, `ApiResponse<T>`.
  - `PageResponse<T>` bị đặt trong `reviewService.ts`, `NotificationPage` lặp cấu trúc phân trang trong `notificationService.ts`, và **17 inline interfaces** nằm rải rác trong `AdminCategories.tsx`, `AdminCourses.tsx`, `AdminDashboard.tsx`, `AdminUsers.tsx`, `CourseCatalog.tsx`, `CourseDetail.tsx`, `InstructorStudentsPage.tsx`, `OrderHistoryPage.tsx`, `StudentDashboard.tsx`.

---

## 2. Bảng Khảo Sát Các Lời Gọi `axiosInstance` Trực Tiếp

| File | API Call Hiện Tại | Service Tương Ứng | Type Liên Quan | Rủi Ro | Đề Xuất Sửa |
|---|---|---|---|---|---|
| `AuthContext.tsx` | `POST /auth/login`, `POST /auth/register`, `POST /auth/verify-otp`, `POST /auth/logout` | `authService` | `LoginRequest`, `RegisterRequest`, `AuthResponse` | Trung bình (Auth flow) | Gọi qua `authService`; giữ nguyên state/cookie logic |
| `AuthContext.tsx` | `GET /users/me`, `PUT /users/me` | `userService` *(thiếu)* | `UserProfileResponse`, `UpdateProfileRequest` | Trung bình | Tạo `userService.ts`, giữ nguyên `mapProfileToUser` |
| `ForgotPassword.tsx` | `POST /auth/forgot-password` | `authService.forgotPassword` *(đã có)* | `ApiResponse<void>` | Thấp | Chuyển sang `authService.forgotPassword(values.email)` |
| `ResetPassword.tsx` | `POST /auth/reset-password` | `authService.resetPassword` *(đã có)* | `ResetPasswordRequest` | Thấp | Chuyển sang `authService.resetPassword(...)` |
| `UserProfile.tsx` | `GET /users/me`, `POST /users/me/avatar`, `PUT /users/me/password` | `userService` *(thiếu)* | `UserProfileResponse`, `ChangePasswordRequest` | Thấp | Tạo `userService.ts` (`getMyProfile`, `uploadAvatar`, `changePassword`) |
| `InstructorProfileSettingsPage.tsx` | `GET /users/me`, `PUT /instructor/profile`, `POST /instructor/register` | `userService` *(thiếu)* | `UserProfileResponse`, `InstructorProfileRequest` | Thấp | Bổ sung `updateInstructorProfile`, `becomeInstructor` vào `userService.ts` |
| `InstructorProfilePage.tsx` | `GET /instructors/public/{id}`, `GET /courses/search` | `userService` + `courseService` | `UserProfileResponse`, `CourseSummary` | Thấp | Chuyển sang `userService.getInstructorPublicProfile` & `courseService.searchCourses` |
| `HomePage.tsx` | `GET /categories` | `categoryService` *(thiếu)* | `Category` | Thấp | Tạo `categoryService.ts` (`getCategories`) |
| `CourseCatalog.tsx` | `GET /categories` | `categoryService` *(thiếu)* | `Category`, `CourseSummary` | Thấp | Dùng `categoryService.getCategories()` |
| `CourseDetail.tsx` | `GET /courses/public/{slug}` | `courseService.getCourseBySlug` *(đã có)* | `CourseDetailResponse` | Thấp | Chuyển sang `courseService.getCourseBySlug(slug)` |
| `CourseDetail.tsx` | `GET /enrollments/check/{id}`, `GET /enrollments/course/{id}/details`, `POST /enrollments/{id}` | `enrollmentService` *(thiếu)* | `Enrollment` | Trung bình | Tạo `enrollmentService.ts` |
| `CourseDetail.tsx` | `POST /orders/checkout`, `POST /orders/{id}/complete` | `orderService` *(thiếu)* | `OrderRecord` | Trung bình (Payment mock guard) | Tạo `orderService.ts`, giữ nguyên mock payment guard ở Page |
| `StudentDashboard.tsx` | `GET /enrollments/me` | `enrollmentService` *(thiếu)* | `Enrollment`, `PageResponse<Enrollment>` | Thấp | Dùng `enrollmentService.getMyEnrollments()` |
| `OrderHistoryPage.tsx` | *(đã dùng `courseService.getMyOrders`)* | `orderService` *(thiếu)* | `OrderRecord`, `OrderCourseItem` | Thấp | Chuyển sang `orderService.getMyOrders` (giữ wrapper tương thích nếu cần) |
| `LearningPage.tsx` | `GET /learning/courses/{courseId}` | `enrollmentService` / `courseService` | `LearningCourseResponse` | Trung bình | Chuyển sang `enrollmentService.getLearningCourseContent(courseId)` |
| `LearningPage.tsx` | `POST /progress` | `enrollmentService` *(thiếu)* | `ProgressUpdateRequest` | Trung bình | Thêm `enrollmentService.updateProgress(courseId, lessonId)` |
| `LearningPage.tsx` | `GET /notes/course/{id}`, `POST /notes`, `PUT /notes/{id}`, `DELETE /notes/{id}` | `noteService` *(thiếu)* | `NoteItem`, `CreateNoteRequest`, `UpdateNoteRequest` | Thấp | Tạo `noteService.ts` |
| `LearningPage.tsx` | `GET /quiz/{id}/config`, `POST /quiz/{id}/attempts`, `GET /quiz/{id}/questions`, `POST /quiz/{id}/attempts/{aId}/submit` | `quizService` *(thiếu)* | `QuizConfig`, `QuizQuestion`, `QuizAttempt` | Trung bình | Tạo `quizService.ts` |
| `QuizPage.tsx` | `GET /quiz/{id}/config`, `POST /quiz/{id}/attempts`, `GET /quiz/{id}/questions`, `POST /quiz/{id}/attempts/{aId}/submit` | `quizService` *(thiếu)* | `QuizConfig`, `QuizQuestion`, `QuizAttempt` | Trung bình | Dùng `quizService` dùng chung với `LearningPage.tsx` |
| `InstructorCourseManagementPage.tsx` | `GET /categories` | `categoryService` *(thiếu)* | `Category` | Thấp | Dùng `categoryService.getCategories()` |
| `InstructorChapterManagementPage.tsx` | `GET /instructor/courses/{id}`, `GET/POST/PUT/DELETE` chapters | `courseService.getCourseById` + `curriculumService` *(thiếu)* | `Chapter`, `CreateChapterRequest` | Thấp | Tạo `curriculumService.ts` |
| `InstructorLessonManagementPage.tsx` | Chapters, Lessons CRUD, Resource `PUT`, Quiz config & questions CRUD | `curriculumService` + `quizService` *(thiếu)* | `Lesson`, `QuizConfig`, `QuizQuestion` | Trung bình | Chuyển sang `curriculumService` & `quizService` |
| `AdminCategories.tsx` | `GET /categories`, `POST/PUT/DELETE /admin/categories` | `categoryService` *(thiếu)* | `Category`, `CategoryRequest` | Thấp | Dùng `categoryService` |
| `AdminDashboard.tsx` | `GET /admin/dashboard/stats` | `dashboardService.getAdminDashboardOverview` *(đã có)* | `AdminDashboardStats` | Thấp | Dùng `dashboardService.getAdminDashboardOverview()` |
| `AdminUsers.tsx` | `GET /admin/users`, `PUT /admin/users/{id}/status`, `POST /admin/users/{id}/roles`, `DELETE /admin/users/{id}/roles/{role}` | `adminService` *(thiếu 3 method)* | `UserProfileResponse`, `PageResponse<UserProfileResponse>` | Trung bình | Bổ sung `updateUserStatus`, `addUserRole`, `removeUserRole` vào `adminService.ts` |
| `AdminCourses.tsx` | `GET /admin/courses`, `GET /admin/courses/{id}`, `PUT .../block`, `PUT .../unblock`, `PUT .../approve`, `PUT .../reject` | `adminService` + `courseService` | `AdminCourseSummary`, `AdminCourseDetail` | Trung bình | Bổ sung `getCourseDetail`, `blockCourse`, `unblockCourse` vào `adminService.ts` và tái sử dụng `courseService.approveCourse`/`rejectCourse` |

---

## 3. Khảo Sát TypeScript Types & Trùng Lặp

1. **`PageResponse<T>`**: Đang khai báo trong `reviewService.ts`, trong khi `notificationService.ts` tự khai báo `NotificationPage` và `adminService.ts` / `courseService.ts` dùng `ApiResponse<any>`. Nên đặt `PageResponse<T>` tại `src/types/api.types.ts` (kèm `ApiResponse<T>`), và re-export tại `auth.types.ts` / `reviewService.ts` nếu cần tương thích import cũ.
2. **`Review` & `RatingSummary`**: Khai báo trùng ở `reviewService.ts` và `CourseDetail.tsx` (720–738), plus `AdminCourses.tsx` (62–70). Hợp nhất vào `src/types/course.types.ts` hoặc `reviewService.ts` (`Review` đã có đủ `isEdited`, `courseId`, `courseTitle`).
3. **`Course` / `Chapter` / `Lesson` / `Category` / `Enrollment` / `Order` / `Quiz` / `Note`**: Đặt gọn trong `src/types/course.types.ts`, `src/types/learning.types.ts`, `src/types/admin.types.ts` theo phạm vi module — không dồn thành một file khổng lồ.
4. **`RegisterRequest` trong `auth.types.ts`**: Khai báo `confirmPassword: string` nhưng BE `RegisterRequest.java` chỉ nhận `{ email, password, fullName }`. Cần phản ánh đúng payload API (`email`, `password`, `fullName`), trong khi Form vẫn kiểm tra confirmPassword ở UI (`Register.tsx`).

---

## 4. Khảo Sát Auth Flow & Interceptor (`axiosInstance.ts` & `AuthContext.tsx`)

- **Access token:** Lưu trong module variable RAM JS (`let accessToken: string | null = null` ở `axiosInstance.ts`), gắn vào header `Authorization: Bearer ...` qua request interceptor.
- **Refresh token:** Lưu trong HttpOnly cookie (`withCredentials: true`). Khi startup (`useEffect` trong `AuthContext`) hoặc gặp HTTP `401`, `refreshAccessTokenRequest()` gọi `POST /auth/refresh-token` (có chống concurrent bằng `refreshPromise` + `isRefreshing` + `pendingQueue`).
- **2 điểm cần gia cố an toàn trong `axiosInstance.ts`:**
  1. Các request xếp hàng trong `pendingQueue` (dòng 105–110) khi replay `axiosInstance(originalRequest)` **chưa gắn `originalRequest._retry = true`** -> bổ sung `originalRequest._retry = true` để tránh vòng lặp retry nếu response sau refresh vẫn là 401.
  2. Khi `setAccessToken(null)` chạy (logout hoặc refresh fail), `axiosInstance.defaults.headers.common.Authorization` vẫn còn giá trị cũ -> xóa header common này khi `token === null`.

---

## 5. Nhóm Refactor Theo Độ Phức Tạp & Rủi Ro

- **Nhóm 1 — Rủi ro thấp:** `ForgotPassword.tsx`, `ResetPassword.tsx` (`authService`), `HomePage.tsx`, `CourseCatalog.tsx`, `InstructorCourseManagementPage.tsx`, `AdminCategories.tsx` (`categoryService`), `AdminDashboard.tsx` (`dashboardService`), `StudentDashboard.tsx` (`enrollmentService`), `OrderHistoryPage.tsx` (`orderService`), `UserProfile.tsx`, `InstructorProfileSettingsPage.tsx`, `InstructorProfilePage.tsx` (`userService`).
- **Nhóm 2 — Rủi ro trung bình:** `AuthContext.tsx` (`authService` + `userService`), `CourseDetail.tsx` (`courseService` + `enrollmentService` + `orderService`), `AdminUsers.tsx`, `AdminCourses.tsx` (`adminService` + `courseService`), `InstructorChapterManagementPage.tsx` (`curriculumService` + `courseService`).
- **Nhóm 3 — Page lớn / nhiều luồng:** `LearningPage.tsx` (`enrollmentService` + `noteService` + `quizService`), `QuizPage.tsx` (`quizService`), `InstructorLessonManagementPage.tsx` (`curriculumService` + `quizService`).

**Kết luận Survey:** Không có blocker hoặc thay đổi API contract nào cần xin ý kiến lại. Tiến hành triển khai Phase 3 theo từng module từ Phase 2 (Types) -> Phase 1 (Services & Pages) -> Phase 3 (Auth/Interceptor audit) -> Kiểm thử & Báo cáo.

