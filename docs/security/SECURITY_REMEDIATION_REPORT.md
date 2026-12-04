# CourseHub — Báo Cáo Khắc Phục Bảo Mật (Security Remediation Report)

> [!IMPORTANT]
> **Tuyên bố trung thực phạm vi xác minh:** Toàn bộ kết quả kiểm thử dưới đây được chạy trên **H2 Database (`MODE=MySQL`, `flyway.enabled=false`) + Mockito + `StringRedisTemplate` mock (`SecurityFilterChainTest` dùng `RateLimitFilter` in-memory fallback)**. Hệ thống **chưa được kiểm thử runtime trên MySQL 8.0 thật, Redis thật, SMTP thật, Google OAuth thật, Cloudinary thật hoặc môi trường cloud public** (Docker daemon đang tắt trên máy cục bộ). Không tuyên bố đạt chứng nhận tuân thủ OWASP ASVS.

---

## 1. Tóm Tắt Kết Quả Khắc Phục

Dựa trên 17 nhóm phát hiện trong [`ARCHITECTURE_SECURITY_AUDIT.md`](./ARCHITECTURE_SECURITY_AUDIT.md), toàn bộ **5/5 lỗi P0**, **7/7 nhóm P1** và các hạng mục **P2 an toàn cao** đã được khắc phục trong mã nguồn và xác minh lại qua build/test sau lần chỉnh sửa cuối cùng:

| Chỉ số kiểm chứng sau sửa lỗi | Kết quả thực tế |
| --- | --- |
| Backend Clean Test (`./gradlew test bootJar --no-daemon --rerun-tasks`) | **PASS — `26 suites, 150 tests, 0 failures, 0 errors, 0 skipped`** |
| Security Test Suites mới & cập nhật (`com.coursehub.security.*`) | **PASS — `37 tests` (6 suites: `SecurityRemediationRegressionTest` 10, `SecurityFilterChainTest` 8, `ProductionSecurityAndBusinessTest` 9, `CustomUserDetailsServiceTest` 4, `JwtAuthenticationFilterTest` 3, `JwtUtilsTest` 3)** |
| Packaging (`:bootJar`) | **PASS — `coursehub/build/libs/coursehub-0.0.1-SNAPSHOT.jar` (`112,214,949 bytes`)** |
| Frontend Lint (`oxlint`) | **PASS — `0 errors` (`79 warnings` trên `66 files`)** |
| Frontend TypeScript + Production Build (`tsc -b && vite build`) | **PASS — `dist/assets/index-BvuqshJu.js` (`1,605.39 kB`, gzip `487.32 kB`)** |
| Production JS Bundle Scan (`dist/assets/*.js`) | `0` match cho `MOCK-TX`, `localhost:8080`, `localhost:5173`, `127.0.0.1`, `joeschmoe` |
| Docker Compose YAML Validation (`dev` & `prod`) | `exit code 0` cho cả `docker-compose.yml` và `docker-compose.prod.yml` |

---

## 2. Chi Tiết Các Lỗ Hổng Đã Khắc Phục (P0 / P1 / P2)

### 2.1. Hạng Mục P0 (Blocker Production)

