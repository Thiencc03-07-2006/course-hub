# BÁO CÁO REFACTOR PHASE 3 — FRONTEND API SERVICES & TYPESCRIPT CONTRACT

**Dự án:** CourseHub  
**Phạm vi:** `coursehub-frontend/` (React + TypeScript + Vite)  
**Tài liệu khảo sát:** `docs/REFACTOR_PHASE_3_SURVEY.md`  
**Trạng thái:** Hoàn thành code & kiểm thử tĩnh (chưa commit/push Git theo đúng quy tắc)

---

## 1. Mục tiêu Phase 3

Chuẩn hóa kiến trúc tầng giao tiếp API và hợp đồng TypeScript ở Frontend mà không thay đổi Backend, database/migration, dependencies, UI/UX hay routing:

- Loại bỏ việc gọi `axiosInstance` trực tiếp trong `src/pages/`, `src/components/` và `src/context/`.
- Tập trung toàn bộ API calls vào `src/services/`.
- Chuẩn hóa TypeScript types/interfaces trong `src/types/` theo đúng API contract hiện có của Backend.
- Loại bỏ các type/interface trùng lặp giữa các file một cách an toàn.
- Rà soát và giữ nguyên hành vi Auth, Refresh Token, Interceptor và Error Handling (`axiosInstance.ts`, `AuthContext.tsx`), chỉ khắc phục điểm rủi ro rõ ràng nếu không làm đổi luồng nghiệp vụ.

---

## 2. Kiến trúc Frontend trước refactor

Trước Phase 3, Frontend có tình trạng phân mảnh ở tầng API và types:

- Một số màn hình đã dùng service (`AdminReviews.tsx`, `AdminReportsPage.tsx`, `AdminStatisticsPage.tsx`, `FavoritePage.tsx`, `WishlistPage.tsx`, `InstructorReviews.tsx`, `InstructorStudentsPage.tsx`, `InstructorDashboardPage.tsx`, `NotificationBell.tsx` sử dụng `reviewService`, `reportService`, `dashboardService`, `favoriteService`, `wishlistService`, `courseService`, `notificationService`).
- Tuy nhiên, `AuthContext.tsx` và 18 trang trong `src/pages/` vẫn import và gọi `axiosInstance` trực tiếp (riêng `LearningPage.tsx` có 12 lời gọi trực tiếp; `AdminCourses.tsx`, `InstructorLessonManagementPage.tsx`, `CourseDetail.tsx`, `QuizPage.tsx`, v.v. cũng gọi trực tiếp).
- Kiểu dữ liệu API (`PageResponse`, `CourseSummary`, `LessonItem`, `ChapterItem`, `OrderRecord`, `AdminCourseDetail`, `Review`, `RatingSummary`, ...) bị định nghĩa lặp lại cục bộ trong nhiều page và service, kèm nhiều chú thích `: any`.
- `RegisterRequest` trong `auth.types.ts` còn chứa `confirmPassword`, không khớp với `RegisterRequest.java` phía Backend.

---

## 3. Các vấn đề đã phát hiện

Chi tiết khảo sát được ghi nhận tại `docs/REFACTOR_PHASE_3_SURVEY.md`. Các nhóm vấn đề chính gồm:

1. **Gọi HTTP trực tiếp từ UI/Context:** `AuthContext.tsx` và 18 page gọi thẳng `axiosInstance.get/post/put/patch/delete`, làm logic endpoint và payload rải rác ngoài `src/services/`.
2. **Thiếu các service theo domain:** Thiếu các module service chuyên biệt cho `category`, `user`, `enrollment`, `order`, `note`, `curriculum` (chapter/lesson/resource), và `quiz`.
3. **Trùng lặp và thiếu chuẩn hóa TypeScript types:**
   - `PageResponse` bị khai báo trùng trong `reviewService.ts` và một số màn hình.
   - `AdminCourses.tsx` chứa 9 inline interfaces cục bộ; `CourseDetail.tsx` khai báo trùng `Review` và `RatingSummary`.
   - Nhiều service (`dashboardService.ts`, `favoriteService.ts`, `wishlistService.ts`, `notificationService.ts`, `reviewService.ts`, `adminService.ts`, `courseService.ts`) dùng `any` hoặc thiếu kiểu trả về chuẩn.
   - `RegisterRequest` gửi dư `confirmPassword` lên API `/auth/register`.
