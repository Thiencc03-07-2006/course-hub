# CourseHub — Báo Cáo Tổng Hợp Cleanup, Chuẩn Hóa Database & Đánh Giá Chất Lượng

> [!IMPORTANT]
> **Tuyên bố phạm vi & trung thực xác minh:** Toàn bộ thay đổi cleanup, chuẩn hóa Flyway SQL, gỡ dependency và siết validation đã được xác minh qua `./gradlew.bat clean test bootJar`, `oxlint`, `tsc -b && vite build`, `docker compose config` và quét bundle JS. Bộ test Backend chạy trên **H2 Database (`MODE=MySQL`, `flyway.enabled=false`) + Mockito**; **Flyway `V1`–`V4` + `seed-dev/V99` và `ddl-auto: validate` chưa được thực thi trực tiếp trên MySQL 8.0 thật hoặc container Docker** (Docker Engine hiện tắt và chưa sử dụng thông tin đăng nhập DB ngoài). Không thực hiện `git commit`, `push`, `merge`, `reset` hay deploy. Không tuyên bố đạt chuẩn chứng nhận OWASP/SOLID/production-ready khi chưa chạy nghiệm thu trên hạ tầng cloud thật.

---

## A. Tổng Quan

| Hạng mục | Kết quả trước Cleanup | Kết quả sau Cleanup & Chuẩn hóa |
| --- | --- | --- |
| **Số file đã kiểm tra** | 373 files non-generated (+ 26,268 cache/build) | **361 files** non-generated (gồm báo cáo này) |
| **Số file đã xóa** | — | **13 files** + thư mục rỗng `src/assets/` + thư mục `database/` |
| **Dependency đã xóa** | `112.2 MB` JAR / 25,549 files `node_modules` | **BE:** gỡ 10 artifact (`iText` x2, `POI` x2, `MapStruct` x2, `Thymeleaf`, `OAuth2-Client`, `commons-lang3`, `commons-io`) + `awsSdkVersion`<br>**FE:** gỡ 5 packages trực tiếp trong `package.json` (`npm` gỡ tổng 7 packages, giảm `node_modules` còn **20,069 files**) |
| **SQL cũ đã xóa / chuẩn hóa** | 2 nguồn song song (`database/*.sql` + `V1`–`V5` + `V99`) | Xóa `database/` (4 files) & hợp nhất `V5` vào `V2`; chuẩn hóa còn **1 nguồn Flyway duy nhất (`V1`–`V4` + `seed-dev/V99`)** |
| **Migration đã chỉnh sửa** | `V1`–`V5`, `V99` | Chỉnh sửa `V1`, `V2`, `V3`, `V99`; giữ `V4`; xóa `V5` |
| **Bảo mật & Validation** | 17 nhóm từ audit trước + thiếu max BCrypt length | Đã vá toàn bộ **P0/P1** + bổ sung `@Size(max = 72)` cho BCrypt (3 DTOs), `@Size(max = 500)` cho `thumbnailUrl`, `VITE_ENABLE_MOCK_PAYMENT=false` trong CI |
| **Thiết kế & Chất lượng code** | Lỗi `CourseFilterRequestDTO` thừa, `Modal.tsx` thừa, Swagger stale, warning `oxlint` | Đã xóa code thừa & sửa Swagger `AdminModerationController`; giữ lại 4 hạng mục Technical Debt P3 (xem Mục F) |
| **Trạng thái BE / FE / DB** | BE Pass / FE Pass (5 files `dist/`) / DB 2 nguồn | **BE:** `26 suites, 150 tests, 0 failures`, JAR **`75.17 MB`** (giảm **31.85 MB**)<br>**FE:** `0 errors` (`79 warnings`), `dist/` còn **4 files**<br>**DB:** Sẵn sàng khởi tạo sạch trên MySQL 8.0 *(chưa chạy live)* |

---

## B. Chi Tiết File Cleanup

