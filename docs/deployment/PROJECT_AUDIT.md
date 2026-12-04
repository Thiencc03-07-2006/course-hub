# CourseHub — Project Audit Report (Phase 0)

> **Audit Date:** 2026-12-04  
> **Repository:** `HN_KS24_CNTT2_CaoChiThien-Example_Project_Holiday-CourseHub`  
> **Reference SRS:** `CourseHub_Final_SRS.docx` (Version 1.0, `SRS-COURSEHUB-2026-001`)  
> **Scope:** Khảo sát thực tế toàn bộ Frontend, Backend, Database, Hạ tầng và đối chiếu nghiệp vụ với SRS trước khi chỉnh sửa code.

---

## 1. Tóm tắt điều hành (Executive Summary)

CourseHub hiện có nền tảng kỹ thuật khá đầy đủ theo kiến trúc Client-Server tách biệt:
- **Frontend (`coursehub-frontend/`):** React 19.2.7 + TypeScript 6.0.2 + Vite 8.1.1 + Ant Design 6.5.1 + React Router 7.18.1 + Axios 1.18.1.
- **Backend (`coursehub/`):** Java 21 (Gradle 9.5.1 wrapper) + Spring Boot 3.4.0 + Spring Security (Stateless JWT + Refresh Token Rotation) + Spring Data JPA + Flyway + Redis + Cloudinary.
- **Database (`database/` & `coursehub/src/main/resources/db/migration/`):** MySQL 8.x với **27 bảng** chuẩn hóa (`V1`–`V4`).
- **Hạ tầng local:** `docker-compose.yml` chạy MySQL 8.0 (port `3307:3306`) và Redis 7.0-alpine (`6379:6379`), kèm `start.bat` / `start.sh`.

**Trạng thái chạy thực tế tại thời điểm khảo sát:**
- **Backend tests (`./gradlew.bat test --no-daemon`):** **PASS** (123 tests, 0 failures, 0 errors, 0 skipped — chạy trên H2 in-memory `MODE=MySQL`, `flyway.enabled=false`).
- **Frontend build (`npm run build`) & lint (`npm run lint`):** **FAIL** do chưa cài đặt `node_modules` (`tsc -b` báo thiếu type definitions `vite/client`, `node`; `oxlint` chưa có trong `.bin`).

**Các lỗ hổng nghiêm trọng nhất cần xử lý trước khi lên Production:**
1. **Critical Security — Auth Bypass qua Mock OAuth2:** `POST /api/v1/auth/oauth2/mock` nằm trong `PUBLIC_URLS` (`/api/v1/auth/**`) và cho phép đăng nhập bất kỳ email nào (kể cả `admin@coursehub.com`) mà không xác thực token Google hay mật khẩu.
2. **Critical Security — Secrets lộ trong Git:** `coursehub/src/main/resources/application.yml` hardcode fallback cho `CLOUDINARY_API_SECRET`, `CLOUDINARY_API_KEY`, `JWT_SECRET`, `DB_PASSWORD`, và `docker-compose.yml` hardcode `MYSQL_ROOT_PASSWORD=12345678`. Ngoài ra `spring.profiles.active: dev` đang bật mặc định ở `application.yml` và `application.properties`, khiến server tự bật mock email (`mock-otp: "123456"`), docker-compose lifecycle và log SQL TRACE nếu quên override profile.
3. **High Security — Broken Access Control / IDOR:**
   - `QuizServiceImpl.submitQuizAttempt` không kiểm tra `attempt.enrollment.user.id == studentId` và `attempt.lesson.id == lessonId`.
   - `QuizController.getConfigForInstructor` không kiểm tra quyền sở hữu khóa học của giảng viên.
   - `EnrollmentServiceImpl.completeLesson` không kiểm tra `lesson.chapter.course.id == courseId`.
   - `CurriculumServiceImpl.getCurriculumByCourseId` không kiểm tra trạng thái `PUBLISHED` hoặc `deletedAt IS NULL` khi guest/student xem `/api/v1/courses/public/{courseId}/curriculum`.
   - `SecurityConfig` cấu hình `.requestMatchers(PUBLIC_URLS).permitAll()` (không giới hạn GET) sau `.requestMatchers(HttpMethod.GET, PUBLIC_URLS).permitAll()`, và Actuator exposes `env`, `configprops`, `metrics` cho bất kỳ user nào đã đăng nhập.
   - `JwtAuthenticationFilter` không kiểm tra trạng thái `enabled` / `accountNonLocked` của `UserPrincipal`, và `AuthServiceImpl.refreshAccessToken` không kiểm tra user bị `BANNED` / `SOFT_LOCKED` / `DELETED`.
   - `LearningPage.tsx` render HTML bằng `dangerouslySetInnerHTML` không có sanitize (rủi ro Stored XSS từ nội dung bài TEXT của giảng viên).