4. **Rủi ro nhỏ trong `axiosInstance.ts`:**
   - Khi `setAccessToken(null)` chạy, `axiosInstance.defaults.headers.common.Authorization` chưa được xóa dứt điểm.
   - Khi replay các request nằm trong `pendingQueue` sau khi refresh token thành công, `originalRequest._retry` chưa được đánh dấu `true` trước khi gọi lại `axiosInstance(originalRequest)`.

---

## 4. Các file đã sửa

### Hạ tầng HTTP & Context
- `coursehub-frontend/src/api/axiosInstance.ts`
- `coursehub-frontend/src/context/AuthContext.tsx`

### Types (`coursehub-frontend/src/types/`)
- `coursehub-frontend/src/types/api.types.ts` *(mới)*
- `coursehub-frontend/src/types/auth.types.ts` *(cập nhật)*
- `coursehub-frontend/src/types/course.types.ts` *(mới)*
- `coursehub-frontend/src/types/learning.types.ts` *(mới)*
- `coursehub-frontend/src/types/admin.types.ts` *(mới)*

### Services (`coursehub-frontend/src/services/`)
- `coursehub-frontend/src/services/categoryService.ts` *(mới)*
- `coursehub-frontend/src/services/userService.ts` *(mới)*
- `coursehub-frontend/src/services/enrollmentService.ts` *(mới)*
- `coursehub-frontend/src/services/orderService.ts` *(mới)*
- `coursehub-frontend/src/services/noteService.ts` *(mới)*
- `coursehub-frontend/src/services/curriculumService.ts` *(mới)*
- `coursehub-frontend/src/services/quizService.ts` *(mới)*
- `coursehub-frontend/src/services/adminService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/courseService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/dashboardService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/favoriteService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/wishlistService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/notificationService.ts` *(cập nhật)*
- `coursehub-frontend/src/services/reviewService.ts` *(cập nhật)*

### Pages (`coursehub-frontend/src/pages/` — 18 files)
- `Register.tsx`
- `ForgotPassword.tsx`
- `ResetPassword.tsx`
- `UserProfile.tsx`
- `InstructorProfileSettingsPage.tsx`
- `InstructorProfilePage.tsx`
- `HomePage.tsx`
- `CourseCatalog.tsx`
- `CourseDetail.tsx`
- `StudentDashboard.tsx`
- `OrderHistoryPage.tsx`
- `InstructorCourseManagementPage.tsx`
- `AdminCategories.tsx`
- `AdminDashboard.tsx`
- `AdminUsers.tsx`
- `AdminCourses.tsx`
- `QuizPage.tsx`
- `InstructorChapterManagementPage.tsx`
- `InstructorLessonManagementPage.tsx`
- `LearningPage.tsx`

*(Ghi chú: 20 file trong `src/pages/` nêu trên phản ánh toàn bộ các page có thay đổi trong Phase 3, bao gồm 18 page chuyển đổi lời gọi `axiosInstance` trực tiếp sang service và cập nhật type/payload đồng bộ.)*

---

## 5. Các service đã bổ sung hoặc chuẩn hóa

