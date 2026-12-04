# CourseHub — Đánh Giá Kiến Trúc Hệ Thống (Architecture Review)

## 1. Xác Định Kiến Trúc Thực Tế

CourseHub được tổ chức theo mô hình **Monolithic Layered Architecture** gồm hai thành phần triển khai độc lập:

- **Backend API (`coursehub/`):** Spring Boot `3.4.0` (Java 21) chia 4 tầng rõ ràng:
  1. **Security & Filter Chain:** `SecurityConfig` -> `RateLimitFilter` -> `JwtAuthenticationFilter` + `CustomUserDetailsService` / `UserPrincipal` / `JwtAuthEntryPoint`.
  2. **Presentation Layer (`controller`):** 19 REST Controllers phục vụ 3 nhóm vai trò (`PUBLIC`/`STUDENT`, `INSTRUCTOR`, `ADMIN`) dưới `/api/v1/**`, chuẩn hóa phản hồi bằng `ApiResponse<T>` và `PageResponse<T>`.
  3. **Service Layer (`service` & `service.impl`):** 18 cặp Interface/Implementation điều phối nghiệp vụ, transaction và gọi Repository hoặc External Clients (`CloudinaryService`, `EmailService`).
  4. **Persistence Layer (`repository`, `entity`, `db/migration`):** Spring Data JPA (`JpaRepository` + `JpaSpecificationExecutor`) trên MySQL 8.0, Flyway (`V1`–`V5` + `seed-dev/V99`), kèm Redis (`StringRedisTemplate`) cho OTP, account lockout và distributed rate limiting.
- **Frontend SPA (`coursehub-frontend/`):** React `19.2.7` + TypeScript + Vite `8.1.1` + Ant Design `6.5.1`:
  - `AppRouter.tsx` điều hướng qua `AuthGuard` và `PublicOnlyRoute`.
  - `AuthContext.tsx` quản lý phiên hiện tại; `axiosInstance.ts` giữ Access Token trong bộ nhớ JS và dùng hàng đợi `pendingQueue` xử lý làm mới token khi `401`.
  - Tách lớp API service (`src/services/*.ts`) và tiện ích dùng chung (`src/utils/urlUtils.ts`, `src/utils/formatters.ts`).

> **Nhận định:** Kiến trúc phân lớp hiện tại **phù hợp với quy mô và đội ngũ phát triển của CourseHub**. Không nên tái cấu trúc sang Microservices, Hexagonal hay Clean Architecture thuần túy vì sẽ tạo chi phí boilerplate không cần thiết (`YAGNI` / `KISS`), thay vào đó cần xử lý đúng các điểm gãy trách nhiệm và trùng lặp thực tế dưới đây.

---

## 2. Đánh Giá Chi Tiết Theo Từng Tiêu Chí Kiến Trúc

### 2.1. Controller vs Service Boundaries
- **Đạt ở phần lớn Controller:** Các controller chính (`AuthController`, `CourseController`, `OrderController`, `QuizController`, `EnrollmentController`, `AdminCourseController`) đóng vai trò nhận DTO, validate `@Valid`, lấy `UserPrincipal`, gọi Service và trả `ResponseEntity`.
- **Vi phạm đã xử lý (Phase 1):**
  - Trước khi sửa, `AdminController.java:112-120` chứa logic repository trực tiếp (`courseRepository.findById` -> `setDeletedAt` -> `save`) **và** trùng URL `DELETE /api/v1/admin/courses/{courseId}` với `AdminCourseController.java:70-77` (`DELETE /api/v1/admin/courses/{id}` -> `AdminCourseServiceImpl.softDeleteCourse`).
  - *Giải pháp đã áp dụng:* Xóa endpoint trùng trong `AdminController` (chỉ giữ `AdminCourseController.softDeleteCourse`) và chuẩn hóa audit history qua Flyway `V5`.

### 2.2. Trách Nhiệm Service & Kích Thước Module
- **Service gộp nhiều trách nhiệm (`AuthServiceImpl` — ~480 dòng):** Hiện xử lý đăng ký, OTP Redis, lockout Redis, Login/Refresh Token Rotation, Forgot/Reset Password và xác thực Google Tokeninfo qua `java.net.http.HttpClient`. Các phương thức nội bộ đã dùng private helper (`normalizeEmail`, `generateOtp`, `saveOtpToRedis`, `loginOrCreateOAuthUser`, `buildAuthResponse`) nên khả năng đọc và test đơn vị vẫn ổn; chưa cần tách thành nhiều bean dịch vụ nhỏ hơn nếu không phát sinh thêm provider OAuth khác.
- **Service phân tách quá mảnh hoặc trùng lặp (`FavoriteServiceImpl` & `WishlistServiceImpl`):** Cả hai gần như giống hệt nhau về validation (`exists`, `deletedAt != null`, chặn tự thêm khóa học của mình) và mapping `CourseResponse`. Tuy nhiên giữ tách 2 nghiệp vụ (Yêu thích sau khi cân nhắc vs Wishlist) vẫn dễ hiểu cho SRS; có thể hợp nhất phần mapping sau này.
- **Technical Debt Frontend (`LearningPage.tsx` ~1,860 dòng, `InstructorLessonManagementPage.tsx` ~1,115 dòng, `AdminCourses.tsx` ~970 dòng):** Gom state của nhiều tab/modal và gọi hỗn hợp `axiosInstance` trực tiếp lẫn `services/*.ts`. Đã trích phần xử lý URL và parse YouTube/Vimeo sang [`urlUtils.ts`](../../coursehub-frontend/src/utils/urlUtils.ts) để tái sử dụng với `CourseDetail.tsx`. Phần tách nhỏ component UI hoặc `React.lazy` theo route ghi nhận là cải tiến sprint tiếp theo (P3) để không làm biến động lớn UI hiện tại.