4. **Nghiệp vụ còn thiếu / Lỗi luồng người dùng:**
   - **Học viên không thể đăng ký làm Giảng viên:** `/instructor/*` bị khóa bởi `allowedRoles={['ROLE_INSTRUCTOR']}` trong `AppRouter.tsx`, chưa có route hay nút đăng ký cho `ROLE_STUDENT`.
   - **Giảng viên thiếu chức năng Quản lý học viên & theo dõi tiến độ** (chưa có API/UI xem danh sách học viên đăng ký và tiến độ từng học viên trong khóa học của mình).
   - **Upload Video/PDF bài học chưa có:** `CurriculumController` chỉ nhận URL JSON (`UpdateResourceRequest`), không có endpoint upload file media cho bài học; `multipart.max-file-size` đang giới hạn `10MB`.
   - **Hệ thống Thông báo (Notifications) chưa hoàn chỉnh:** Có bảng `notifications`, `NotificationEntity`, `NotificationRepository`, `NotificationService` (đã gửi thông báo khi duyệt/từ chối khóa học và reply comment), nhưng **thiếu hoàn toàn `NotificationController` và UI chuông thông báo**.
   - **Chứng chỉ / Xuất báo cáo:** `build.gradle` khai báo `itext-core`, `html2pdf`, `poi-ooxml`, `thymeleaf`, và `src/test/resources/application.yml` có `app.certificate.*`, nhưng thư mục `templates/` và module chứng chỉ chưa tồn tại.
   - **Review 30% rule & Report Auto-Escalate:** SRS yêu cầu `progressPercent >= 30%` mới được đánh giá (`AppConstants.REVIEW_MIN_PROGRESS_PERCENT = 30.0`), nhưng `ReviewServiceImpl` chỉ kiểm tra `completedLessons > 0`. SRS yêu cầu `auto-escalate` khi `>= 5` reports, nhưng `ReportServiceImpl` chưa xử lý.
   - **Bug thống kê Dashboard:** `InstructorDashboardServiceImpl` dùng `wishlistRepository` cho `totalFavorites` và `topFavoriteCourses`; `AdminServiceImpl.getSystemStatistics` tải toàn bộ `enrollments` vào memory và cộng `course.price` thay vì query doanh thu thực tế từ `orders` (`COMPLETED`).
   - **Bug Frontend nghiêm trọng:** `.show-mobile` không tồn tại trong `index.css` làm mất nút menu trên mobile; `LearningPage` sidebar cố định `300px` không responsive trên mobile; `AdminUsers` đặt tiêu đề `color: '#fff'` trên nền trắng; `courseService.uploadThumbnail` gửi header sai `'Content-Type': 'multipart-form-data'`; `Login.tsx` hardcode check `admin@coursehub.com`; `HomePage.tsx` hiển thị số liệu & danh mục tĩnh.

---

## 2. Khảo sát chi tiết Frontend (`coursehub-frontend`)

### 2.1. Công nghệ & Phiên bản (`package.json`)
| Thành phần | Công nghệ / Phiên bản | Ghi chú |
|---|---|---|
| Core Framework | `react` `^19.2.7`, `react-dom` `^19.2.7` | React 19 |
| Language | `typescript` `~6.0.2` | Cấu hình strict (`noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`) |
| Build Tool | `vite` `^8.1.1`, `@vitejs/plugin-react` `^6.0.3` | Chưa có proxy config, chưa có `vercel.json` |
| UI Library | `antd` `^6.5.1`, `@ant-design/icons` `^6.3.2`, `lucide-react` `^1.24.0` | Light Theme qua `ConfigProvider` |
| Routing | `react-router-dom` `^7.18.1` | Dùng `BrowserRouter` |
| HTTP Client | `axios` `^1.18.1` | Instance tùy biến tại `src/api/axiosInstance.ts` |
| Validation / Form | `react-hook-form` `^7.81.0`, `zod` `^4.4.3`, `@hookform/resolvers` `^5.4.0` | Khai báo trong `package.json`, nhưng thực tế các trang đang dùng **AntD Form rules** |
| Toast / Notify | `react-hot-toast` `^2.6.0` | Khai báo trong `package.json`, nhưng thực tế các trang dùng `antd` `message.*` |
| Linter | `oxlint` `^1.71.0` | `.oxlintrc.json` cấu hình `react/rules-of-hooks` |

### 2.2. Cấu trúc thư mục & Component
- `src/components/common/Layout/`: `Header.tsx`, `Footer.tsx`, `Sidebar.tsx`.
- `src/components/common/UI/`: `Avatar.tsx`, `Button.tsx`, `Card.tsx`, `EmptyState.tsx`, `Input.tsx`, `Loading.tsx`, `Modal.tsx`, `Pagination.tsx`, `Select.tsx`, `Table.tsx`.
- `src/context/`: `AuthContext.tsx` (lưu `user` trong React state, khôi phục session qua `/auth/refresh-token` lúc khởi động).
- `src/api/`: `axiosInstance.ts` (lưu `accessToken` in-memory, `withCredentials: true`, response interceptor tự động refresh token khi gặp `401` kèm hàng đợi `pendingQueue`).
- `src/services/`: `adminService.ts`, `authService.ts`, `commentService.ts`, `courseService.ts`, `dashboardService.ts`, `favoriteService.ts`, `reportService.ts`, `reviewService.ts`, `wishlistService.ts`.
- `src/types/`: `auth.types.ts` (thiếu file types riêng cho course, curriculum, quiz, order, report — các trang đang dùng `any` khá nhiều).