### Service mới bổ sung
- **`categoryService.ts`**: `getCategories`, `createCategory`, `updateCategory`, `deleteCategory`
- **`userService.ts`**: `getMyProfile`, `updateMyProfile`, `uploadAvatar`, `changePassword`, `becomeInstructor`, `updateInstructorProfile`, `getInstructorPublicProfile`
- **`enrollmentService.ts`**: `enrollCourse`, `getMyEnrollments`, `checkEnrollment`, `getEnrollmentDetails`, `getLearningCourseContent`, `updateProgress`
- **`orderService.ts`**: `checkout`, `completeOrder`, `getMyOrders`
- **`noteService.ts`**: `getNotesByCourse`, `createNote`, `updateNote`, `deleteNote`
- **`curriculumService.ts`**: `getChapters`, `createChapter`, `updateChapter`, `deleteChapter`, `getLessons`, `createLesson`, `updateLesson`, `deleteLesson`, `updateLessonResource`
- **`quizService.ts`**: `getConfig`, `getQuestions`, `startAttempt`, `submitAttempt`, `getMyAttempts`, `getInstructorConfig`, `saveInstructorConfig`, `getInstructorQuestions`, `addQuestion`, `updateQuestion`, `deleteQuestion`, `reorderQuestions`

### Service hiện có được chuẩn hóa
- **`adminService.ts`**: Chuẩn hóa kiểu với `PageResponse`, `UserProfileResponse`, `AdminCourseSummary`, `AdminCourseDetail`, `ReportResponse`; bổ sung `updateUserStatus`, `addUserRole`, `removeUserRole`, `getCourseDetail`, `blockCourse`, `unblockCourse`.
- **`courseService.ts`**: Chuẩn hóa kiểu với `PageResponse<CourseSummary>`, `CreateCoursePayload`, `LessonItem`, `InstructorStudentItem`; ủy quyền `reorderQuizQuestions`, `getQuizAttempts`, `getMyOrders` sang `quizService` / `orderService` để giữ tương thích ngược.
- **`dashboardService.ts`, `favoriteService.ts`, `wishlistService.ts`, `notificationService.ts`, `reviewService.ts`**: Thay `any` bằng `AdminDashboardStats`, `Record<string, unknown>`, `CourseSummary[]`, `PageResponse<NotificationItem>`; gỡ `PageResponse` trùng khỏi `reviewService.ts` và re-export từ `api.types.ts`.

---

## 6. Các type/interface đã hợp nhất hoặc sửa

- **`api.types.ts`**: Định nghĩa dùng chung `ApiResponse<T>` và `PageResponse<T>`.
- **`auth.types.ts`**:
  - Sửa `RegisterRequest` (loại bỏ `confirmPassword` để khớp Backend `RegisterRequest.java`).
  - Bổ sung `ChangePasswordRequest`, `InstructorProfileResponse`, `BecomeInstructorRequest`.
  - Cập nhật `UserProfileResponse` với `instructorProfile?: InstructorProfileResponse | null` và cho phép `email`/`roles`/`status`/`createdAt` ở dạng optional cho hồ sơ công khai.
  - Re-export `ApiResponse`, `PageResponse`.
- **`course.types.ts`**: Hợp nhất `CourseLevel`, `CourseStatus`, `LessonType`, `PaymentStatus`, `Category`, `CategoryRequest`, `CourseInstructorSummary`, `CourseCategorySummary`, `BlockedBySummary`, `LessonItem`, `ChapterItem`, `CourseSummary`, `CreateCoursePayload`, `CreateChapterPayload`, `CreateLessonPayload`, `UpdateResourcePayload`, `EnrollmentRecord`, `InstructorStudentItem`, `OrderCourseItem`, `OrderRecord`.
- **`learning.types.ts`**: Hợp nhất `LearningCourseResponse`, `NoteItem`, `CreateNotePayload`, `UpdateNotePayload`, `QuizConfig`, `QuizAnswerOption`, `QuizQuestion`, `QuizQuestionPayload`, `QuizAttempt`.
- **`admin.types.ts`**: Hợp nhất `AdminCourseSummary`, `AdminCourseLessonDetail`, `AdminCourseChapterDetail`, `AdminCourseReviewItem`, `AdminCourseDetail`, `AdminDashboardStats`.
- **Loại bỏ trùng lặp ở Page/Service**:
  - Gỡ 9 inline interfaces khỏi `AdminCourses.tsx`.
  - Gỡ `Review` và `RatingSummary` trùng khỏi `CourseDetail.tsx`.
  - Gỡ `PageResponse` trùng khỏi `reviewService.ts`.
  - Cải thiện type narrowing tại `HomePage.tsx` (`'fallback' in cat`, `'children' in cat`).

