# Báo Cáo Kiểm Tra Nghiệm Thu Trước Deploy Production (Pre-Deploy Acceptance Audit)

> [!IMPORTANT]
> **Nguyên tắc kiểm tra (Phase 0–4 Read-Only):** Báo cáo này được lập theo chế độ **chỉ đọc — không sửa source code, SQL, config hay git state** trong quá trình kiểm tra. Mọi đánh giá dưới đây tách bạch rõ giữa phần **đã kiểm tra trực tiếp trên file/công cụ**, **đã xác minh bằng build/test**, **chưa thể kiểm tra thực tế do thiếu Docker daemon**, và **đang chờ tài khoản/dịch vụ cloud bên ngoài**. **Không khẳng định đã deploy live.**

---

## 1. Kết Quả Phase 0 – Khảo Sát Trạng Thái Hiện Tại

### 1.1. Trạng thái Repository & Git
- **Nhánh hiện tại:** `main` (chưa thực hiện commit, push hoặc thay đổi git trong phiên nghiệm thu này).
- **Working tree:** Đang chứa toàn bộ thay đổi chưa commit từ giai đoạn phát triển trước (`git status --short` ghi nhận **111** dòng thay đổi/file mới, bao gồm cấu hình prod `Dockerfile`, `application-prod.yml`, `docker-compose.prod.yml`, `vercel.json`, `.github/workflows/ci-cd.yml`, Flyway split `V1..V4` + `seed-dev/V99`, `RateLimitFilter`, các cập nhật Controller/Service/FE và thư mục `docs/deployment/`).
- **Đối chiếu SRS & Audit trước đó:** Đã đọc đầy đủ [`docs/deployment/PROJECT_AUDIT.md`](./PROJECT_AUDIT.md) và [`docs/deployment/DEPLOYMENT_REPORT.md`](./DEPLOYMENT_REPORT.md). Báo cáo trước ghi nhận 44 use cases SRS và đánh giá sẵn sàng ở mức local suite + config. Kiểm tra nghiệm thu lần này phát hiện **một số lỗi nghiêm trọng (P0/P1) bị bỏ sót** do bộ test dùng H2 (`create-drop`) và chưa kiểm chứng cấu hình giữa các profile/tài liệu.

### 1.2. Kết Quả Chạy Thực Tế Build & Test (Sau toàn bộ thay đổi hiện có)

| Hạng mục | Lệnh thực thi | Kết quả | Chi tiết ghi nhận thực tế |
| --- | --- | --- | --- |
| **Backend Compile, Test & bootJar** | `Set-Location coursehub; .\gradlew.bat test bootJar --no-daemon --rerun-tasks` | **PASS** | `BUILD SUCCESSFUL in 1m 9s` (8 tasks). Tổng hợp JUnit XML tại `coursehub/build/test-results/test/`: **24 suites, 132 tests, 0 failures, 0 errors, 0 skipped**. Tạo `coursehub/build/libs/coursehub-0.0.1-SNAPSHOT.jar`. |
| **Frontend Lint (`oxlint`)** | `Set-Location coursehub-frontend; npm run lint` | **PASS (có warning)** | Exit `0`: **0 errors**, **80 warnings** trên 65 files (`70ms`). |
| **Frontend TypeScript & Build** | `Set-Location coursehub-frontend; npm run build` | **PASS** | Exit `0` (`tsc -b && vite build`, `1.41s`): sinh `dist/index.html` (`0.48 kB`), `dist/assets/index-RSAllw3-.css` (`3.76 kB`), `dist/assets/index-DLP9ytFC.js` (`1,606.18 kB` — vượt ngưỡng cảnh báo chunk > 500 kB của Vite). |
| **Quét Production JS Bundle** | `Select-String -Path coursehub-frontend\dist\assets\*.js` | **CẢNH BÁO** | `localhost:8080` / `localhost:5173` / `127.0.0.1` / `joeschmoe`: **0 kết quả**. Tuy nhiên chuỗi **`MOCK-TX` / `Giao dịch giả lập`** vẫn xuất hiện và chạy thực tế trong bundle production (`CourseDetail.tsx`). |
| **Docker Compose Validation** | `docker compose config --quiet` & `docker compose -f docker-compose.prod.yml config --quiet` | **PASS (khi đủ `.env`)** | Exit `0` khi truyền đủ biến bắt buộc (`:?`); cảnh báo `MAIL_USERNAME` và `MAIL_PASSWORD` không bắt buộc và mặc định rỗng trong `docker-compose.prod.yml`. Không có `.env` sẽ báo lỗi thiếu `MYSQL_ROOT_PASSWORD`. |
| **Docker Daemon & Live MySQL/Redis** | `docker ps -a` | **CHƯA KIỂM TRA ĐƯỢC** | Docker Desktop daemon **không chạy** trên máy (`npipe:////./pipe/dockerDesktopLinuxEngine` không kết nối được). Chưa build thử `coursehub/Dockerfile` và chưa chạy Flyway `V1..V4` + Hibernate `validate` trên MySQL 8 / Redis 7 thật. |

---

## 2. Kết Quả Phase 1 – Kiểm Tra Chất Lượng Theo 10 Hạng Mục