### 2.3. Router & Phân quyền Frontend (`AppRouter.tsx`)
- **Public Routes:** `/`, `/courses`, `/courses/:slug`, `/instructors/public/:instructorId`.
- **PublicOnlyRoute (redirect nếu đã login):** `/login`, `/register`, `/verify-otp`, `/forgot-password`, `/reset-password`.
- **Student Routes (`ROLE_STUDENT`, `ROLE_INSTRUCTOR`):** `/dashboard`, `/my-courses` (render cùng `StudentDashboard`), `/profile`, `/wishlist`, `/favorites`, `/learning/course/:courseId`, `/quizzes/:quizId/take`.
- **Instructor Routes (`ROLE_INSTRUCTOR`):** `/instructor/dashboard`, `/instructor/courses`, `/instructor/courses/:courseId/chapters`, `/instructor/courses/:courseId/chapters/:chapterId/lessons`, `/instructor/reviews`, `/instructor/profile`.
- **Admin Routes (`ROLE_ADMIN`):** `/admin/dashboard`, `/admin/users`, `/admin/categories`, `/admin/courses`, `/admin/reviews`, `/admin/reports`, `/admin/statistics`.
- **Error Routes:** `/403`, `/500`, `/404`, `*`.

### 2.4. Danh sách trang hiện có & Lỗ hổng UI/UX / Chức năng
| Nhóm | Trang / File | Vấn đề thực tế phát hiện |
|---|---|---|
| Auth | `Login.tsx` | Hardcode `values.email.toLowerCase() === 'admin@coursehub.com'` để redirect `/admin/dashboard` (sai khi Admin có email khác hoặc giảng viên đăng nhập); thiếu nút đăng nhập Google OAuth2; checkbox "Ghi nhớ" không gắn logic. |
| Auth | `VerifyOtp.tsx` | Thiếu chức năng **Gửi lại mã OTP (Resend OTP)** theo SRS UC-AUTH-02. |
| Auth | `ResetPassword.tsx` | Không tự động đọc `?token=...` từ URL query param (người dùng click link trong email vẫn phải tự copy-paste token UUID!). |
| Public | `HomePage.tsx` | Số liệu thống kê (`500+`, `50K+`, `200+`, `4.8`), danh mục (`120 khóa học`,...) đều hardcode tĩnh; click danh mục chỉ chuyển `/courses` không lọc theo danh mục; thiếu danh sách khóa học nổi bật từ API. |
| Public | `CourseCatalog.tsx` | Không đọc/đồng bộ query params trên URL; thiếu bộ lọc khoảng giá (`minPrice`, `maxPrice`), ngôn ngữ (`language`), mức đánh giá tối thiểu (`rating`), và sort `popular`. |
| Public | `CourseDetail.tsx` | Chưa hỗ trợ xem thử bài học `isPreview = true` ngay trên trang chi tiết; chưa link tên giảng viên tới `/instructors/public/:instructorId`; điều kiện hiện nút "Viết đánh giá" dùng `progressPercent > 0` không khớp 30% của SRS; chưa hiện thanh tiến độ nếu đã đăng ký; Modal thanh toán giả lập chưa validate thẻ hoặc chọn phương thức. |
| Student | `StudentDashboard.tsx` | Không hiển thị badge hoàn thành (`COMPLETED`) hay nút "Vào học ngay" trực tiếp (bấm card lại dẫn về trang chi tiết khóa học); không phân trang, tìm kiếm hay lọc theo trạng thái. |
| Student | `LearningPage.tsx` | Sidebar cố định `width: 300px` gây vỡ layout trên mobile; không tự động mở bài học đầu tiên/chưa hoàn thành; không có nút "Bài trước / Bài tiếp theo"; `dangerouslySetInnerHTML` cho bài `TEXT` không sanitize (XSS); ghi chú (`Notes`) gửi thừa `courseId`, lỗi khi chưa chọn bài (`lessonId: null`), không lấy `timestampSeconds` từ video player; chưa xem được lịch sử các lần làm Quiz. |
| Student | `QuizPage.tsx` | Nền header đếm ngược dùng màu tối `#141b2d` lạc tông Light Theme; trang `/quizzes/:quizId/take` trùng lặp với Quiz inline trong `LearningPage`. |
| Student | `WishlistPage.tsx` / `FavoritePage.tsx` | Layout gần giống nhau; `FavoritePage` thiếu nút xem/đăng ký nhanh; thông tin ngày lưu lấy `course.createdAt` (ngày tạo khóa học) thay vì thời điểm user lưu. |
| Student | `UserProfile.tsx` | Không có tính năng đổi mật khẩu hoặc link/nút đăng ký trở thành Giảng viên. |
| Instructor | `InstructorProfileSettingsPage.tsx` | Hỗ trợ đăng ký làm Giảng viên (`POST /instructor/register`), nhưng bị chặn bởi route guard `ROLE_INSTRUCTOR` khiến `ROLE_STUDENT` không vào được! |
| Instructor | `InstructorCourseManagementPage.tsx` | Modal tạo mới không cho upload file thumbnail trực tiếp (chỉ nhập URL); hàm `courseService.uploadThumbnail` đặt sai header `'Content-Type': 'multipart-form-data'`; thông báo lỗi ghi nhầm 2MB (backend cho 5MB); thiếu nút/trang quản lý học viên; không lọc/tìm kiếm/phân trang khóa học. |
| Instructor | `InstructorLessonManagementPage.tsx` | Không hỗ trợ upload file Video/PDF lên Cloudinary (chỉ cho dán URL); Rich Text Editor dùng `document.execCommand` deprecated và `window.prompt`; đổi vị trí câu hỏi Quiz gọi tuần tự N requests `PUT`. |
| Instructor | `InstructorDashboardPage.tsx` | Top courses table dùng `rowKey="id"` trong khi item trả về `{ course: { id }, favoriteCount }` gây trùng key React. |
| Admin | `AdminUsers.tsx` | Tiêu đề `Quản lý Người dùng` đặt `color: '#fff'` trên nền trắng (tàng hình); bảng không có `scroll={{ x: ... }}` nên tràn trên màn hình nhỏ; thiếu nút Khóa tạm (`SOFT_LOCKED`) dù backend có endpoint `/lock`, `/unlock`. |
| Admin | `AdminCourses.tsx` | Lỗi `rowKey`/status không nhất quán (`ACTIVE`/`PENDING` ở `AdminCourseController` vs `PUBLISHED`/`PENDING_REVIEW` ở `AdminDashboard`); không hỗ trợ xóa mềm khóa học trên UI; tab Đánh giá dùng avatar placeholder `https://joeschmoe.io/api/v1/random` (chết). |
| Layout | `Header.tsx` & `index.css` | `Header.tsx` dùng class `show-mobile` nhưng `index.css` không định nghĩa `.show-mobile`, khiến nút hamburger trên mobile bị `display: none` vĩnh viễn! |
| Build | `App.css` | Chứa CSS mẫu mặc định của Vite (`#center`, `#next-steps`, `.hero`) không dùng tới. |