1. **`FIND-01` / `P0-01` — Fail-Closed Google Login & Token Claims Validation:**
   - **File sửa:** [`AuthServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/AuthServiceImpl.java), [`application.yml`](../../coursehub/src/main/resources/application.yml)
   - **Thay đổi:**
     - Nếu `app.auth.google-client-id` rỗng/trống -> `googleLogin(...)` ném ngay `ForbiddenException("AUTH_GOOGLE_DISABLED")` thay vì bỏ qua kiểm tra `aud`.
     - Kiểm tra bắt buộc claim `iss` (`https://accounts.google.com` hoặc `accounts.google.com`), `exp` chưa hết hạn và `email_verified=true`.
     - Chuyển `HttpClient` thành field dùng lại với `connectTimeout(10s)`; xóa placeholder `YOUR_GOOGLE_CLIENT_ID` / `YOUR_GOOGLE_CLIENT_SECRET` khỏi `application.yml`.
   - **Mức xác minh:** Đã verify bằng unit test `SecurityRemediationRegressionTest.googleLogin_whenClientIdBlank_shouldFailClosed` (gọi API Google OAuth thật chưa verify vì cần `VITE_GOOGLE_CLIENT_ID` thật).

2. **`FIND-02` / `P0-02` — Chặn Mock Payment Trên Production (BE & FE):**
   - **File sửa:** [`OrderServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/OrderServiceImpl.java), [`application.yml`](../../coursehub/src/main/resources/application.yml), [`application-dev.yml`](../../coursehub/src/main/resources/application-dev.yml), [`application-prod.yml`](../../coursehub/src/main/resources/application-prod.yml), [`docker-compose.prod.yml`](../../docker-compose.prod.yml), [`CourseDetail.tsx`](../../coursehub-frontend/src/pages/CourseDetail.tsx), [`.env.example`](../../.env.example), [`coursehub-frontend/.env.example`](../../coursehub-frontend/.env.example)
   - **Thay đổi:**
     - Thêm cờ `@Value("${app.payment.mock-enabled:false}")` (mặc định `false`, ép `false` ở `application-prod.yml` và `docker-compose.prod.yml`, chỉ bật `true` ở `application-dev.yml`).
     - Khi tắt mock payment, `OrderServiceImpl.completeOrder` chặn ngay đầu hàm bằng `ForbiddenException("PAYMENT_MOCK_DISABLED")`. Đồng thời bổ sung kiểm tra trạng thái đơn `PENDING` và khóa học chưa xóa & đang `PUBLISHED`.
     - Tại `CourseDetail.tsx`, nút/form giả lập và chuỗi `MOCK-TX-` chỉ biên dịch khi `!import.meta.env.PROD && import.meta.env.VITE_ENABLE_MOCK_PAYMENT === 'true'`; production build hiện thông báo tích hợp cổng thanh toán thay cho modal giả lập.
   - **Mức xác minh:** Đã verify qua `SecurityRemediationRegressionTest.completeOrder_whenMockPaymentDisabled_shouldThrowForbidden`, HTTP filter test `SecurityFilterChainTest.studentCallingMockCompleteOrder_whenDisabled_shouldReturn403`, và quét production JS bundle (`MOCK-TX` = 0 match).

3. **`FIND-03` / `P0-03` — Xung Đột Route Xóa Khóa Học Admin & DB Check Constraint `V5`:**
   - **File sửa:** [`AdminController.java`](../../coursehub/src/main/java/com/coursehub/controller/AdminController.java), [`AdminCourseServiceImpl.java`](../../coursehub/src/main/java/com/coursehub/service/impl/AdminCourseServiceImpl.java), [`V5__update_approval_history_action_check.sql`](../../coursehub/src/main/resources/db/migration/V5__update_approval_history_action_check.sql)
   - **Thay đổi:**
     - Xóa method `deleteCourse` trùng mẫu `DELETE /api/v1/admin/courses/{courseId}` và dependency `CourseRepository` thừa khỏi `AdminController`; giữ duy nhất [`AdminCourseController.java`](../../coursehub/src/main/java/com/coursehub/controller/AdminCourseController.java).
     - Giữ nguyên file `V2` cũ (tránh sai checksum Flyway) và tạo migration cộng thêm `V5` xóa `chk_cah_action` cũ và thêm lại với `('SUBMIT','APPROVE','REJECT','BLOCK','UNBLOCK','ARCHIVE','DELETE')`.
   - **Mức xác minh:** Unit test `softDeleteCourse_shouldMangleSlugAndSaveDeleteHistory` + HTTP MockMvc `studentCallingAdminDeleteCourse_shouldReturn403` pass. SQL `V5` đã kiểm tra cú pháp MySQL 8.0 (`ALTER TABLE ... DROP CHECK / ADD CONSTRAINT ... CHECK`), **cần xác minh thực thi thật khi migrate MySQL 8.0**.

4. **`FIND-04` / `P0-04` — Mail HealthCheck Gây Restart Loop Container:**
   - **File sửa:** [`application-prod.yml`](../../coursehub/src/main/resources/application-prod.yml), [`docker-compose.prod.yml`](../../docker-compose.prod.yml)
   - **Thay đổi:** Thêm `management.health.mail.enabled: false`, cấu hình SMTP timeout `5000 ms`, và thêm `:?Set MAIL_USERNAME / MAIL_PASSWORD in .env` trong `docker-compose.prod.yml`.
   - **Mức xác minh:** Kiểm tra cấu hình YAML & `docker compose -f docker-compose.prod.yml config --quiet` (exit code 0).

5. **`FIND-05` / `P0-05` — Hardcode Mật Khẩu Root Trong Docker Compose Dev:**
   - **File sửa:** [`docker-compose.yml`](../../docker-compose.yml)
   - **Thay đổi:** Đổi MySQL healthcheck từ `-p12345678` sang `["CMD-SHELL", "mysqladmin ping -h localhost -u root -p$$MYSQL_ROOT_PASSWORD"]`.
   - **Mức xác minh:** `docker compose config --quiet` (exit code 0); chưa khởi động container do Docker daemon tắt.

---

### 2.2. Hạng Mục P1 & P2 Đã Khắc Phục

| ID | Nội dung sửa | File chính | Test / Xác minh |
| --- | --- | --- | --- |
| **FIND-06** | Chuẩn hóa email `trim().toLowerCase(Locale.ROOT)` trên mọi luồng Auth & key Redis; đặt TTL cho `login_fail:` và `otp_attempts:`; loại bỏ user enumeration ở `verifyOtp` / `resendOtp`; chặn `resetPassword` tài khoản đã xóa/khóa; che email trong log | `AuthServiceImpl.java` | `SecurityRemediationRegressionTest` (`login_shouldNormalizeEmailCaseForLockoutKeys`, `resendOtp_unknownOrActiveEmail_shouldNotThrowOrSendEmail`) |
| **FIND-07** | Xóa `/api/v1/lessons/*/comments` khỏi `PUBLIC_GET_URLS`; xác thực quyền xem (`ADMIN` / instructor chủ khóa học / đã ghi danh chưa refunded / bài `isPreview` thuộc khóa `PUBLISHED`); chặn reply chéo lesson | `SecurityConfig.java`, `CommentService.java`, `CommentServiceImpl.java`, `CommentController.java` | `SecurityFilterChainTest.unauthenticatedLessonComments_shouldReturn401` + `SecurityRemediationRegressionTest.comments_idorAndCrossLessonParentValidation` |
| **FIND-08** | Kiểm tra ownership/lesson thuộc course cho instructor quiz config (`getQuizConfigForInstructor`) và kiểm tra active enrollment + `PUBLISHED` cho student quiz config/questions/attempts (`getQuizConfigForStudent`, `getQuizQuestionsForStudent`, `startQuizAttempt`) | `QuizService.java`, `QuizServiceImpl.java`, `QuizController.java` | `SecurityFilterChainTest.unauthenticatedQuizConfig_shouldReturn401` + `SecurityRemediationRegressionTest.quizConfig_idorValidationForInstructorAndStudent` |
| **FIND-09** | Map `textContent` cho bài `isPreview = true` ở `getCourseBySlug` và `getCourseDetailPublic`; bổ sung embed YouTube/Vimeo cho Preview modal & LearningPlayer | `CourseServiceImpl.java`, `urlUtils.ts`, `CourseDetail.tsx`, `LearningPage.tsx` | `SecurityRemediationRegressionTest.getCourseDetailPublic_exposesTextContentOnlyForPreviewLessons` |
| **FIND-10** | Đồng bộ alias biến môi trường (`PORT`/`SERVER_PORT`, `JWT_ACCESS_EXPIRATION_MS`/`JWT_ACCESS_EXPIRATION`, `JWT_REFRESH_EXPIRATION_MS`/`JWT_REFRESH_EXPIRATION`, `JWT_ISSUER`), bổ sung `REDIS_SSL_ENABLED` & `requireIssuer` trong JWT | `application.yml`, `application-prod.yml`, `JwtUtils.java`, `.env.example`, deploy docs | `SecurityRemediationRegressionTest.jwtUtils_mismatchedIssuer_failsValidation` + config review |
| **FIND-11** | Tạo `AppUtils.isSafeHttpUrl` (chỉ nhận `http://`/`https://` có host hợp lệ) áp dụng cho thumbnail course, resource lesson, website/linkedin giảng viên; thêm `getSafeHttpUrl` + `openSafeExternalUrl` (`noopener,noreferrer`) ở FE | `AppUtils.java`, `CourseServiceImpl.java`, `CurriculumServiceImpl.java`, `UserServiceImpl.java`, `urlUtils.ts`, `LearningPage.tsx`, `InstructorProfilePage.tsx`, `InstructorLessonManagementPage.tsx` | `SecurityRemediationRegressionTest.urlSanitization_rejectsDangerousSchemes` |
| **FIND-12** | Chuyển upload Cloudinary từ `file.getBytes()` sang ghi streaming `Files.createTempFile` + dọn dẹp `finally`; kiểm tra `Origin`/`Referer` trên `/refresh-token` và `/logout` khi nhận refresh cookie; thêm nút Google Login có điều kiện ở `Login.tsx` | `CloudinaryServiceImpl.java`, `CloudinaryServiceImplTest.java`, `AuthController.java`, `Login.tsx` | `CloudinaryServiceImplTest` (mocked) + `SecurityFilterChainTest.cookieLogout_disallowedOrigin_shouldReturn403` |
| **FIND-13** | Thêm handler 400 (`MethodArgumentTypeMismatchException`, `MissingServletRequestParameterException`, `IllegalArgumentException`) & 404 (`NoResourceFoundException`); validate UUID & null payload ở `ProgressController` | `GlobalExceptionHandler.java`, `ProgressController.java` | `SecurityFilterChainTest.invalidUuidPathVariable_shouldReturn400` + `GlobalExceptionHandlerTest` |
| **FIND-14** | Thêm `AppUtils.clampPage`/`clampSize` ở `AdminServiceImpl`, `AdminCourseServiceImpl`, `CourseServiceImpl`, `ReviewServiceImpl`, `OrderServiceImpl`; chặn `updateUserStatus` khóa/ban `ROLE_ADMIN`; loại trừ enrollment `REFUNDED` ở `getLearningCourseContent` | `AppUtils.java`, `AdminServiceImpl.java`, `AdminCourseServiceImpl.java`, `CourseServiceImpl.java`, `ReviewServiceImpl.java` | Code inspection + `AdminServiceImplTest` |
| **FIND-15** | Chuẩn hóa `@PreAuthorize` trên `UserController`, `NotificationController`; đổi `ROLE_ADMIN` -> `ADMIN` và thêm `@Valid` trên `CourseReportController` / `CommentReportController` | 4 controllers (`User`, `Notification`, `CourseReport`, `CommentReport`) | `SecurityFilterChainTest` + compile verification |
| **FIND-16** | Bảo vệ `LearningPage.handleAddNote` khi chưa chọn bài học (`!activeLesson?.id`); bổ sung `SecurityFilterChainTest` chạy với Security Filter bật thật (`addFilters` active) | `LearningPage.tsx`, `SecurityFilterChainTest.java`, `SecurityRemediationRegressionTest.java` | `tsc -b` + `vite build` + Gradle tests |

---

## 3. Các Rủi Ro / Giới Hạn Còn Tồn Tại (Chưa Sửa Hoặc Cần Lưu Ý Khi Deploy)

1. **Giới hạn kiểm thử môi trường thực tế (Pending Cloud Runtime Validation):**
   - `V5__update_approval_history_action_check.sql` chưa chạy thử trên MySQL 8.0 thật (nếu DB cloud từng chạy phiên bản `V1–V4` trước đó và có bản ghi lịch sử lỗi, cần kiểm tra `flyway info` lúc boot).
   - Redis TTL lockout (`AuthServiceImpl`), SMTP mail sending (`EmailServiceImpl`), Cloudinary temp-file streaming upload, và Google Sign-In UI + `tokeninfo` chưa chạy integration live.
2. **Cross-Domain Refresh Cookie (`vercel.app` vs domain BE khác eTLD+1):**
   - Refresh Token giữ trong cookie `HttpOnly; SameSite=None; Secure=true`. Nếu FE đặt tại `coursehub.vercel.app` và BE tại `api.up.railway.app` (khác root domain), trình duyệt bật Privacy Sandbox / Safari ITP có thể chặn cookie sau khi F5. Cần gắn subdomain cùng root domain (ví dụ `coursehub.domain` + `api.coursehub.domain`).
3. **`RateLimitFilter.extractClientIp` tin `X-Forwarded-For`:**
   - Phù hợp khi Backend đứng sau reverse proxy (Nginx / Railway / Render / Cloud Load Balancer) tự overwrite/append header đúng chuẩn (`server.forward-headers-strategy: framework` đã bật). Nếu mở port `8080` trực tiếp ra Internet không qua proxy tin cậy, client có thể giả mạo `X-Forwarded-For` để né rate limit (P3).
4. **Password Policy ký tự đặc biệt & Technical Debt Kiến Trúc (P3):**
   - Regex mật khẩu vẫn giới hạn ký tự đặc biệt `@$!%*?&` (chưa mở rộng hoặc thêm `@Size(max=128)` ở DTO để đồng bộ UX cũ); cần giữ đồng bộ nếu chỉnh sau.
   - `LearningPage.tsx` (1.6 MB chunk tổng) và trùng lặp `mapToCourseResponse` ở 6 service được giữ lại theo nguyên tắc sửa tối thiểu, xem [`ARCHITECTURE_REVIEW.md`](../architecture/ARCHITECTURE_REVIEW.md) để lên kế hoạch refactor ở sprint sau.