---

## 7. Các API call đã chuyển từ Page sang Service

- **`AuthContext.tsx`**: Chuyển 7 lời gọi `axiosInstance` trực tiếp (`login`, `register`, `verifyOtp`, `logout`, `getMyProfile` x2, `updateMyProfile`) sang `authService` và `userService`.
- **`LearningPage.tsx`**: Chuyển toàn bộ 12 lời gọi `axiosInstance` trực tiếp sang `enrollmentService`, `noteService` và `quizService`.
- **Các page còn lại**: Toàn bộ lời gọi API trong `Register.tsx`, `ForgotPassword.tsx`, `ResetPassword.tsx`, `UserProfile.tsx`, `InstructorProfileSettingsPage.tsx`, `InstructorProfilePage.tsx`, `HomePage.tsx`, `CourseCatalog.tsx`, `CourseDetail.tsx`, `StudentDashboard.tsx`, `OrderHistoryPage.tsx`, `InstructorCourseManagementPage.tsx`, `AdminCategories.tsx`, `AdminDashboard.tsx`, `AdminUsers.tsx`, `AdminCourses.tsx`, `QuizPage.tsx`, `InstructorChapterManagementPage.tsx`, `InstructorLessonManagementPage.tsx` đều đã đi qua `src/services/`.
- Kiểm tra bằng tìm kiếm trên `src/pages`, `src/components`, `src/context`: chỉ còn duy nhất `AuthContext.tsx` import `{ setAccessToken, refreshAccessTokenRequest } from '../api/axiosInstance'`; **không còn** lời gọi HTTP `axiosInstance` trực tiếp nào trong các thư mục này.

---

## 8. Các thay đổi Auth/Error Handling

- **`axiosInstance.ts`**:
  - `setAccessToken(null)` nay xóa luôn `axiosInstance.defaults.headers.common.Authorization` để tránh rò header cũ sau logout hoặc khi refresh thất bại.
  - Khi replay `pendingQueue` sau khi refresh token thành công, `originalRequest._retry = true` được gán trước khi gọi lại `axiosInstance(originalRequest)` để tránh vòng lặp retry vô hạn nếu request replay tiếp tục gặp lỗi 401.
- **`AuthContext.tsx`**: Giữ nguyên cơ chế bootstrap phiên, silent refresh qua `refreshAccessTokenRequest`, và xử lý state người dùng; các thao tác auth/profile gọi qua `authService` và `userService`.
- **`Register.tsx`**: Giữ nguyên rule kiểm tra khớp mật khẩu trên form UI, nhưng chỉ gửi các trường thuộc `RegisterRequest` lên API (không gửi `confirmPassword`).
- **`CourseDetail.tsx` & `AdminCourses.tsx`**: Giữ nguyên hoàn toàn guard mock payment (`import.meta.env.PROD || import.meta.env.VITE_ENABLE_MOCK_PAYMENT !== 'true'`) và các trạng thái khóa học `ACTIVE`/`PENDING`.

---

## 9. API Contract có được giữ nguyên không

**Có.** Toàn bộ endpoint, HTTP method, query/path parameter và cấu trúc JSON response sử dụng ở Frontend đều được giữ nguyên theo Backend hiện có:

- Không sửa đổi bất kỳ file Backend hay database migration nào.
- Các method cũ trong `courseService.ts` (`reorderQuizQuestions`, `getQuizAttempts`, `getMyOrders`) được giữ lại dưới dạng ủy quyền sang `quizService`/`orderService` để tránh gãy caller cũ.
- Thay đổi duy nhất ở payload là loại bỏ field `confirmPassword` thừa khi gọi API đăng ký trong `Register.tsx` để khớp với `RegisterRequest.java` phía Backend.