---

## 3. Khảo sát chi tiết Backend (`coursehub`)

### 3.1. Công nghệ & Phiên bản (`build.gradle`)
- **Java Toolchain:** Java 21 (chạy qua Gradle wrapper `9.5.1`).
- **Spring Boot:** `3.4.0` (`spring-boot-starter-web`, `data-jpa`, `data-redis`, `security`, `validation`, `mail`, `thymeleaf`, `actuator`, `oauth2-client`).
- **Database & Migration:** `mysql-connector-j`, `flyway-core`, `flyway-mysql`, `h2` (test).
- **Security & Auth:** `jjwt` `0.12.5` (HS256).
- **Docs & Utilities:** `springdoc-openapi-starter-webmvc-ui` `2.7.0`, `mapstruct` `1.5.5.Final`, `cloudinary-http44` `1.36.0`, `itext-core` `8.0.4`, `html2pdf` `5.0.4`, `poi` / `poi-ooxml` `5.2.5`, `lombok`.

### 3.2. Cấu trúc Controller / Service / Repository
- **19 Controllers** dưới `com.coursehub.controller`:
  `AdminController`, `AdminCourseController`, `AdminModerationController`, `AuthController`, `CategoryController`, `CommentController`, `CommentReportController`, `CourseController`, `CourseReportController`, `CurriculumController`, `EnrollmentController`, `FavoriteController`, `InstructorController`, `NoteController`, `OrderController`, `ProgressController`, `QuizController`, `ReviewController`, `UserController`, `WishlistController` (tổng **20** file controller).
- **21 Service interfaces** & **20 implementations** trong `service/impl/`.
- **26 Repositories** trong `repository/` (kế thừa `JpaRepository` và `JpaSpecificationExecutor`).
- **29 Entity / ID classes** trong `entity/`.

### 3.3. Authentication, Authorization & Security Findings
1. **Authentication Flow:**
   - Đăng ký (`POST /api/v1/auth/register`) -> lưu User trạng thái `PENDING_VERIFICATION` -> lưu OTP 6 số (sinh bằng `new Random()`, nên đổi sang `SecureRandom`) vào Redis TTL 5 phút -> gửi email (hoặc log console nếu `app.dev.mock-email=true`).
   - Xác thực OTP (`POST /api/v1/auth/verify-otp`) -> sai 3 lần xóa OTP.
   - Đăng nhập (`POST /api/v1/auth/login`) -> khóa tạm 15 phút trên Redis sau 5 lần sai -> trả Access Token (15 phút) trong JSON + Refresh Token UUID (7 ngày) trong HTTP-Only Cookie `refreshToken` (`Path=/api/v1/auth`, `Secure=false` hardcoded!).
   - Refresh Token Rotation (`POST /api/v1/auth/refresh-token`) -> có Pessimistic Lock (`findByTokenWithLock`) và phát hiện reuse token thu hồi toàn bộ token của user.