| File / Folder | Lý do | Reference đã kiểm tra | Kết quả |
| --- | --- | --- | --- |
| `coursehub/src/main/java/com/coursehub/dto/request/CourseFilterRequestDTO.java` | DTO dư thừa (`CourseController.searchCourses` nhận `@RequestParam` trực tiếp) | Toàn bộ `.java`, `.yml`, `.xml` trong `coursehub/src/` (`0` ref ngoài chính file) | **Đã xóa** |
| `coursehub-frontend/src/App.css` | CSS starter mẫu `create-vite` (`.counter`, `.hero`, `#center`, `#docs`) | Toàn bộ `.ts`, `.tsx`, `.css`, `.html` (`0` import) | **Đã xóa** |
| `coursehub-frontend/src/assets/hero.png`, `react.svg`, `vite.svg` | Ảnh starter mặc định của Vite (+ thư mục rỗng `src/assets/`) | Toàn bộ `.ts`, `.tsx`, `.css`, `.html`, `.json` (`0` ref) | **Đã xóa** |
| `coursehub-frontend/public/icons.svg` | Sprite icon mẫu Vite không dùng | Toàn bộ repo FE (`0` ref; giữ lại `public/favicon.svg` dùng ở `index.html:5`) | **Đã xóa** |
| `coursehub-frontend/src/components/common/UI/Modal.tsx` | Wrapper `AntdModal` chưa dùng; mọi trang import thẳng `Modal` từ `antd` | Tất cả `.tsx`/`.ts` trong `coursehub-frontend/src/` (`0` import `UI/Modal`) | **Đã xóa** |
| `coursehub/src/main/resources/application.properties` | Trùng `spring.application.name=coursehub` đã có trong `application.yml:1-3` | Toàn bộ source, Docker, scripts | **Đã xóa** |
| `database/01_schema.sql`, `02_constraints.sql`, `03_indexes.sql`, `04_sample_data.sql` | SQL legacy trùng lặp với Flyway `V1`–`V3` & `V99`; `01_schema.sql` có `DROP TABLE`; `02_constraints.sql` thiếu `'DELETE'`/`'UNBLOCK'` | Toàn bộ Java, `docker-compose*.yml`, `Dockerfile`, `start.bat`, `start.sh` (`0` runtime/script ref) | **Đã xóa cả thư mục `database/`** |
| `coursehub/src/main/resources/db/migration/V5__update_approval_history_action_check.sql` | Hotfix tạm đã được gộp thẳng vào `V2__coursehub_constraints.sql` cho quy trình khởi tạo DB sạch | `V2` & `DATABASE_SETUP.md`, `DEPLOYMENT_GUIDE.md`, `PRODUCTION_CHECKLIST.md` | **Đã xóa (gộp vào `V2`)** |
| `coursehub-frontend/README.md` | Trước là boilerplate mặc định Vite + `oxlint-tsgolint` | Tài liệu FE | **Đã cập nhật** thành README chuẩn cho CourseHub FE |
| `docs/deployment/DATABASE_SETUP.md`, `DEPLOYMENT_GUIDE.md`, `PRODUCTION_CHECKLIST.md` | Đồng bộ quy trình `V1`–`V4` + cờ `VITE_ENABLE_MOCK_PAYMENT=false` | Hệ thống docs deploy | **Đã cập nhật** |
| `CourseHub_Final_SRS.docx`, `Example_Report_Final.docx`, `Template-Technical_Final.xlsx`, `Calendar_Final.xlsx` | Tài liệu SRS & biểu mẫu nghiệp vụ/đồ án ngoài code | Toàn bộ codebase | **Giữ nguyên** (theo quy tắc không xóa biểu mẫu) |

---

## C. Chuẩn Hóa Database, SQL & Flyway