1. **Backend compile, test và `bootJar`:** Biên dịch Java 21 / Spring Boot `3.4.0` thành công, 132/132 test pass, đóng gói executable JAR thành công. Tuy nhiên test `CoursehubApplicationTests` & 23 suite còn lại đều chạy trên profile/config test mặc định với H2 và Mockito (`CoursehubApplicationTests` chỉ kiểm tra `contextLoads()`).
2. **Frontend lint, TypeScript và build:** `tsc -b` và `vite build` sạch lỗi; `oxlint` có 80 warnings chưa dọn. Bundle JS chính 1,606 kB chưa tách lazy chunks.
3. **Các test lỗi hoặc bị bỏ qua:** Không có test lỗi hay skipped trong lần chạy mới nhất (`0 failures, 0 errors, 0 skipped`). Tuy nhiên độ phủ thực tế còn thiếu **integration test với MySQL + Flyway** và **controller-level security/MockMvc test** cho toàn bộ route Admin/Instructor/Quiz/Comment/Order.
4. **Entity, Repository, Service, Controller và DTO:** Hầu hết CRUD chuẩn, có pagination (`MAX_PAGE_SIZE = 100`), tách DTO request/response rõ. Phát hiện **trùng lặp route `DELETE /api/v1/admin/courses/{id}`** giữa [`AdminController.java`](../../coursehub/src/main/java/com/coursehub/controller/AdminController.java) và [`AdminCourseController.java`](../../coursehub/src/main/java/com/coursehub/controller/AdminCourseController.java), và thiếu xử lý một số exception HTTP client (`MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`) trong [`GlobalExceptionHandler.java`](../../coursehub/src/main/java/com/coursehub/exception/GlobalExceptionHandler.java).
5. **Flyway migration, SQL schema và sample data:** Đã tách tốt [`V4__seed_roles.sql`](../../coursehub/src/main/resources/db/migration/V4__seed_roles.sql) (prod) và [`V99__dev_sample_data.sql`](../../coursehub/src/main/resources/db/seed-dev/V99__dev_sample_data.sql) (chỉ chạy ở `dev`). Tuy nhiên phát hiện **lỗi xung đột dữ liệu giữa code và constraint SQL**: [`AdminCourseServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/AdminCourseServiceImpl.java) chèn `action = "DELETE"` vào `course_approval_history`, vi phạm trực tiếp `chk_cah_action` trong [`V2__coursehub_constraints.sql`](../../coursehub/src/main/resources/db/migration/V2__coursehub_constraints.sql).
6. **SecurityConfig, JWT, Refresh Token, CORS, CSRF, Cookie:** Stateless JWT + `JwtAuthenticationFilter` kiểm tra trạng thái `isEnabled() && isAccountNonLocked()`, `RateLimitFilter` có Redis + fallback memory, CORS dùng `setAllowedOriginPatterns` hỗ trợ domain/wildcard, refresh token đặt vào cookie `HttpOnly` (`path=/api/v1/auth`). Các điểm cần lưu ý: thiếu `management.health.mail.enabled: false` trong [`application-prod.yml`](../../coursehub/src/main/resources/application-prod.yml) có thể làm `/actuator/health` sập; cookie `SameSite=None` cross-domain có nguy cơ bị trình duyệt chặn nếu FE và BE **không dùng chung root domain** (`P1-07`); `RateLimitFilter` tin trực tiếp header `X-Forwarded-For`.
7. **IDOR, quyền ADMIN, INSTRUCTOR, STUDENT:** Đã vá IDOR ở `completeLesson`, `submitQuizAttempt`, `getQuizQuestionsForInstructor`, `getCurriculumByCourseId`, `getInstructorStudents`. **Vẫn còn 2 lỗ hổng IDOR/rò rỉ dữ liệu:** (a) [`CommentServiceImpl.getLessonComments`](../../coursehub/src/main/java/com/coursehub/service/impl/CommentServiceImpl.java) mở public ở [`SecurityConfig.java`](../../coursehub/src/main/java/com/coursehub/config/SecurityConfig.java) mà không kiểm tra enrollment hay trạng thái khóa học; (b) [`QuizController.getConfigForInstructor`](../../coursehub/src/main/java/com/coursehub/controller/QuizController.java) và `getQuizConfigForStudent` không kiểm tra quyền sở hữu / enrollment theo `lessonId`.
8. **OTP, Google Login, Reset Password:** OTP tạo bằng `SecureRandom` lưu Redis có cooldown resend; Reset Password tạo token UUID hết hạn 15 phút. **Vấn đề nghiêm trọng:** [`AuthServiceImpl.googleLogin`](../../coursehub/src/main/java/com/coursehub/service/impl/AuthServiceImpl.java) bỏ qua kiểm tra `aud` nếu `GOOGLE_CLIENT_ID` để trống (mặc định rỗng ở `prod`); [`EmailServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/EmailServiceImpl.java) dùng `@Async` nuốt toàn bộ exception SMTP khi gửi OTP/Reset Password; Frontend chưa có nút Google Login cho production.
9. **Mua khóa học, thanh toán, đăng ký học, Quiz:** Luồng đăng ký khóa học miễn phí chặn trùng, chặn tự đăng ký, chặn mua khi chưa `PUBLISHED`. **Lỗi nghiêm trọng ở luồng thanh toán trả phí:** [`OrderController.completeOrder`](../../coursehub/src/main/java/com/coursehub/controller/OrderController.java) + [`CourseDetail.tsx`](../../coursehub-frontend/src/pages/CourseDetail.tsx) cho phép client tự gọi `POST /orders/{orderId}/complete?transactionId=MOCK-TX-...` để mở khóa khóa học trả phí ngay trên production mà không qua xác thực cổng thanh toán hay khóa bằng cờ môi trường.
10. **Chức năng Frontend đã có nhưng chưa kết nối hoàn chỉnh Backend:**
    - **Google Login trên UI (`Login.tsx`):** `AuthContext.tsx` và `authService.ts` có `loginWithGoogle(idToken)`, `.env.example` có `VITE_GOOGLE_CLIENT_ID`, nhưng [`Login.tsx`](../../coursehub-frontend/src/pages/Login.tsx) chỉ render nút Dev Mock (`VITE_ENABLE_MOCK_OAUTH2`) và hoàn toàn thiếu nút Google Sign-In cho production.
    - **Học thử bài `TEXT` (`CourseDetail.tsx`):** Backend [`CourseServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/CourseServiceImpl.java) không trả `textContent` ở `/courses/public/{slug}` và `/courses/{courseId}`, nên modal Học thử bài đọc luôn rỗng; video YouTube/Vimeo không phát được trong modal Học thử vì thiếu embed iframe.
    - **Thanh toán khóa học trả phí (`CourseDetail.tsx`):** Hiện nối với flow Mock Payment (`MOCK-TX-`) chứ chưa nối cổng thanh toán thật.
    - Các màn hình Student (`Dashboard`, `Profile`, `Wishlist`, `Favorites`, `Orders`, `LearningPage`, `QuizPage`, `BecomeInstructor`), Instructor (`Dashboard`, `Courses`, `Chapters`, `Lessons`, `Upload`, `Quiz Builder`, `Reviews`, `Students`, `Profile`), Admin (`Dashboard`, `Users`, `Categories`, `Courses`, `Reviews`, `Reports`, `Statistics`) đều đã gọi API Backend tương ứng.

---

## 3. Kết Quả Phase 2 – Phân Loại Chi Tiết Vấn Đề (P0 / P1 / P2 / P3)

### Bảng Tổng Hợp Nhanh

| Mã | Mức độ | Hạng mục | Tệp ảnh hưởng chính |
| --- | --- | --- | --- |
| **P0-01** | **P0** | Bỏ qua kiểm tra Google OAuth `aud` khi `GOOGLE_CLIENT_ID` rỗng | `AuthServiceImpl.java`, `application-prod.yml` |
| **P0-02** | **P0** | Client tự xác nhận đơn hàng trả phí (`MOCK-TX`) ngay trên Production | `OrderController.java`, `OrderServiceImpl.java`, `CourseDetail.tsx` |
| **P0-03** | **P0** | Trùng route `DELETE /api/v1/admin/courses/{id}` + vi phạm `chk_cah_action` khi xóa trên MySQL | `AdminController.java`, `AdminCourseController.java`, `AdminCourseServiceImpl.java`, `V2__coursehub_constraints.sql` |
| **P0-04** | **P0** | `MailHealthIndicator` bật mặc định ở `prod` dễ gây `/actuator/health` `503` & restart-loop | `application-prod.yml`, `docker-compose.prod.yml`, `Dockerfile` |
| **P0-05** | **P0** | `docker-compose.yml` hardcode `-p12345678` trong healthcheck sai lệch `.env` | `docker-compose.yml`, `start.bat`, `start.sh` |
| **P1-01** | **P1** | Rò rỉ bình luận bài học (`DRAFT`/trả phí) qua endpoint public + reply xuyên bài học | `SecurityConfig.java`, `CommentServiceImpl.java` |
| **P1-02** | **P1** | IDOR khi xem cấu hình Quiz ở cả endpoint Instructor và Student | `QuizController.java`, `QuizServiceImpl.java` |
| **P1-03** | **P1** | Học thử bài `TEXT` luôn rỗng `textContent`; Preview `VIDEO` không phát YouTube/Vimeo | `CourseServiceImpl.java`, `CourseDetail.tsx` |
| **P1-04** | **P1** | Lệch tên biến môi trường giữa `application.yml`/`.env.example` và `application-prod.yml` | `application.yml`, `application-prod.yml`, `.env.example`, `docker-compose.prod.yml` |
| **P1-05** | **P1** | `CloudinaryServiceImpl` đọc toàn bộ video 100MB vào RAM; `EmailServiceImpl` nuốt lỗi SMTP | `CloudinaryServiceImpl.java`, `EmailServiceImpl.java` |
| **P1-06** | **P1** | Thiếu UI Google Sign-In thật ở `Login.tsx` dù Backend & `.env` đã chuẩn bị | `Login.tsx`, `AuthContext.tsx`, `.env.example` |
| **P1-07** | **P1** | Refresh cookie `SameSite=None` có thể bị chặn nếu khác root domain; thiếu bảo vệ CSRF `/refresh-token` & `/logout` | `AuthController.java`, `SecurityConfig.java` |
| **P2-01** | **P2** | Thiếu handler lỗi UUID/param trong `GlobalExceptionHandler` & `UUID.fromString` thô ở `ProgressController` | `GlobalExceptionHandler.java`, `ProgressController.java` |
| **P2-02** | **P2** | Thiếu `@PreAuthorize` đồng nhất, thừa tiền tố `ROLE_`, thiếu `@Valid` trên `UpdateReportStatusRequest` | `UserController.java`, `NotificationController.java`, `CourseReportController.java`, `CommentReportController.java` |
| **P2-03** | **P2** | Sắp xếp `popular` theo `totalReviews`; thiếu check trạng thái `PUBLISHED`/`REFUNDED` ở học tập & quiz | `CourseServiceImpl.java`, `QuizServiceImpl.java` |
| **P2-04** | **P2** | Edge case `LearningPage` (Note `lessonId: null` khi không có bài, thiếu timestamp YT/Vimeo) & `window.prompt()` | `LearningPage.tsx`, `InstructorLessonManagementPage.tsx` |
| **P2-05** | **P2** | Thiếu kiểm chứng thực tế Flyway MySQL 8 + Hibernate `validate` + Redis TLS + E2E | `src/test/resources/application.yml`, Docker daemon off |
| **P3-01** | **P3** | `RateLimitFilter` đọc trực tiếp header `X-Forwarded-For` dễ bị giả mạo nếu proxy không ghi đè | `RateLimitFilter.java` |
| **P3-02** | **P3** | Truy vấn `N+1` trong thống kê/báo cáo/đơn hàng | `AdminCourseServiceImpl.java`, `ReportServiceImpl.java`, `OrderServiceImpl.java` |
| **P3-03** | **P3** | 80 `oxlint` warnings, bundle FE 1.6 MB chưa code-split, placeholder domain chưa đồng nhất trong docs | `coursehub-frontend`, `docs/deployment/*` |
| **P3-04** | **P3** | Mô tả Swagger ở `AdminModerationController` ghi sai tên enum cũ (`DISMISSED, UNDER_REVIEW`) | `AdminModerationController.java` |

---

### Chi Tiết Các Lỗi P0 (Chặn Deploy Production)

#### `[P0-01]` Bỏ qua xác thực `aud` của Google ID Token khi `GOOGLE_CLIENT_ID` trống
- **Vị trí:** [`AuthServiceImpl.java:360-364`](../../coursehub/src/main/java/com/coursehub/service/impl/AuthServiceImpl.java#L360-L364), [`application-prod.yml:83`](../../coursehub/src/main/resources/application-prod.yml#L83).
- **Nguyên nhân:** `application-prod.yml` đặt `google-client-id: ${GOOGLE_CLIENT_ID:}` (mặc định rỗng). Trong `AuthServiceImpl.googleLogin`, điều kiện `if (StringUtils.hasText(googleClientId) && ...)` sẽ bỏ qua kiểm tra claim `aud` nếu `googleClientId` rỗng.
- **Ảnh hưởng:** Nếu triển khai production mà chưa điền `GOOGLE_CLIENT_ID`, bất kỳ kẻ tấn công nào dùng Google ID Token cấp cho **một ứng dụng bên ngoài bất kỳ** đều đăng nhập được vào endpoint `/api/v1/auth/oauth2/google` để giả mạo email hoặc tạo tài khoản hợp lệ.
- **Cách khắc phục đề xuất:** Nếu `googleClientId` rỗng, phải ném lỗi cấu hình / `403` (`"Google Login chưa được kích hoạt"`) thay vì bỏ qua bước kiểm tra `aud`.

#### `[P0-02]` Lỗ hổng nghiệp vụ cho phép tự hoàn tất thanh toán trả phí trên Production (`MOCK-TX`)
- **Vị trí:** [`OrderController.java:42-51`](../../coursehub/src/main/java/com/coursehub/controller/OrderController.java#L42-L51), [`OrderServiceImpl.java:91-125`](../../coursehub/src/main/java/com/coursehub/service/impl/OrderServiceImpl.java#L91-L125), [`CourseDetail.tsx:220-235, 644-654`](../../coursehub-frontend/src/pages/CourseDetail.tsx#L220-L235).
- **Nguyên nhân:** `POST /api/v1/orders/{orderId}/complete` chỉ kiểm tra `order.getUser().getId().equals(userId)`, sau đó chuyển trạng thái sang `COMPLETED` và tạo `EnrollmentEntity` với bất kỳ `transactionId` nào client gửi lên. Không có webhook ký số từ cổng thanh toán thật và cũng không có cờ vô hiệu hóa mock payment trong profile `prod`.
- **Ảnh hưởng:** Mọi người dùng đều có thể tự đăng ký **miễn phí** mọi khóa học có giá tiền trên Internet thực tế.
- **Cách khắc phục đề xuất:** Ngắn hạn trước deploy nếu chưa tích hợp VNPay/PayOS/Stripe: thêm cờ `app.payment.mock-enabled` đặt `false` ở `application-prod.yml` (trả `403` ở `completeOrder` khi tắt) và ẩn modal giả lập khi `import.meta.env.PROD`; dài hạn: thay bằng webhook cổng thanh toán có xác thực HMAC/checksum server-to-server.

#### `[P0-03]` Trùng route `DELETE /api/v1/admin/courses/{id}` & crash SQL constraint `chk_cah_action` khi Admin xóa khóa học
- **Vị trí:** [`AdminController.java:23, 112-120`](../../coursehub/src/main/java/com/coursehub/controller/AdminController.java#L112-L120), [`AdminCourseController.java:23, 70-77`](../../coursehub/src/main/java/com/coursehub/controller/AdminCourseController.java#L70-L77), [`AdminCourseServiceImpl.java:288-305`](../../coursehub/src/main/java/com/coursehub/service/impl/AdminCourseServiceImpl.java#L288-L305), [`V2__coursehub_constraints.sql:279-282`](../../coursehub/src/main/resources/db/migration/V2__coursehub_constraints.sql#L279-L282).
- **Nguyên nhân:**
  1. `AdminController` định nghĩa `@DeleteMapping("/courses/{courseId}")` dưới `@RequestMapping("/api/v1/admin")`; `AdminCourseController` định nghĩa `@DeleteMapping("/{id}")` dưới `@RequestMapping("/api/v1/admin/courses")`. Cả hai khớp cùng đường dẫn `DELETE /api/v1/admin/courses/{uuid}` dẫn đến nguy cơ lỗi dispatch không xác định hoặc `Ambiguous handler methods` ở runtime.
  2. `AdminCourseServiceImpl.softDeleteCourse` ghi `CourseApprovalHistoryEntity` với `.action("DELETE")`, trong khi bảng `course_approval_history` trên MySQL có ràng buộc `chk_cah_action CHECK (action IN ('SUBMIT','APPROVE','REJECT','BLOCK','ARCHIVE'))`. Test suite dùng H2 (`flyway.enabled: false`) nên không phát hiện lỗi này.
- **Ảnh hưởng:** Chức năng Xóa khóa học trên màn hình [`AdminCourses.tsx:458`](../../coursehub-frontend/src/pages/AdminCourses.tsx#L458) sẽ gây lỗi HTTP 500 trên MySQL production.
- **Cách khắc phục đề xuất:** Xóa endpoint trùng ở `AdminController.java:112-120`; mở rộng `chk_cah_action` (migration `V5__update_cah_action_check.sql` hoặc cập nhật DB sạch trước khi deploy) để chấp nhận `'DELETE'` (và `'UNBLOCK'` nếu lưu lịch sử).

#### `[P0-04]` `MailHealthIndicator` làm `/actuator/health` trả HTTP 503 khi SMTP gặp sự cố
- **Vị trí:** [`application-prod.yml:100-108`](../../coursehub/src/main/resources/application-prod.yml#L100-L108) (thiếu `management.health.mail.enabled: false` như [`application-dev.yml:40-45`](../../coursehub/src/main/resources/application-dev.yml#L40-L45)), [`coursehub/Dockerfile:34-35`](../../coursehub/Dockerfile#L34-L35), [`docker-compose.prod.yml:78-79, 84-89`](../../docker-compose.prod.yml#L78-L89).
- **Nguyên nhân:** Actuator mặc định chạy `MailHealthIndicator` (mở kết nối TCP/SMTP tới `MAIL_HOST:MAIL_PORT`) trong `/actuator/health`. Ngoài ra `docker-compose.prod.yml` không dùng `:?` cho `MAIL_USERNAME` / `MAIL_PASSWORD`, nên nếu chưa nhập SMTP trong `.env` sẽ khởi động với chuỗi rỗng.
- **Ảnh hưởng:** Mỗi `HEALTHCHECK` (30s/lần) của Docker/Railway/Render/CI-CD đều kết nối Gmail/SMTP; nếu cloud chặn port 587 hoặc Gmail lỗi/chưa điền credential, `/actuator/health` trả `503 DOWN` khiến toàn bộ backend container bị kill/restart liên tục.
- **Cách khắc phục đề xuất:** Đặt `management.health.mail.enabled: false` trong `application-prod.yml` để healthcheck phản ánh đúng sức khỏe ứng dụng (`db`, `redis`, `diskSpace`).

#### `[P0-05]` `docker-compose.yml` hardcode mật khẩu `-p12345678` trong MySQL healthcheck
- **Vị trí:** [`docker-compose.yml:8, 14`](../../docker-compose.yml#L8-L14), [`start.bat:35-39, 68`](../../start.bat#L35-L39), [`start.sh:32-34, 65`](../../start.sh#L32-L34).
- **Nguyên nhân:** `docker-compose.yml` đã yêu cầu `${MYSQL_ROOT_PASSWORD:?...}` từ `.env` nhưng câu lệnh `healthcheck` vẫn giữ `-p12345678`.
- **Ảnh hưởng:** Thiết lập mật khẩu mới khác `12345678` làm container MySQL không bao giờ chuyển sang `healthy`, khiến `start.bat` / `start.sh` đứng kẹt vô hạn.
- **Cách khắc phục đề xuất:** Sửa dòng 14 thành `["CMD-SHELL", "mysqladmin ping -h localhost -u root -p$$MYSQL_ROOT_PASSWORD"]` như `docker-compose.prod.yml:24`, và đồng bộ hướng dẫn truyền `DB_PASSWORD` khi chạy `bootRun`.

---

### Chi Tiết Các Lỗi P1 (Nghiệp Vụ & Bảo Mật Quan Trọng)

- **`[P1-01]` Lộ thảo luận/bình luận bài học qua API public & reply xuyên bài học:**
  - *Vị trí:* [`SecurityConfig.java:52`](../../coursehub/src/main/java/com/coursehub/config/SecurityConfig.java#L52), [`CommentServiceImpl.java:52-66, 95-116`](../../coursehub/src/main/java/com/coursehub/service/impl/CommentServiceImpl.java#L95-L116).
  - *Nguyên nhân:* `GET /api/v1/lessons/*/comments` được `permitAll()` và service không kiểm tra user đã đăng ký khóa học hay khóa học ở trạng thái `PUBLISHED`. `addComment` không kiểm tra `parent.getLesson().getId().equals(lessonId)`.
  - *Ảnh hưởng:* Người ngoài chưa mua khóa học (kể cả ẩn danh) đọc được bình luận trong khóa học trả phí hoặc khóa học `DRAFT`.
  - *Khắc phục:* Bỏ khỏi `PUBLIC_GET_URLS`, kiểm tra quyền `enrolled || owner || admin` (hoặc bài preview của khóa `PUBLISHED`) trong `getLessonComments`, và xác thực `parent` thuộc đúng `lessonId`.

- **`[P1-02]` IDOR khi xem cấu hình bài Quiz:**
  - *Vị trí:* [`QuizController.java:39-48, 131-136`](../../coursehub/src/main/java/com/coursehub/controller/QuizController.java#L39-L48), [`QuizServiceImpl.java:69-83`](../../coursehub/src/main/java/com/coursehub/service/impl/QuizServiceImpl.java#L69-L83).
  - *Nguyên nhân:* `getConfigForInstructor` và `getQuizConfigForStudent` cùng gọi thẳng `quizService.getQuizConfig(lessonId)` mà bỏ qua xác thực sở hữu khóa học (cho giảng viên) và enrollment (cho học viên).
  - *Khắc phục:* Gọi `getOwnedCourse` + `getLessonInCourse` cho API giảng viên; kiểm tra `enrollmentRepository.existsByUserIdAndCourseId` cho API học viên.

- **`[P1-03]` Học thử bài `TEXT` luôn rỗng nội dung & Học thử `VIDEO` không phát được YouTube/Vimeo:**
  - *Vị trí:* [`CourseServiceImpl.java:107-117, 483-493`](../../coursehub/src/main/java/com/coursehub/service/impl/CourseServiceImpl.java#L107-L117), [`CourseDetail.tsx:619-638`](../../coursehub-frontend/src/pages/CourseDetail.tsx#L619-L638).
  - *Nguyên nhân:* `getCourseBySlug` và `getCourseDetailPublic` không map trường `.textContent(...)` ngay cả khi `lesson.getIsPreview()` là `true`. Modal xem trước ở `CourseDetail.tsx` chỉ dùng thẻ `<video>` nên URL YouTube/Vimeo không phát được.
  - *Khắc phục:* Bổ sung `.textContent(lesson.getIsPreview() && resource != null ? resource.getTextContent() : null)` ở Backend và trích component player YouTube/Vimeo dùng chung cho `CourseDetail` và `LearningPage`.

- **`[P1-04]` Lệch tên biến môi trường giữa `.env.example` / `application.yml` và `application-prod.yml`:**
  - *Vị trí:* [`application.yml:83-84, 109, 119-121`](../../coursehub/src/main/resources/application.yml#L109-L121), [`application-prod.yml:7, 65-67`](../../coursehub/src/main/resources/application-prod.yml#L65-L67), [`.env.example:9, 26-27`](../../.env.example#L26-L27).
  - *Nguyên nhân:* `application.yml` dùng `SERVER_PORT`, `JWT_ACCESS_EXPIRATION`, `JWT_REFRESH_EXPIRATION`, `issuer: coursehub.com` và giữ placeholder `YOUR_GOOGLE_CLIENT_ID`/`SECRET`; trong khi `application-prod.yml` dùng `PORT`, `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`, `JWT_ISSUER`. `.env.example` vẫn ghi tên biến cũ `JWT_ACCESS_EXPIRATION` / `JWT_REFRESH_EXPIRATION`.
  - *Khắc phục:* Đồng bộ tên biến giữa `application.yml`, `application-prod.yml`, `.env.example` và `docker-compose.prod.yml`; bỏ placeholder `YOUR_GOOGLE_CLIENT_ID`/`SECRET`.

- **`[P1-05]` `CloudinaryServiceImpl` nạp toàn bộ video 100MB vào heap RAM + `EmailServiceImpl` nuốt lỗi SMTP:**
  - *Vị trí:* [`CloudinaryServiceImpl.java:28`](../../coursehub/src/main/java/com/coursehub/service/impl/CloudinaryServiceImpl.java#L28) (`file.getBytes()`), [`EmailServiceImpl.java:40, 60, 83, 101-105`](../../coursehub/src/main/java/com/coursehub/service/impl/EmailServiceImpl.java#L40-L105).
  - *Khắc phục:* Stream file/chuyển qua temp file hoặc Cloudinary signed upload từ client để tránh OOM trên container 512MB RAM; cấu hình timeout `spring.mail.properties.mail.smtp.*timeout` và cảnh báo rõ nếu SMTP fail.

- **`[P1-06]` Thiếu UI Google Sign-In cho môi trường Production:**
  - *Vị trí:* [`Login.tsx:11-16, 109-115`](../../coursehub-frontend/src/pages/Login.tsx#L109-L115), [`AuthContext.tsx:88-94`](../../coursehub-frontend/src/context/AuthContext.tsx#L88-L94), [`coursehub-frontend/.env.example:10`](../../coursehub-frontend/.env.example#L10).
  - *Nguyên nhân:* `Login.tsx` mới chỉ có nút Mock Google ở dev (`VITE_ENABLE_MOCK_OAUTH2=true && !import.meta.env.PROD`), chưa tích hợp Google Identity Services cho production dù hàm `loginWithGoogle` và `VITE_GOOGLE_CLIENT_ID` đã được khai báo.
  - *Khắc phục:* Tích hợp nút Google Sign-In chính thức (`@react-oauth/google` hoặc GSI script) khi có `VITE_GOOGLE_CLIENT_ID` (đi kèm sửa `P0-01`), hoặc thông báo rõ chưa mở Google Sign-In ở bản deploy đầu.

- **`[P1-07]` Phụ thuộc Third-Party Cookie khi khác root domain & thiếu kiểm tra Origin chống CSRF cho cookie refresh/logout:**
  - *Vị trí:* [`AuthController.java:165-186`](../../coursehub/src/main/java/com/coursehub/controller/AuthController.java#L165-L186), [`SecurityConfig.java:65`](../../coursehub/src/main/java/com/coursehub/config/SecurityConfig.java#L65).
  - *Nguyên nhân:* Nếu tạm thời deploy FE ở `*.vercel.app` và BE ở `*.up.railway.app` / `*.onrender.com` (khác eTLD+1), Safari ITP / Chrome Incognito sẽ chặn cookie `SameSite=None` gây mất phiên sau khi F5 (`initAuth` gọi `/auth/refresh-token`). Đồng thời CSRF tắt toàn hệ thống nên `/auth/logout` và `/auth/refresh-token` dựa trên cookie cần kiểm tra header `Origin`/`Referer`.
  - *Khắc phục:* Bắt buộc gắn domain riêng cùng gốc (`domain.com` & `api.domain.com`) như thiết kế; bổ sung kiểm tra `Origin`/`Referer` thuộc `CORS_ALLOWED_ORIGINS` cho các endpoint dùng cookie.

---

### Tóm Tắt Nhóm P2 & P3

- **P2-01:** [`GlobalExceptionHandler.java`](../../coursehub/src/main/java/com/coursehub/exception/GlobalExceptionHandler.java) chưa xử lý `MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`, `NoResourceFoundException`; [`ProgressController.java:41-42`](../../coursehub/src/main/java/com/coursehub/controller/ProgressController.java#L41-L42) dùng `UUID.fromString(payload.get(...))` dễ ném `NullPointerException`/`500` nếu thiếu field.
- **P2-02:** [`UserController.changePassword`](../../coursehub/src/main/java/com/coursehub/controller/UserController.java#L53) và [`NotificationController`](../../coursehub/src/main/java/com/coursehub/controller/NotificationController.java) thiếu `@PreAuthorize("isAuthenticated()")`; [`CourseReportController`](../../coursehub/src/main/java/com/coursehub/controller/CourseReportController.java) & [`CommentReportController`](../../coursehub/src/main/java/com/coursehub/controller/CommentReportController.java) dùng `hasRole('ROLE_ADMIN')` thiếu nhất quán và thiếu `@Valid` cho `UpdateReportStatusRequest`.
- **P2-03:** [`CourseServiceImpl.buildPageable`](../../coursehub/src/main/java/com/coursehub/service/impl/CourseServiceImpl.java#L396) sắp xếp `popular` theo `totalReviews` thay vì lượt đăng ký; `getLearningCourseContent` và `QuizServiceImpl` chưa chặn trường hợp `EnrollmentStatus.REFUNDED` hoặc khóa học bị `BLOCKED`/`deletedAt != null`.
- **P2-04:** [`LearningPage.tsx:468-478`](../../coursehub-frontend/src/pages/LearningPage.tsx#L468-L478) gửi `lessonId: activeLesson?.id || null` (bị `@NotNull` ở `CreateNoteRequest` từ chối nếu khóa học chưa có bài) và không lưu/seek timestamp cho video YouTube/Vimeo; [`InstructorLessonManagementPage.tsx:58-66`](../../coursehub-frontend/src/pages/InstructorLessonManagementPage.tsx#L58-L66) dùng `window.prompt()`.
- **P2-05:** Chưa test thực tế trên MySQL 8 + Flyway + Redis TLS + trình duyệt do Docker daemon đang tắt và không có tài khoản cloud.
- **P3-01 → P3-04:** `RateLimitFilter` tin trực tiếp `X-Forwarded-For` (`RateLimitFilter.java:119-130`); các vòng lặp `N+1` ở `AdminCourseServiceImpl.mapToAdminCourseResponse`, `ReportServiceImpl.mapToResponse`, `OrderServiceImpl.mapToResponse`; `oxlint` còn 80 warnings và bundle FE chưa route-level code-splitting; mô tả Swagger ở `AdminModerationController.java:39` ghi sai tên trạng thái (`DISMISSED, UNDER_REVIEW` thay vì `REVIEWING, REJECTED`).

---

## 4. Kết Quả Phase 3 – Đối Chiếu 7 Tài Liệu Deploy Với Code Thực Tế

| Tài liệu | Mức độ khớp code | Sai lệch / Điểm cần cập nhật phát hiện |
| --- | --- | --- |
| [`VERCEL_SETUP.md`](./VERCEL_SETUP.md) | **Khớp cao** | `vercel.json`, build `npm ci` + `npm run build` -> `dist`, Node 20 trong `ci-cd.yml` và `setAllowedOriginPatterns` hỗ trợ `https://*.vercel.app` đều khớp. Tuy nhiên: (a) cần ghi chú mạnh hơn rằng khi chưa gắn custom domain cùng root với backend, Refresh Token cookie cross-site có thể bị Safari/Chrome chặn (`P1-07`); (b) `VITE_GOOGLE_CLIENT_ID` chưa có UI trên `Login.tsx` (`P1-06`). |
| [`BACKEND_CLOUD_SETUP.md`](./BACKEND_CLOUD_SETUP.md) | **Khớp tốt, còn 1 rủi ro P0** | Port `${PORT}`, `SPRING_PROFILES_ACTIVE=prod`, `forward-headers-strategy=framework`, Docker/Nginx reverse proxy khớp code. **Sai lệch:** Tài liệu giả định `/actuator/health` trả `{"status":"UP"}` ổn định, nhưng `application-prod.yml` chưa tắt `management.health.mail.enabled: false` (`P0-04`), có thể làm container bị fail healthcheck bởi SMTP. |
| [`DATABASE_SETUP.md`](./DATABASE_SETUP.md) | **Khớp cấu trúc, sai ở chi tiết hardening/SQL** | Tách `V4__seed_roles.sql` và `V99__dev_sample_data.sql` + `AdminBootstrapInitializer` khớp code. **Sai lệch:** Tài liệu nêu *"removed hardcoded credentials from `docker-compose.yml`"*, nhưng dòng 14 của `docker-compose.yml` vẫn hardcode `-p12345678` (`P0-05`); đồng thời khẳng định Flyway `V1..V4` sẵn sàng cho `ddl-auto: validate` nhưng chưa chạy thật trên MySQL 8 và `AdminCourseServiceImpl.softDeleteCourse` đang vi phạm `chk_cah_action` của `V2` (`P0-03`). |
| [`DOMAIN_SETUP.md`](./DOMAIN_SETUP.md) | **Khớp chính xác** | Các bước DNS Vercel (`A`/`CNAME`), SSL `Full (strict)`, `api.` subdomain, Let's Encrypt, và `APP_COOKIE_SECURE=true` / `APP_COOKIE_SAME_SITE=None` khớp `AuthController` và `SecurityConfig`. Chỉ có khác biệt nhỏ về tên placeholder (`DOMAIN_CUA_TOI` vs `yourdomain.com` ở tài liệu khác). |
| [`PRODUCTION_ENV.md`](./PRODUCTION_ENV.md) | **Khớp chuẩn `application-prod.yml`** | Tên biến `PORT`, `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`, `JWT_ISSUER`, `REDIS_SSL_ENABLED`, `APP_COOKIE_*`, `APP_RATE_LIMIT_*`, `MAX_*` khớp 100% với `application-prod.yml`. **Cần cảnh báo:** Khác tên biến với `.env.example` và `application.yml` (`JWT_ACCESS_EXPIRATION`, `JWT_REFRESH_EXPIRATION`, `SERVER_PORT` — `P1-04`), và `docker-compose.prod.yml` chưa có `REDIS_SSL_ENABLED` hay bắt buộc `:?` cho `MAIL_*`. |
| [`PRODUCTION_CHECKLIST.md`](./PRODUCTION_CHECKLIST.md) | **Còn 3 điểm chưa phản ánh đúng lỗi hiện hữu** | (1) Dòng 6 ghi đã bỏ hết fallback ở `application.yml` & `docker-compose.yml`, thực tế còn `-p12345678` (`P0-05`) và `YOUR_GOOGLE_CLIENT_ID`/`SECRET`, `issuer: coursehub.com`; (2) Checklist có mục test xóa khóa học Admin (hiện vướng `P0-03`); (3) Checklist có mục checkout khóa học trả phí (hiện là Mock Payment `P0-02`). |
| [`DEPLOYMENT_GUIDE.md`](./DEPLOYMENT_GUIDE.md) | **Khớp luồng tổng thể** | Kiến trúc và thứ tự deploy, CI/CD workflow khớp thực tế. Lưu ý phần quickstart local cần sửa `P0-05` để `start.bat`/`start.sh` và `docker compose up -d` chạy trơn tru khi đổi `MYSQL_ROOT_PASSWORD`. |

---

## 5. Ma Trận Phân Định Trạng Thái Xác Minh (Phase 0–3)

### 5.1. Đã kiểm tra thực tế (Đọc code & cấu hình trực tiếp)
- Toàn bộ cấu hình [`application.yml`](../../coursehub/src/main/resources/application.yml), [`application-dev.yml`](../../coursehub/src/main/resources/application-dev.yml), [`application-prod.yml`](../../coursehub/src/main/resources/application-prod.yml), [`src/test/resources/application.yml`](../../coursehub/src/test/resources/application.yml).
- Bảo mật & Auth: [`SecurityConfig.java`](../../coursehub/src/main/java/com/coursehub/config/SecurityConfig.java), [`JwtAuthenticationFilter.java`](../../coursehub/src/main/java/com/coursehub/security/JwtAuthenticationFilter.java), [`JwtUtils.java`](../../coursehub/src/main/java/com/coursehub/security/JwtUtils.java), [`RateLimitFilter.java`](../../coursehub/src/main/java/com/coursehub/security/RateLimitFilter.java), [`AuthController.java`](../../coursehub/src/main/java/com/coursehub/controller/AuthController.java), [`AuthServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/AuthServiceImpl.java), [`EmailServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/EmailServiceImpl.java), [`AdminBootstrapInitializer.java`](../../coursehub/src/main/java/com/coursehub/config/AdminBootstrapInitializer.java).
- Toàn bộ Controllers & Services cốt lõi: `Course`, `Curriculum`, `Quiz`, `Order`, `Enrollment`, `Note`, `Comment`, `Review`, `Report`, `User`, `Admin`, `AdminCourse`, `AdminModeration`, `Notification`, `Cloudinary`, `GlobalExceptionHandler`.
- Toàn bộ Flyway migrations (`V1` → `V4`, `V99`) và các JPA Entity liên quan (`UserEntity`, `CourseEntity`, `QuizAttemptEntity`, `InstructorProfileEntity`, `ReportEntity`, `OrderEntity`, `NotificationEntity`).
- Hạ tầng & CI/CD: [`Dockerfile`](../../coursehub/Dockerfile), [`docker-compose.yml`](../../docker-compose.yml), [`docker-compose.prod.yml`](../../docker-compose.prod.yml), [`.env.example`](../../.env.example), [`start.bat`](../../start.bat), [`start.sh`](../../start.sh), [`.github/workflows/ci-cd.yml`](../../.github/workflows/ci-cd.yml), [`vercel.json`](../../coursehub-frontend/vercel.json), [`coursehub-frontend/.env.example`](../../coursehub-frontend/.env.example).
- Toàn bộ Frontend pages/services trọng tâm và 7 tài liệu deploy trong `docs/deployment/`.

### 5.2. Đã xác minh bằng chạy lệnh build / test thực tế
- Backend: `.\gradlew.bat test bootJar --no-daemon --rerun-tasks` -> **24 suites / 132 tests pass (0 fail, 0 skip)** + đóng gói JAR thành công.
- Frontend: `npm run lint` (**0 errors**, 80 warnings) và `npm run build` (`tsc -b && vite build` thành công, không còn `localhost` trong `dist/assets/*.js`, phát hiện `MOCK-TX` vẫn nằm trong prod bundle).
- Docker Compose schema: `docker compose config --quiet` và `docker compose -f docker-compose.prod.yml config --quiet` hợp lệ YAML khi cung cấp đủ biến `:?` (phát hiện `MAIL_USERNAME`/`MAIL_PASSWORD` thiếu `:?` trong bản prod).

### 5.3. Chưa kiểm tra được (Bị giới hạn bởi môi trường local)
- Build Docker image `coursehub/Dockerfile` thực tế (do Docker Desktop daemon không hoạt động).
- Khởi động Spring Boot với profile `prod` kết nối **MySQL 8.0** thật (kiểm chứng Flyway `V1..V4` + Hibernate `ddl-auto: validate` toàn bộ 20+ bảng và check constraints).
- Kết nối thực tế **Redis TLS**, **Cloudinary upload API**, **SMTP Gmail TLS**, và kiểm thử trình duyệt E2E (SPA routing, HttpOnly cookie refresh cross-origin, phát video/PDF).

### 5.4. Đang chờ tài khoản hoặc dịch vụ bên ngoài
- Tài khoản Vercel (kết nối GitHub repo / secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`).
- Cloud hosting cho Backend (Railway / Render / Fly.io / Cloud VPS).
- Dịch vụ Managed MySQL 8 & Managed Redis (hoặc VPS Docker nội bộ), Cloudinary production credentials, SMTP App Password, và Domain + DNS quản trị + Google OAuth2 Web Client ID (nếu bật Google Login).

---

## 6. Đề Xuất Kế Hoạch Sửa Lỗi Trước Khi Deploy (Phase 4 – Chờ Xác Nhận)

Theo yêu cầu Phase 4, **chưa có bất kỳ file code nào bị chỉnh sửa**. Đề xuất ưu tiên sửa dứt điểm các hạng mục sau trước khi đưa lên cloud:

### Nhóm bắt buộc sửa trước khi Deploy (`P0` & `P1` trọng yếu)
1. **Chặn lỗ hổng Google OAuth2 `aud` (`P0-01`) & quyết định Google Login UI (`P1-06`):** Nếu chưa cấu hình `GOOGLE_CLIENT_ID`, từ chối toàn bộ `/api/v1/auth/oauth2/google` ở Backend; nếu có bật Google Login production thì gắn `GOOGLE_CLIENT_ID` bắt buộc và bổ sung nút Google Sign-In vào `Login.tsx`.
2. **Bảo vệ luồng thanh toán trả phí (`P0-02`):** Thêm cờ `app.payment.mock-enabled: false` ở `application-prod.yml` (chỉ bật ở `dev`) để chặn tự hoàn tất đơn `PENDING` miễn phí trên production, hoặc tích hợp cổng thanh toán thật trước khi mở bán khóa học trả phí.
3. **Loại bỏ trùng route & sửa lỗi constraint xóa khóa học (`P0-03`):** Xóa `AdminController.deleteCourse`, giữ duy nhất `AdminCourseController.softDeleteCourse`, và mở rộng `chk_cah_action` cho `'DELETE'`.
4. **Bảo vệ `/actuator/health` trên Production (`P0-04`):** Thêm `management.health.mail.enabled: false` vào `application-prod.yml`; đánh dấu `MAIL_USERNAME`/`MAIL_PASSWORD` rõ ràng trong `docker-compose.prod.yml`.
5. **Sửa `docker-compose.yml` healthcheck (`P0-05`) & đồng bộ env vars (`P1-04`):** Sửa `-p12345678` thành `$$MYSQL_ROOT_PASSWORD`, đồng bộ tên biến `JWT_ACCESS_EXPIRATION_MS` / `JWT_REFRESH_EXPIRATION_MS` / `PORT` giữa `application.yml`, `application-prod.yml`, `.env.example`, và bỏ placeholder `YOUR_GOOGLE_CLIENT_ID`.
6. **Vá IDOR & lộ bình luận (`P1-01`, `P1-02`) + sửa Học thử bài `TEXT`/Video (`P1-03`):** Bảo vệ `GET /lessons/*/comments` và `QuizController` `/quiz/*/config`; map `textContent` cho bài `isPreview` và dùng player YouTube/Vimeo cho modal Preview.
7. **Stream Cloudinary upload / chống OOM & kiểm chứng MySQL thật (`P1-05`, `P2-05`):** Sau khi bật Docker, chạy `bootRun` với MySQL 8 + Flyway + `ddl-auto: validate` để xác minh toàn bộ schema Hibernate.

---

## 7. Checklist Các Bước Cần Làm Để Deploy Thành Công

- [ ] **1. Sửa code nhóm P0/P1 & chạy lại toàn bộ kiểm thử:** Xác nhận sửa `P0-01` → `P0-05` và `P1-01` → `P1-06`, cập nhật bộ test mới cho xóa khóa học, mock payment disabled ở prod, comment authorization, quiz config IDOR.
- [ ] **2. Bật Docker Desktop & kiểm chứng thật trên MySQL 8 + Redis 7:** Chạy `docker compose -f docker-compose.prod.yml up --build` (hoặc MySQL container) để xác nhận `Dockerfile` build thành công, Flyway `V1..V4` áp dụng sạch và Hibernate `ddl-auto: validate` khởi động `SPRING_PROFILES_ACTIVE=prod` không lỗi.
- [ ] **3. Commit & Push code lên GitHub:** Kiểm tra `git status` chắc chắn không commit file `.env`, key hoặc dữ liệu nhạy cảm.
- [ ] **4. Khởi tạo Managed MySQL 8 & Redis trên Cloud:** Tạo DB `coursehub` (`utf8mb4_unicode_ci`), user riêng quyền tối thiểu (`coursehub_app`), không mở port `3306`/`6379` ra `0.0.0.0/0`, bật SSL/TLS (`REDIS_SSL_ENABLED=true` nếu dùng Upstash).
- [ ] **5. Chuẩn bị dịch vụ ngoài & Secret:** Tạo Cloudinary API keys production, Gmail App Password / SMTP, sinh `JWT_SECRET` >= 256-bit (`openssl rand -base64 48`), quyết định dùng hay tắt Google Login (`GOOGLE_CLIENT_ID`).
- [ ] **6. Deploy Backend lên Cloud (Railway / Render / Fly.io / Cloud VPS):** Trỏ `Root Directory = coursehub` (`Dockerfile`), bật `SPRING_PROFILES_ACTIVE=prod`, nạp toàn bộ biến từ [`PRODUCTION_ENV.md`](./PRODUCTION_ENV.md), bật `ADMIN_BOOTSTRAP_EMAIL`/`ADMIN_BOOTSTRAP_PASSWORD` cho lần khởi động đầu, kiểm tra `GET /actuator/health` -> `200 {"status":"UP"}`.
- [ ] **7. Deploy Frontend lên Vercel:** Import GitHub repo, `Root Directory = coursehub-frontend`, `VITE_API_URL=https://api.<domain>/api/v1`, `VITE_ENABLE_MOCK_OAUTH2=false`, deploy và test F5 trên các route `/courses`, `/courses/:slug`, `/dashboard`.
- [ ] **8. Cấu hình Custom Domain & HTTPS cùng root domain:** Gắn `<domain>` (`www.<domain>`) vào Vercel và `api.<domain>` vào Backend Cloud với SSL `Full (strict)` / Let's Encrypt; cập nhật `FRONTEND_URL`, `CORS_ALLOWED_ORIGINS`, `VITE_API_URL`, kiểm tra `Set-Cookie` (`HttpOnly; Secure; SameSite=None`) hoạt động qua F5 trên Chrome & Safari.
- [ ] **9. Nghiệm thu thực tế sau deploy (Live Smoke Test):** Test đăng ký + nhận OTP email thật -> đăng nhập -> giữ đăng nhập sau F5 -> tạo khóa học + upload Cloudinary -> gửi duyệt & Admin duyệt/chặn/xóa khóa học -> học thử, làm bài học, làm quiz, ghi chú & đánh giá >= 30%.