2. **Các lỗ hổng Security đã kiểm tra thực tế:**
   - **CRITICAL — Mock OAuth2 Endpoint công khai (`AuthController.java:126`):** `POST /api/v1/auth/oauth2/mock` nhận `{ provider, email, name }` từ client và phát hành JWT ngay lập tức cho bất kỳ email nào đang có trong DB (bao gồm Admin/Instructor) mà không xác thực gì.
   - **HIGH — Cookie `Secure=false` & thiếu `SameSite` (`AuthController.java:141-155`):** Trên production HTTPS cross-origin (Frontend trên Vercel `https://domain`, Backend trên `https://api.domain`), cookie `refreshToken` hiện dùng `jakarta.servlet.http.Cookie` với `setSecure(false)` và không đặt `SameSite=None` -> ** trình duyệt sẽ chặn/không gửi cookie cross-site khi deploy Vercel + API subdomain!**
   - **HIGH — `SecurityConfig.java:71-72`:**
     ```java
     .requestMatchers(HttpMethod.GET, PUBLIC_URLS).permitAll()
     .requestMatchers(PUBLIC_URLS).permitAll()
     ```
     Dòng 72 cho phép mọi HTTP method (POST/PUT/DELETE) vào `PUBLIC_URLS` vượt qua HTTP security filter (phải dựa hoàn toàn vào `@PreAuthorize`). Cần chỉ định chính xác method cho từng endpoint công khai.
   - **HIGH — CORS hardcoded (`SecurityConfig.java:105-109`):** Chỉ cho phép `http://localhost:3000`, `http://localhost:5173`, `https://coursehub.com`. Cần đọc danh sách allowed origins từ environment variable (`CORS_ALLOWED_ORIGINS`).
   - **HIGH — IDOR & Ownership Checks còn thiếu:**
     - `QuizServiceImpl.submitQuizAttempt`: không kiểm tra `attempt` thuộc về `studentId` và `lessonId`.
     - `QuizController.getConfigForInstructor`: không kiểm tra `courseId` thuộc quyền sở hữu instructor và `lessonId` thuộc `courseId`.
     - `EnrollmentServiceImpl.completeLesson`: không kiểm tra `lesson` thuộc về `courseId`.
     - `CurriculumServiceImpl.getCurriculumByCourseId`: không chặn truy cập khóa học chưa `PUBLISHED` hoặc đã `deletedAt != null`.
     - `NoteServiceImpl.createNote`: không kiểm tra lesson thuộc khóa học chưa bị xóa; `QuizServiceImpl.getQuizQuestionsForStudent` không kiểm tra course `PUBLISHED` / chưa xóa.
   - **HIGH — User status không được enforce lại trên JWT & Refresh Token:**
     - `JwtAuthenticationFilter` không kiểm tra `userDetails.isEnabled() && userDetails.isAccountNonLocked()`.
     - `AuthServiceImpl.refreshAccessToken` không kiểm tra `user.getStatus()` (`BANNED`, `SOFT_LOCKED`, `DELETED`).
     - `AuthServiceImpl.login` không kiểm tra `UserStatus.SOFT_LOCKED` và `passwordHash == null` (khi tài khoản OAuth2 đăng nhập bằng mật khẩu).
   - **MEDIUM — Actuator & Swagger:** `application.yml` expose `env, configprops, metrics` qua web mà `/actuator/**` chỉ yêu cầu `authenticated()` (mọi student đều xem được `env`/`configprops`). Cần giới hạn chỉ `/actuator/health` public và các endpoint quản trị yêu cầu `ADMIN` hoặc tắt `env`/`configprops` ở prod.
   - **MEDIUM — Rate Limiting:** Chưa có rate limiting cho API công khai/auth (`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/verify-otp`).
   - **MEDIUM — Upload Validation:** `UserServiceImpl.uploadAvatar` và `CourseServiceImpl.uploadThumbnail` chỉ kiểm tra `file.getContentType()` (dễ giả mạo header) thay vì kiểm tra thêm magic bytes / extension và giới hạn upload tài liệu/video bài học.
   - **LOW — GlobalExceptionHandler:** Chưa xử lý `IllegalArgumentException`, `MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`, `MaxUploadSizeExceededException`, `HttpMessageNotReadableException` -> rơi vào `500 INTERNAL_SERVER_ERROR` thay vì `400 Bad Request`.