---

## 10. Các rủi ro còn tồn tại

- **Chưa chạy kiểm thử runtime với Backend/DB sống:** Toàn bộ xác minh ở Phase 3 là kiểm tra tĩnh (`oxlint`, `tsc -b`, `vite build`) và đối chiếu contract với source Backend; các luồng tương tác thực tế (login, refresh token 401 queue, checkout, quiz, upload avatar) chưa được chạy E2E trên môi trường sống trong phiên này.
- **Bundle size lớn (`1,607.86 kB`):** Do chưa tách route bằng `React.lazy()` và chưa cấu hình code splitting ở Vite.
- **79 cảnh báo lint tồn đọng:** Là các cảnh báo có sẵn từ trước (`no-unused-vars`, `exhaustive-deps`, `jsx-key`, `no-useless-escape`), không phát sinh lỗi mới.

---

## 11. Kết quả lint

Chạy `npm run lint` (`oxlint`) trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

```text
Found 79 warnings and 0 errors.
Finished in 25ms on 76 files with 103 rules using 12 threads.
```

- **Exit code:** `0` (`0 errors`, `79 warnings` có sẵn từ trước).

---

## 12. Kết quả TypeScript typecheck

Chạy `.\node_modules\.bin\tsc -b` trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

- **Exit code:** `0` (`0` lỗi TypeScript).

---

## 13. Kết quả production build

Chạy `npm run build` (`tsc -b && vite build`) trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

```text
vite v8.1.4 building client environment for production...
✓ 3190 modules transformed.
dist/index.html                   0.48 kB │ gzip: 0.31 kB
dist/assets/index-RSAllw3-.css    3.76 kB │ gzip: 1.32 kB
dist/assets/index-DmEOl8Gg.js   1,607.86 kB │ gzip: 488.05 kB
✓ built in 41.66s
```

- **Exit code:** `0`.

---

## 14. Những phần chưa refactor và lý do

1. **Không tách nhỏ các page lớn** (`LearningPage.tsx` ~1857 dòng, `InstructorLessonManagementPage.tsx` ~1116 dòng, `CourseDetail.tsx` ~1118 dòng, `AdminCourses.tsx` ~866 dòng): Ngoài phạm vi Phase 3 ("Không refactor các Component lớn chỉ vì chúng dài", chỉ tập trung tách API calls và types).
2. **Không dọn dẹp 79 `oxlint` warnings cũ và các `: any` cục bộ trong callback UI/form state** không gắn trực tiếp với API contract: Tránh sửa lan man ngoài mục tiêu chuẩn hóa API services & TypeScript contract.
3. **Không cấu hình `React.lazy()` / manual chunks cho Vite**: Tránh thay đổi cấu trúc routing/build trong Phase 3.

---

## 15. Đề xuất Phase 4

1. **Tách component & code splitting có kiểm soát:** Tách các page quá lớn (`LearningPage.tsx`, `InstructorLessonManagementPage.tsx`, `CourseDetail.tsx`, `AdminCourses.tsx`) thành các subcomponent theo feature và áp dụng `React.lazy()` cho routing để giảm kích thước bundle `1,607.86 kB`.
2. **Xử lý 79 cảnh báo `oxlint` và chuẩn hóa error helper:** Dọn dần các hook dependency warnings (`exhaustive-deps`), `jsx-key`, biến chưa dùng, và bổ sung helper chuẩn hóa trích xuất thông báo lỗi API dùng chung.
3. **Kiểm thử tích hợp/E2E:** Chạy kiểm thử end-to-end các luồng Auth/Refresh Token, Learning/Quiz, Checkout và Admin với Backend đang chạy trước khi deploy.