### 1. So sánh Schema & Migration trước và sau chuẩn hóa
- **Trước:** Tồn tại song song thư mục rời `database/*.sql` (gồm `DROP TABLE IF EXISTS`, `04_sample_data.sql` trùng SHA-256 100% với `V99`, `02_constraints.sql` thiếu action `DELETE`) và Flyway `V1`–`V5`. File `V1` ghi nhầm *"creates all 30 tables"*, chứa `SET FOREIGN_KEY_CHECKS` rỗng; `V3` tạo thừa **11 index trùng** với cột `UNIQUE` hoặc tiền tố trái PK/UNIQUE trong `V1`, đồng thời **thiếu index** cho truy vấn catalog (`status, deleted_at`) và `TokenCleanupService` (`expiry_date`).
- **Sau:** Chỉ còn **1 nguồn Flyway chuẩn** (`V1`–`V4` cho mọi môi trường + `seed-dev/V99` chỉ chạy khi `SPRING_PROFILES_ACTIVE=dev`):
  1. [`V1__coursehub_schema.sql`](../../coursehub/src/main/resources/db/migration/V1__coursehub_schema.sql): Tạo **27 bảng** khớp chính xác toàn bộ **27 JPA Entities** và kiểu `VARCHAR(36)` / `DECIMAL` / `JSON` / `TINYINT(1)` / `DOUBLE`. Đã bỏ dòng `SET FOREIGN_KEY_CHECKS` vô nghĩa và sửa chú thích legacy.
  2. [`V2__coursehub_constraints.sql`](../../coursehub/src/main/resources/db/migration/V2__coursehub_constraints.sql): Toàn bộ Foreign Keys (`ON DELETE CASCADE`/`SET NULL`), `CHECK` constraints cho toàn bộ enum & `chk_cah_action` (`'SUBMIT','APPROVE','REJECT','BLOCK','UNBLOCK','ARCHIVE','DELETE'`), cùng các `CHECK` miền giá trị số:
     - `courses`: `price >= 0`, `average_rating BETWEEN 0 AND 5`, `total_reviews >= 0`
     - `enrollments`: `progress_percent BETWEEN 0 AND 100`
     - `quiz_configs`: `passing_score BETWEEN 0 AND 100`, `max_attempts >= 1`
     - `questions`: `points >= 0`
     - `orders` & `order_items`: `total_amount >= 0`, `discount_amount >= 0`, `final_amount >= 0`, `price >= 0`
  3. [`V3__coursehub_indexes.sql`](../../coursehub/src/main/resources/db/migration/V3__coursehub_indexes.sql): Đã loại bỏ **11 index dư thừa** (`idx_users_email`, `idx_refresh_tokens_token`, `idx_prt_token`, `idx_instructor_profiles_user_id`, `idx_categories_slug`, `idx_courses_slug`, `idx_lesson_resources_lesson_id`, `idx_reviews_enrollment_id`, `idx_user_roles_user_id`, `idx_enrollments_user_id`, `idx_progress_enrollment_id`) và bổ sung **5 index cần thiết** (`idx_courses_status_deleted`, `idx_refresh_tokens_expiry_revoked`, `idx_prt_expiry_used`, `idx_orders_status_created`, `idx_cah_actor_id`).
  4. [`V4__seed_roles.sql`](../../coursehub/src/main/resources/db/migration/V4__seed_roles.sql): Seed tối thiểu 3 vai trò RBAC (`ROLE_STUDENT`, `ROLE_INSTRUCTOR`, `ROLE_ADMIN`), không chứa tài khoản/mật khẩu demo trên production.
  5. [`V99__dev_sample_data.sql`](../../coursehub/src/main/resources/db/seed-dev/V99__dev_sample_data.sql): Chỉ kích hoạt ở `application-dev.yml` (`locations: classpath:db/migration,classpath:db/seed-dev`); đã gỡ truy vấn `SELECT ... UNION ALL` chẩn đoán cuối file để tránh sinh result-set dư thừa khi Flyway chạy.

### 2. Quy trình & Lệnh khởi tạo Database mới từ đầu
- **Local Development (Docker MySQL 8 + Redis 7 + Spring Boot Dev):**
  ```powershell
  # 1. Tạo file .env từ .env.example và đặt MYSQL_ROOT_PASSWORD, DB_PASSWORD khớp nhau
  # 2. Nếu từng có volume MySQL cũ từ phiên bản migration trước:
  docker compose down -v
  docker compose up -d
  # 3. Khởi động Backend (tự chạy V1..V4 + seed-dev/V99 và kiểm tra hibernate.ddl-auto=validate)
  cd coursehub
  .\gradlew.bat bootRun --no-daemon
  ```
- **Production (Managed MySQL 8.0 + `SPRING_PROFILES_ACTIVE=prod`):**
  - Tạo DB trống `CREATE DATABASE coursehub CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;` và user quyền hạn tối thiểu (`SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES`).
  - Flyway tự chạy `V1`–`V4` khi app khởi động (`db/seed-dev` bị loại trừ); `AdminBootstrapInitializer` tạo 1 Admin duy nhất từ `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PASSWORD` nếu được cấu hình.