### 3.4. Các nghiệp vụ còn thiếu hoặc sai lệch so với code & SRS
1. **Resend OTP:** Chưa có API gửi lại OTP cho tài khoản `PENDING_VERIFICATION`.
2. **Đổi mật khẩu (`PUT /api/v1/users/me/password`):** User đã đăng nhập chưa thể đổi mật khẩu trong trang hồ sơ.
3. **Upload Media cho Bài học (Video/PDF):** Chưa có endpoint upload file lên Cloudinary cho bài học; `multipart.max-file-size` đang là 10MB.
4. **Quản lý học viên phía Giảng viên:** Giảng viên chưa có API xem danh sách học viên đang học các khóa của mình và tiến độ của từng người.
5. **Notification API:** Đã có entity + repository + service nhưng thiếu `NotificationController` (`GET /api/v1/notifications`, `GET /unread-count`, `PATCH /{id}/read`, `PATCH /read-all`).
6. **Lịch sử làm bài Quiz & chi tiết câu hỏi:** Học viên chưa có API lấy lịch sử các lần làm bài (`QuizAttemptEntity`) để xem lại kết quả.
7. **Review rule >= 30%:** `ReviewServiceImpl` kiểm tra `completedLessons == 0` thay vì `enrollment.getProgressPercent() < 30.0` như `AppConstants.REVIEW_MIN_PROGRESS_PERCENT` và SRS UC-SOCIAL-01.
8. **Report Auto-Escalate & Unique Constraint conflict:**
   - `ReportServiceImpl` chưa tự động chuyển các report của cùng target lên `AUTO_ESCALATED` khi số lượng đạt `>= 5` (`AppConstants.REPORT_AUTO_ESCALATE_THRESHOLD`).
   - Bảng `reports` có `CREATE UNIQUE INDEX idx_reports_unique_per_reporter ON reports(reporter_id, reportable_type, reportable_id)`, trong khi `ReportServiceImpl` chỉ kiểm tra `...AndStatus(..., PENDING)`, dễ gây lỗi DB `500` nếu user báo cáo lại sau khi report trước đã `RESOLVED`/`REJECTED`.
9. **Thanh toán (`OrderController` / `OrderServiceImpl`):** Dùng mock checkout -> complete; chưa kiểm tra đã tồn tại đơn `PENDING` hoặc chặn giảng viên tự mua khóa học của mình; chưa có trang lịch sử đơn hàng của học viên (`GET /api/v1/orders/me`).
10. **Hiệu năng truy vấn (N+1):** `CourseServiceImpl.mapToCourseResponse` gọi `enrollmentRepository.countByCourseId` và `course.getChapters().size()` cho từng item trong danh sách; `AdminServiceImpl.getSystemStatistics` tải toàn bộ `enrollments` vào RAM bằng `findAll()` để tính doanh thu.

---

## 4. Khảo sát chi tiết Database (`database/` & `db/migration/`)

### 4.1. Schema, Bảng & Quan hệ
- **Hệ quản trị:** MySQL 8.x (`InnoDB`, `utf8mb4`, `utf8mb4_unicode_ci`), khóa chính UUID lưu dạng `VARCHAR(36)` (`@JdbcTypeCode(Types.VARCHAR)`), `roles` và `categories` dùng `BIGINT AUTO_INCREMENT`.
- **Tổng số bảng:** **27 bảng** (khớp hoàn toàn với tất cả 27 `@Entity` JPA và SRS mục 2.1; chú thích ở đầu file `V1` ghi "creates all 30 tables" là không chính xác):
  - Auth & User: `roles`, `users`, `user_roles`, `refresh_tokens`, `password_reset_tokens`, `instructor_profiles`.
  - Course & Curriculum: `categories` (self-ref `parent_id`), `courses`, `chapters`, `lessons`, `lesson_resources`, `quiz_configs`, `questions`, `answers`.
  - Learning & Quiz: `enrollments`, `progress`, `quiz_attempts`.
  - Social & Moderation: `reviews`, `comments` (self-ref `parent_id`), `notifications`, `reports`, `wishlists`, `favorites`, `notes`, `course_approval_history`.
  - Commerce: `orders`, `order_items`.
- **Stored Procedures / Triggers:** Không có stored procedure hoặc trigger nào trong `database/*.sql` và `db/migration/*.sql`.

### 4.2. Index
- Đã định nghĩa 35+ index trong `03_indexes.sql` / `V3__coursehub_indexes.sql`, bao gồm `FULLTEXT INDEX idx_courses_fts ON courses(title, short_description)` (lưu ý `CourseServiceImpl.searchCourses` hiện dùng `Specification` với `LIKE '%...%'` thay vì `fullTextSearch` native query đã viết sẵn trong `CourseRepository`).

### 4.3. Migration & Seed Data — Các vấn đề nghiêm trọng
1. **`V1__coursehub_schema.sql` chứa `DROP TABLE IF EXISTS`:** Nếu Flyway được kích hoạt trên DB đã có dữ liệu hoặc cần reset baseline, các lệnh `DROP TABLE IF EXISTS` ở dòng 23–49 cực kỳ nguy hiểm.
2. **`V4__coursehub_sample_data.sql` tự động seed dữ liệu test vào mọi môi trường:** `V4` nằm trong `classpath:db/migration` và giống hệt `database/04_sample_data.sql`. Nó chèn 26 tài khoản test (`admin@coursehub.com` / `Admin@123456`, `instructor1..5@coursehub.com` / `Test@123456`, `student1..20@coursehub.com` / `Test@123456`) và dữ liệu giả. **Không được để Flyway tự chạy `V4` trên Production!** Cần tách seed data dev ra folder/profile riêng (ví dụ `db/seed` hoặc chỉ giữ seed tối thiểu bảng `roles` trong migration production).
3. **`createDatabaseIfNotExist=true` & `useSSL=false` trong JDBC URL mặc định:** Các cloud MySQL managed (Aiven, PlanetScale, Railway, RDS, DigitalOcean) thường yêu cầu SSL/TLS và không cho user ứng dụng quyền `CREATE DATABASE` hoặc `allowPublicKeyRetrieval=true`.
4. **`V2` / `V3` & `02` / `03`:** Nội dung logic khớp nhau (chỉ khác header `USE coursehub;`).