### 2.3. DTO, Entity, Mapper & Tránh Lệch Tầng
- **Điểm mạnh:** Các Request/Response DTO tách biệt rõ; không nhận trực tiếp `@Entity` JPA từ `@RequestBody` (chặn Mass Assignment hiệu quả).
- **Vấn đề thực tế (Technical Debt):**
  1. **Rò rỉ `@Entity` từ Service ra Controller:** `CommentController` (`CommentEntity`), `ReviewController` (`ReviewEntity`), `NoteController` (`NoteEntity`) nhận trực tiếp Entity từ Service rồi tự map sang Response DTO trong Controller. Điều này buộc Controller phụ thuộc vào cấu trúc quan hệ Lazy của Entity (dễ rủi ro `LazyInitializationException` khi `spring.jpa.open-in-view=false`).
  2. **Sao chép `mapToCourseResponse` ở 6 Service:** `CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `InstructorDashboardServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl` đều tự viết hàm `mapToCourseResponse`, không thống nhất số lượng trường (`totalStudents`, `blockedBy`) và gây thừa query đếm enrollment trong vòng lặp (`N+1`). Dù `build.gradle` khai báo MapStruct `1.5.5.Final`, dự án hầu như không sử dụng.

### 2.4. Dependency Direction, Cycle & Interface Coupling
- **Không phát hiện Dependency Cycle giữa các Bean:** `TokenCleanupService` đã được tách riêng khỏi `AuthServiceImpl`, `EnrollmentService` gọi một chiều từ `QuizServiceImpl`, `NotificationService` được gọi từ `CourseServiceImpl` và `CommentServiceImpl`. Không còn `@Lazy` cần thiết giữa Service (`EnrollmentServiceImpl` không còn tiêm `CourseService`).
- **Tầng Repository:** Chỉ được gọi từ tầng Service (`AdminController` là nơi duy nhất từng tiêm `CourseRepository` và đã được loại bỏ trong Phase 1).

### 2.5. Transaction Boundaries & Consistency
- **Đặt đúng ở Service layer:** Toàn bộ nghiệp vụ ghi dùng `@Transactional` (đặc biệt `AuthServiceImpl.refreshAccessToken` dùng `@Transactional(noRollbackFor = CourseHubException.class)` để đảm bảo thu hồi toàn bộ refresh token khi phát hiện RTR breach không bị rollback; `refreshTokenRepository.findByTokenWithLock` dùng Pessimistic Write Lock tránh race condition khi làm mới đồng thời).
- **Lưu ý vận hành (`@Async` trong `EmailServiceImpl`):** `sendOtpEmail` và `sendPasswordResetEmail` chạy bất đồng bộ sau khi hàm `@Transactional` của `AuthServiceImpl` lưu DB/Redis. Cần lưu ý: nếu DB rollback hoặc SMTP thất bại ở background thread, API HTTP vẫn đã trả `200/201`. Đã bổ sung timeout SMTP `5000 ms` trong `application-prod.yml` để tránh treo thread pool gửi mail.

### 2.6. Error Handling & Security Layer Isolation
- **GlobalExceptionHandler (`controller advice`):** Gom xử lý ngoại lệ thống nhất thành `ApiResponse` JSON, giấu stacktrace trên lỗi 500. Phase 1 đã bổ sung xử lý `MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`, `IllegalArgumentException` (`400`) và `NoResourceFoundException` (`404`), cùng kiểm tra đầu vào UUID ở `ProgressController`.
- **Phân tách Auth/AuthZ:** Authentication tập trung ở `JwtAuthenticationFilter` + `SecurityConfig`; Role authorization dùng `SecurityConfig` + `@PreAuthorize`; Resource Ownership / Enrollment check nằm ở Service (đã bổ sung cho `CommentServiceImpl.getLessonComments`, `QuizServiceImpl.getQuizConfigForInstructor`, `QuizServiceImpl.getQuizConfigForStudent`).

---

## 3. Khuyến Nghị Kiến Trúc Ngắn Hạn vs Dài Hạn

| Thời điểm | Hạng mục khuyến nghị | Phạm vi & Lý do |
| --- | --- | --- |
| **Đã thực hiện (Phase 1)** | Gỡ `CourseRepository` khỏi `AdminController`; tách `urlUtils.ts` dùng chung; thêm kiểm tra ownership/enrollment trong Service cho Quiz Config & Comment; cô lập cờ `app.payment.mock-enabled` | Giải quyết xung đột route, IDOR, lỗ hổng thanh toán và XSS với thay đổi tối thiểu, không phá API |
| **Sprint tiếp theo (P2/P3)** | Tập trung hóa `CourseMapper` (dùng MapStruct sẵn có hoặc 1 component Mapper) + query gộp `enrollmentCount` | Loại bỏ 6 bản copy `mapToCourseResponse` và xử lý N+1 query ở Admin/Favorite/Wishlist/Order |
| **Sprint tiếp theo (P2/P3)** | Chuyển mapping `CommentEntity`/`ReviewEntity`/`NoteEntity` vào Service layer; chuẩn hóa FE gọi qua `src/services/*` | Giảm rủi ro `open-in-view=false` và tách biệt Presentation khỏi Domain Entity |
| **Khi tăng quy mô (P3)** | Tách nhỏ `LearningPage.tsx` và bật route-based `React.lazy()` code splitting | Đưa chunk JS từ ~1.6 MB về dưới 500 kB, cải thiện tốc độ tải đầu trên mạng di động |