- **Kiểm thử Database:** Đã đối chiếu tĩnh toàn bộ 27 Entity/10 Enum với `V1`–`V4` và quét dữ liệu `V99` không vi phạm constraint. **Chưa chạy live Flyway trên MySQL 8.0** (xem Mục G & H).

---

## D. Chi Tiết Gỡ Bỏ Dependency

| Dependency / Config | Trước | Sau | Lý do | Kết quả build |
| --- | --- | --- | --- | --- |
| `itext-core:8.0.4` & `html2pdf:5.0.4` (`build.gradle`) | Khai báo `implementation` | **Đã gỡ** | `0` import/sử dụng trong `coursehub/src/`; tính năng PDF Certificate chưa triển khai | `gradlew clean test bootJar` **PASS** |
| `poi:5.2.5` & `poi-ooxml:5.2.5` (`build.gradle`) | Khai báo `implementation` | **Đã gỡ** | `0` import/sử dụng trong `coursehub/src/`; tính năng Excel Export chưa triển khai | **PASS** |
| `mapstruct:1.5.5.Final` & `mapstruct-processor` + `compileJava` args (`build.gradle`) | Khai báo + processor | **Đã gỡ** | `0` `@Mapper` trong codebase; dùng mapper viết tay | **PASS** (Lombok vẫn hoạt động bình thường) |
| `spring-boot-starter-thymeleaf` + `spring.thymeleaf` (`build.gradle`, `application.yml`) | Khai báo + config YAML | **Đã gỡ** | `EmailServiceImpl` dựng HTML bằng `String.format`; không tồn tại `templates/` (trước từng báo WARN khi test) | **PASS** (hết cảnh báo thiếu templates/) |
| `spring-boot-starter-oauth2-client` + `spring.security.oauth2.client.*` (`build.gradle`, `application*.yml`) | Khai báo + config YAML | **Đã gỡ** | `SecurityConfig` không dùng `.oauth2Login()`; Google Sign-In gọi `tokeninfo` bằng `HttpClient` + `app.auth.google-client-id` | **PASS** |
| `commons-lang3:3.14.0`, `commons-io:2.15.1`, `ext.awsSdkVersion` (`build.gradle`) | Khai báo thừa | **Đã gỡ** | `0` import `org.apache.commons` hoặc AWS SDK | **PASS** |
| `app.certificate.*` (`src/test/resources/application.yml`) | Khai báo config mồ côi | **Đã gỡ** | `0` bean đọc `@Value("${app.certificate...}")` | **PASS** |
| `spring-boot-docker-compose` (`build.gradle:93`) | `developmentOnly` | **Giữ nguyên** | Được tham chiếu gián tiếp qua `application-dev.yml:21-25` (`spring.docker.compose`) | **PASS** |
| `react-hook-form`, `@hookform/resolvers`, `zod`, `lucide-react`, `react-hot-toast` (`package.json` & `package-lock.json`) | Khai báo `dependencies` | **Đã gỡ** (`npm uninstall`) | `0` import trong `coursehub-frontend/src/` (FE dùng `antd` Form, `@ant-design/icons`, `antd` `message`); giữ `@types/*` cho `tsc -b` | `oxlint` & `tsc -b && vite build` **PASS** |
| **Kích thước đóng gói sau cleanup** | JAR `107.0 MB` / `node_modules` 25,549 files | **JAR `75.17 MB`** / **`node_modules` 20,069 files** | Giảm **~31.85 MB** JAR (-29.8%) & **5,480 files** npm | Thành công |

---

## E. Tổng Hợp Security Audit & Khắc Phục Đã Áp Dụng

*(Tổng hợp cả phần khắc phục bảo mật mới nhất trong đợt cleanup này lẫn hệ thống control từ [SECURITY_REMEDIATION_REPORT.md](../security/SECURITY_REMEDIATION_REPORT.md))*