---

## 5. Khảo sát Hạ tầng & Cấu hình Deployment

| Thành phần | Cấu hình hiện tại | Vấn đề khi đưa lên Production |
|---|---|---|
| `docker-compose.yml` | MySQL 8.0 (`3307:3306`, root pass `12345678`), Redis 7.0-alpine (`6379:6379`) | Hardcode password mặc định, expose thẳng port `3307` và `6379` ra host, không có service backend Dockerfile. |
| `application.yml` | `spring.profiles.active: dev` hardcoded; fallback URL `localhost:3307`, `REDIS_HOST:localhost`, `FRONTEND_URL:http://localhost:3000`; hardcode `CLOUDINARY_API_SECRET`, `JWT_SECRET`, `DB_PASSWORD`. | Không có `application-prod.yml`; expose secret thật trong repo; bật profile `dev` mặc định sẽ bật `spring.docker.compose.enabled=true`, `mock-email=true`, `show-sql=true` trên cloud nếu quên đặt `SPRING_PROFILES_ACTIVE=prod`. |
| `application-dev.yml` | `spring.docker.compose.enabled: true`, `app.dev.mock-email: true`, `mock-otp: "123456"` | `mock-otp` khai báo trong YAML nhưng thực tế `AuthServiceImpl` không đọc property này (vẫn random 6 số và log ra console qua `EmailServiceImpl`). |
| `coursehub` Packaging | Gradle project, chưa có `Dockerfile`, `.dockerignore`, `railway.toml` / `render.yaml` / `fly.toml`. | Cần tạo multi-stage `Dockerfile` (Java 21 JRE/JDK) tối ưu memory cho cloud container, chạy non-root user, có healthcheck `/actuator/health`. |
| `coursehub-frontend` | `axiosInstance.ts` fallback `'http://localhost:8080/api/v1'`; chưa có `vercel.json`, `.env.example`, `.env.production`. | Thiếu `vercel.json` rewrite rule `/(.*) -> /index.html` -> refresh trang trên SPA route như `/courses/java-spring` sẽ bị lỗi **404 Not Found** trên Vercel! |
| `start.bat` / `start.sh` | Script chạy local dev (Docker Compose + `gradlew bootRun` + `npm run dev`). | `start.bat` kiểm tra `if not exist "coursehub-frontend\node_modules\"`; cần lưu ý nếu có thư mục rỗng `.tmp` sẽ bỏ qua `npm install`. |
| CI/CD | Chưa có thư mục `.github/workflows/`. | Cần bổ sung GitHub Actions workflow cho build/test/lint PR & push (kiểm soát không tự sửa branch/commit). |

---

## 6. Bảng đối chiếu Nghiệp vụ với SRS (`CourseHub_Final_SRS.docx`)