| Finding | Severity | File / Module | Risk | Fix đã áp dụng | Verification |
| --- | --- | --- | --- | --- | --- |
| Google OAuth fail-open & thiếu `iss`/`exp` | **CRITICAL** | `AuthServiceImpl.java`, `application.yml` | Chấp nhận Google ID token từ app khác khi `GOOGLE_CLIENT_ID` trống | Fail-closed (`403 AUTH_GOOGLE_DISABLED`) khi `googleClientId` rỗng; check `iss`, `exp`, `email_verified`; bỏ `YOUR_GOOGLE_*` | `SecurityRemediationRegressionTest` (mocked) |
| Mock Payment mở trên Production | **CRITICAL** | `OrderServiceImpl.java`, `application-prod.yml`, `CourseDetail.tsx` | Người dùng tự xác nhận đơn `MOCK-TX-` mua khóa học 0đ | Khóa sau `app.payment.mock-enabled: false`; tree-shake modal giả lập khỏi prod bundle; thêm `VITE_ENABLE_MOCK_PAYMENT=false` ở CI | `SecurityFilterChainTest` (403) + Scan bundle (`MOCK-TX` = 0) |
| Route xóa trùng & vi phạm `chk_cah_action` | **CRITICAL** | `AdminController.java`, `AdminCourseController.java`, `V2` | Lỗi 500 `DataIntegrityViolationException` & mơ hồ route | Gỡ endpoint trùng tại `AdminController`; hợp nhất `'DELETE'`, `'UNBLOCK'` vào `V2` | `SecurityRemediationRegressionTest` + `SecurityFilterChainTest` |
| Mail HealthCheck làm sập container & `-p12345678` | **CRITICAL** | `application-prod.yml`, `docker-compose*.yml` | Healthcheck fail `503` khi SMTP chậm; compose dev healthcheck hỏng khi đổi mật khẩu | Tắt `management.health.mail.enabled`, đặt SMTP timeout `5000 ms`, bắt buộc `MAIL_*` & dùng `$$MYSQL_ROOT_PASSWORD` | `docker compose config --quiet` (exit 0) |
| **BCrypt DoS / Silent Truncation (>72 bytes)** *(mới)* | **MEDIUM** | `RegisterRequest.java`, `ResetPasswordRequest.java`, `ChangePasswordRequest.java` | Chuỗi mật khẩu quá dài gây tốn CPU hash hoặc bị BCrypt cắt ngầm quá 72 byte | Giới hạn `@Size(min = 8, max = 72)` và `{8,72}` trên regex mật khẩu | Compile + JUnit DTO validation suite |
| **Thumbnail URL vượt độ dài cột DB** *(mới)* | **LOW** | `CreateCourseRequest.java` | Tràn `VARCHAR(500)` gây `DataIntegrityViolationException` thay vì `400` | Thêm `@Size(max = 500)` trên `thumbnailUrl` & xóa unused imports | Compile + Test suite |
| Bypass lockout/OTP bằng hoa-thường email & User Enum | **HIGH** | `AuthServiceImpl.java` | Né khóa tài khoản 5 lần, OTP 3 lần, cooldown 60s | Chuẩn hóa `email.trim().toLowerCase(Locale.ROOT)`; đặt TTL cho key Redis; trả thông báo chung ở `verifyOtp`/`resendOtp` | `SecurityRemediationRegressionTest` |
| IDOR Comments & Quiz Config | **HIGH** | `SecurityConfig.java`, `CommentServiceImpl.java`, `QuizController.java`, `QuizServiceImpl.java` | Đọc trộm thảo luận khóa trả phí/DRAFT và cấu hình quiz | Bỏ khỏi `PUBLIC_GET_URLS`; kiểm tra `owner \|\| admin \|\| enrolled` không `REFUNDED` | `SecurityFilterChainTest` (401/403) + Unit tests |
| Stored `javascript:` XSS URL & Upload OOM | **HIGH** | `AppUtils.java`, `urlUtils.ts`, `LearningPage.tsx`, `CloudinaryServiceImpl.java` | XSS qua URL `javascript:` & tràn heap RAM khi upload 100MB | Lọc scheme `http://`/`https://`, mở tab ngoài với `noopener,noreferrer`, upload temp-file streaming + `finally` delete | `SecurityRemediationRegressionTest` + `CloudinaryServiceImplTest` |
| Cookie Auth CSRF (`Origin`/`Referer`) & JWT Issuer | **HIGH** | `AuthController.java`, `JwtUtils.java` | Tấn công CSRF trên `/logout`/`/refresh-token`; chấp nhận token sai `issuer` | Kiểm tra `Origin`/`Referer` hợp lệ trên `CorsConfiguration`; enforce `.requireIssuer(issuer)` | `SecurityFilterChainTest` (`AUTHZ_CSRF`) + `JwtUtilsTest` |
| **`RateLimitFilter` đọc `X-Forwarded-For` thô** | **MEDIUM** | `RateLimitFilter.java:119-130` | Spoof header IP nếu Backend bị gọi trực tiếp không qua trusted reverse proxy | **Chưa sửa (ghi nhận theo thiết kế)** — cần giữ Firewall/Security Group chỉ mở port 8080 qua Nginx/Cloud LB | Cấu hình Nginx / VPC |
| **Third-party Cookie (`SameSite=None`) cross-domain** | **MEDIUM** | Deployment DNS (`vercel.app` vs `railway.app`) | Safari ITP / trình duyệt chặn cookie refresh khác root domain (eTLD+1) | **Chờ cấu hình Domain** — gắn subdomain cùng gốc (`app.domain` & `api.domain`) khi deploy | Checklist `DOMAIN_SETUP.md` |

---

## F. Design & Code Quality Audit

Chi tiết phân tích đối chiếu kiến trúc và nguyên lý thiết kế được lưu tại [`ARCHITECTURE_REVIEW.md`](../architecture/ARCHITECTURE_REVIEW.md) và [`DESIGN_PRINCIPLES_REVIEW.md`](../architecture/DESIGN_PRINCIPLES_REVIEW.md). Các điểm chính còn lại sau cleanup:

1. **Kiến trúc & Separation of Concerns:**
   - **Đã cải thiện:** Xóa `CourseFilterRequestDTO` thừa, xóa `Modal.tsx` wrapper không dùng, xóa `CourseRepository` khỏi `AdminController`, cập nhật Swagger comment sai tên enum ở `AdminModerationController.java:39`.
   - **Technical Debt (chưa refactor lớn để tránh đổi API contract/regression):**
     - `CommentController`, `ReviewController`, `NoteController` vẫn nhận `@Entity` trả từ Service để map DTO ở tầng Controller.
     - Trùng lặp `mapToCourseResponse` ở 6 Service (`CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `InstructorDashboardServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl`) kèm N+1 query đếm enrollment trong danh sách.
2. **SOLID & Cohesion Frontend:**
   - `LearningPage.tsx` (~1,860 dòng), `InstructorLessonManagementPage.tsx` (~1,115 dòng), `AdminCourses.tsx` (~970 dòng) có cohesion thấp (gom player, quiz, notes, comments, moderation vào 1 file) và tạo bundle chính `1,605.39 kB` (> 500 kB Vite warning). Nên tách component & áp dụng `React.lazy()` ở phase nâng cấp UI riêng.
3. **Validation, Exception Handling & Logging:**
   - Đã chuẩn hóa 400/404 (`GlobalExceptionHandler`), chặn `UUID` null/invalid (`ProgressController`), clamp pagination (`AppUtils`), che email log (`AppUtils.maskEmail`), chuẩn hóa max length BCrypt & URL.
   - `oxlint` còn **79 warnings** (chủ yếu `no-unused-vars` ở biến `err` trong `catch` và `exhaustive-deps` trong `useEffect`, **0 errors**).
4. **Testing Gaps:**
   - Backend test toàn bộ vẫn chạy trên **H2 `create-drop` (`flyway.enabled=false`)** và mock `StringRedisTemplate`.
   - Frontend chưa có bộ automated test (Vitest / Playwright E2E) — mới kiểm tra bằng `oxlint`, `tsc -b` và `vite build`.

---

## G. Kết Quả Kiểm Thử Sau Khi Cleanup & Chuẩn Hóa

| Hạng mục | Lệnh thực thi | Kết quả thực tế | Phạm vi & Ghi chú |
| --- | --- | --- | --- |
| **Backend Clean Test & JAR** | `cd coursehub; .\gradlew.bat clean test bootJar --no-daemon` | **PASS (`BUILD SUCCESSFUL in 1m 15s`)** | JUnit XML: **`26 suites, 150 tests, 0 failures, 0 errors, 0 skipped`**; tạo JAR `coursehub-0.0.1-SNAPSHOT.jar` (`78,822,637 bytes` = `75.17 MB`). Chạy trên H2 + Mockito |
| **Frontend Lint (`oxlint`)** | `cd coursehub-frontend; npm run lint` | **PASS (`0 errors`)** | `79 warnings and 0 errors` trên **65 files** (`99ms`) |
| **Frontend TypeScript & Build** | `cd coursehub-frontend; npm run build` | **PASS (`779ms`)** | `tsc -b && vite build` thành công; `dist/` còn 4 files (`favicon.svg`, `index.html`, `index-RSAllw3-.css` `3.76 kB`, `index-BvuqshJu.js` `1,605.39 kB` / gzip `487.32 kB`); quét JS trả về `0` cho `MOCK-TX`, `localhost:8080`, `localhost:5173`, `joeschmoe` |
| **Frontend Unit Tests (`npm run test`)** | — | **Không có script `test`** | `package.json` chỉ có `dev`, `build`, `lint`, `preview` |
| **Docker Compose Validation** | `docker compose config --quiet` & `docker compose -f docker-compose.prod.yml config --quiet` | **PASS (`exit code 0`)** | Hợp lệ cú pháp cả `dev` & `prod` khi cung cấp đủ biến môi trường bắt buộc |
| **Database Migration (`V1`–`V4` + `V99`)** | Kiểm tra đối chiếu tĩnh toàn bộ 27 Entity & seed SQL | **CHƯA CHẠY LIVE MYSQL 8.0** | Docker Desktop daemon tắt (không chạy container port `3307`); không tự ý kết nối dịch vụ `MYSQL80` cục bộ |
| **E2E Cloud / Runtime** | — | **CHƯA CHẠY** | Chưa kiểm thử live SMTP, Cloudinary upload thật, Google OAuth, Redis TLS, Vercel & Domain HTTPS |

---

## H. Việc Chưa Hoàn Thành & Bước Tiếp Theo Cho Người Dùng

1. **Xác minh thực tế Flyway `V1`–`V4` + `V99` trên MySQL 8.0 & Redis 7:**
   - Bật Docker Desktop và chạy `docker compose down -v && docker compose up -d`, sau đó chạy `cd coursehub && .\gradlew.bat bootRun --no-daemon` để xác nhận **Flyway áp dụng sạch 4 file `V1`–`V4` + `V99`** và **Hibernate `ddl-auto: validate` pass** trên MySQL 8.0 thật.
2. **Quyết định Technical Debt P3 ở Sprint tiếp theo:**
   - Hợp nhất `mapToCourseResponse` vào một mapper class dùng chung (kèm query đếm enrollment hàng loạt giảm N+1).
   - Chuyển Entity -> DTO mapping ra khỏi `CommentController`, `ReviewController`, `NoteController`.
   - Chia nhỏ `LearningPage.tsx` + bật `React.lazy()` để giảm chunk JS chính xuống dưới 500 kB và xử lý 79 cảnh báo `oxlint`; bổ sung Vitest/Playwright E2E.
   - Đưa 4 file Office mẫu ([CourseHub_Final_SRS.docx](../../CourseHub_Final_SRS.docx), [Example_Report_Final.docx](../../Example_Report_Final.docx), [Template-Technical_Final.xlsx](../../Template-Technical_Final.xlsx), [Calendar_Final.xlsx](../../Calendar_Final.xlsx)) ra khỏi thư mục gốc hoặc sang lưu trữ ngoài sau khi hoàn tất nộp/bảo vệ đồ án.
3. **Cấu hình môi trường Production cần cung cấp khi deploy:**
   - Khóa `JWT_SECRET` (>= 256-bit), MySQL TLS (`DB_URL`, `DB_USERNAME`, `DB_PASSWORD`), Redis TLS (`REDIS_*`, `REDIS_SSL_ENABLED=true`), SMTP App Password thật (`MAIL_*`), Cloudinary credentials, `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` (nếu bật Google Login), `FRONTEND_URL` & `CORS_ALLOWED_ORIGINS` cùng root domain để refresh cookie hoạt động ổn định, và giữ `APP_PAYMENT_MOCK_ENABLED=false` đến khi tích hợp cổng thanh toán thật.