| Phân hệ | Mã UC trong SRS | Tên chức năng | Backend | Frontend | Đánh giá / Khoảng trống |
|---|---|---|---|---|---|
| AUTH | UC-AUTH-01 | Đăng ký tài khoản | Có | Có | Ổn, cần bổ sung rate limit. |
| AUTH | UC-AUTH-02 | Xác thực OTP | Có | Có | Thiếu **Resend OTP** cả BE & FE. |
| AUTH | UC-AUTH-03 | Đăng nhập | Có | Có | BE thiếu check `SOFT_LOCKED` & `passwordHash == null`; FE hardcode redirect `admin@coursehub.com`. |
| AUTH | UC-AUTH-04 | Đăng nhập Google OAuth2 | Mock | Chưa có | **Lỗ hổng bảo mật nghiêm trọng:** `/oauth2/mock` đang công khai trên prod; FE chưa có nút Google login; cần dùng Google ID Token verification hoặc chặn mock endpoint khỏi prod. |
| AUTH | UC-AUTH-05/06 | Đăng xuất & Refresh Token | Có | Có | Cookie thiếu `Secure`/`SameSite=None` cho cross-origin HTTPS; RTR thiếu check user `BANNED`. |
| AUTH | UC-AUTH-07/08 | Quên / Đặt lại mật khẩu | Có | Có | FE `ResetPassword` không tự đọc `?token=` từ URL; thiếu API đổi mật khẩu khi đã login. |
| USER | UC-USER-01..03 | Hồ sơ cá nhân & Avatar | Có | Có | Avatar chỉ check `Content-Type` header. |
| USER | UC-USER-04/05 | Hồ sơ Giảng viên & Public | Có | Có (lỗi route) | `ROLE_STUDENT` bị chặn 403 không vào được form đăng ký giảng viên! |
| CAT | UC-CAT-01/02 | Tìm kiếm, lọc & Chi tiết | Có | Có | BE có N+1 query; FE chưa sync URL query, chưa có preview bài học ở detail, thiếu lọc giá/ngôn ngữ/rating. |
| COURSE | UC-COURSE-01..05 | CRUD, Upload ảnh, Submit, Xóa | Có | Có | FE thiếu upload thumbnail khi tạo mới; `uploadThumbnail` sai header `multipart-form-data`; `deleteCourse` BE không khớp message vs `isEditable()`. |
| CURRI | UC-CURRI-01..03 | Chương, Bài học, Tài nguyên | Có (thiếu upload) | Có | Thiếu endpoint upload Video/PDF lên Cloudinary; `getCurriculumByCourseId` thiếu check `PUBLISHED`/`deletedAt`. |
| INST | UC-INST-01 | Dashboard Giảng viên | Có (bug) | Có | Bug dùng `wishlistRepository` thay `favoriteRepository`; **thiếu chức năng Quản lý học viên & tiến độ học tập của khóa học**. |
| LEARN | UC-LEARN-01..03 | Đăng ký, Học, Hoàn thành bài | Có | Có | `completeLesson` thiếu check lesson thuộc course (IDOR); `LearningPage` chưa responsive mobile, chưa auto-next/select lesson, XSS ở `TEXT`. |
| ORDER | UC-ORDER-01 | Thanh toán khóa học | Mock | Mock | Thiếu chặn mua khóa của chính mình, tránh tạo trùng order PENDING, thiếu trang lịch sử đơn hàng. |
| QUIZ | UC-QUIZ-01..03 | Cấu hình, Câu hỏi, Làm Quiz | Có (IDOR) | Có | IDOR ở `submitQuizAttempt` và `getConfigForInstructor`; thiếu API xem lịch sử attempts. |
| REPORT | UC-REPORT-01 | Báo cáo vi phạm | Có (thiếu rule) | Có | Thiếu auto-escalate `>= 5` reports; conflict giữa unique index và logic check `PENDING`. |
| SOCIAL | UC-SOCIAL-01..04 | Review, Comment, Note, Wishlist/Fav | Có (lệch rule) | Có | Review chưa check `>= 30%` tiến độ; Note chưa lưu `timestampSeconds` từ video; thiếu Notification API/UI. |
| ADMIN | UC-ADMIN-01..08 | Dashboard, User, Course, Category, Review, Report, Stats | Có | Có | Lỗi hiển thị `AdminUsers` chữ trắng nền trắng; `AdminServiceImpl.getSystemStatistics` tính doanh thu sai logic & tải all memory; Admin thiếu nút Xóa khóa học trên UI. |

---

## 7. Kế hoạch triển khai các Phase tiếp theo

1. **Phase 1 (Hoàn thiện nghiệp vụ):** Sửa luồng Đăng ký Giảng viên cho Student; bổ sung Resend OTP, Đổi mật khẩu, Notification API + UI, Quản lý học viên & tiến độ cho Giảng viên, Upload Video/PDF lên Cloudinary cho bài học, Lịch sử đơn hàng & Quiz attempts, Preview bài học ở `CourseDetail`, siết rule Review >= 30% và Report Auto-Escalate.
2. **Phase 2 (Nâng cấp UI/UX & Responsive):** Sửa bug `.show-mobile`, làm responsive `LearningPage`, `AdminUsers`, `AdminCourses`, đồng bộ dữ liệu thật cho `HomePage`, bổ sung Error/Empty/Loading state, Toast notification thống nhất, Form validation rõ ràng, phân tách UX rõ ràng giữa Student / Instructor / Admin.
3. **Phase 3 & 8 (Backend, DB & Bảo mật):** Vá triệt để Auth Bypass (`/oauth2/mock` chỉ bật khi dev hoặc đổi sang Google OAuth verification thực), vá toàn bộ IDOR (`Quiz`, `Enrollment`, `Curriculum`), enforce UserStatus ở JWT filter & refresh token, hỗ trợ `SameSite=None; Secure` cookie, sanitize HTML chống XSS, thêm Rate Limiting cho Auth endpoints, loại bỏ hardcoded secrets, cấu hình `application-prod.yml` và tách seed data dev khỏi Flyway production migration.
4. **Phase 4, 5, 6, 7, 9 (Cloud, Domain, CI/CD):** Tạo `vercel.json`, `.env.example`, multi-stage `Dockerfile`, `.dockerignore`, GitHub Actions CI/CD, cấu hình Nginx/Cloud container/DB/Redis/Domain HTTPS và đầy đủ bộ tài liệu triển khai trong `docs/deployment/`.
5. **Phase 10, 11, 12 (Testing & Báo cáo cuối):** Cài đặt frontend dependencies, kiểm tra `npm run build` & `npm run lint`, viết bổ sung unit/integration tests bảo vệ các bản vá security & nghiệp vụ mới, chạy toàn bộ `./gradlew.bat test` và xuất báo cáo tổng kết cuối cùng.

