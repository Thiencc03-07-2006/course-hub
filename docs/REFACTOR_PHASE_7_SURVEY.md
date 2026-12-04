# KHẢO SÁT MÔI TRƯỜNG PHASE 7 — TESTING INFRASTRUCTURE, MYSQL 8 INTEGRATION & RUNTIME REGRESSION

**Ngày khảo sát:** 2026-12-04  
**Chế độ:** Read-Only Environment Survey (chưa sửa file, chưa cài dependency, chưa khởi chạy Docker/DB).

---

## 1. Môi trường hiện có

### Git & Workspace
- **Branch hiện tại:** `main` (`135` dòng thay đổi/untracked từ các Phase 1–6 chưa commit).
- **Backend (`coursehub/`):** Java 21, Gradle Wrapper (`gradlew.bat`), Spring Boot `3.4.0`, Flyway (`V1`–`V4` + `V99__dev_sample_data.sql`), H2 test suite (`29` suites / `173` tests pass).
- **Frontend (`coursehub-frontend/`):** React `^19.2.7`, React DOM `^19.2.7`, React Router DOM `^7.18.1`, Vite `^8.1.1`, TypeScript `~6.0.2`, Ant Design `^6.5.1`, Oxlint `^1.71.0` (`10` warnings, `0` errors), production build `26.60 kB` entry + lazy chunks.

### Cấu hình Profiles & Docker
- **`application.yml` (`default: dev`):** `DB_URL=jdbc:mysql://localhost:3307/coursehub`, `jpa.hibernate.ddl-auto: validate`, `flyway.clean-disabled: true`, `baseline-on-migrate: false`.
- **`application-dev.yml`:**
  - `flyway.locations: classpath:db/migration,classpath:db/seed-dev` (chạy V1–V4 và V99).
  - `spring.docker.compose.enabled: true`, `file: ../docker-compose.yml`, `lifecycle-management: start-only`.
  - `app.dev.mock-email: true`, `mock-otp: "123456"`, `app.payment.mock-enabled: true`, `app.auth.mock-oauth2-enabled: true`.
  - `app.cors.allowed-origins: http://localhost:3000,http://localhost:5173`.
- **`docker-compose.yml`:**
  - `coursehub-mysql` (`mysql:8.0`, map `127.0.0.1:3307:3306`, volume `mysql_data`, dùng `.env` `MYSQL_ROOT_PASSWORD`).
  - `coursehub-redis` (`redis:7.0-alpine`, map `127.0.0.1:6379:6379`, volume `redis_data`).
- **`.env` & `.env.example`:** Đều tồn tại ở thư mục gốc *(không in nội dung secret ra báo cáo)*.

### Trạng thái dịch vụ & cổng hiện tại
- **Docker CLI:** `29.6.1`, **Docker Compose:** `v5.3.0`.
- **Docker Daemon (`dockerDesktopLinuxEngine`):** **Chưa chạy** (`failed to connect to the docker API`).
- **Port `3306` (MySQL local của máy):** Đang listen *(tuyệt đối không sử dụng hoặc chạy migration lên port này)*.
- **Ports `3307`, `6379`, `8080`, `5173`:** Đều chưa chạy.

---

## 2. Dependency cần bổ sung (chỉ ở `devDependencies`)

### Frontend Unit / Component Testing (Khuyến nghị ưu tiên)
Kiểm tra tương thích từ npm registry cho `coursehub-frontend/` (`react@19.2.7`, `vite@8.1.1`):
- `vitest` (`5.1.2`, `peerDependencies.vite: ^6.4.0 || ^7.0.0 || ^8.0.0`)
- `@testing-library/react` (`16.3.3`, `peerDependencies.react: ^18.0.0 || ^19.0.0`)
- `@testing-library/jest-dom` (`8.0.0`)
- `jsdom` (`31.0.1`)

### Frontend E2E Testing (Tùy chọn nếu chạy E2E trình duyệt)
- `@playwright/test` (`1.65.2`) — cần tải browser binary (`npx playwright install chromium`) nếu được phê duyệt.

*(Không thay đổi `dependencies` production, không nâng cấp React/Vite/AntD/TypeScript.)*

---

## 3. Cấu hình dự kiến cần bổ sung/điều chỉnh (sau phê duyệt)

1. **Frontend Testing:**
   - Thêm `"test": "vitest run"` và `"test:watch": "vitest"` vào `coursehub-frontend/package.json`.
   - Cấu hình `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }` (tại `vitest.config.ts` riêng để không ảnh hưởng `vite.config.ts` production build).
2. **Isolated MySQL 8 Test Environment:**
   - Để tránh đụng volume `mysql_data` của dev nếu đã tồn tại từ trước, khuyến nghị chạy một container MySQL 8 + Redis test hoàn toàn cô lập (ví dụ `docker compose -p coursehub-phase7-test ...` hoặc DB `coursehub_test` trên port riêng / container tạm không đụng `3306` và không xóa `mysql_data`).

---

## 4. Test case đề xuất

1. **Frontend Automated Tests (Vitest + RTL):**
   - `useLessonQuiz`: countdown, auto-submit đúng 1 lần (`autoSubmittedAttemptIdRef`), dùng đáp án mới nhất (`selectedAnswersRef`), reset state khi đổi `lessonId`.
   - `AuthGuard` & `PublicOnlyRoute`: loading spinner, unauthenticated -> `/login`, sai role -> `/403`, authenticated public route -> redirect `/dashboard` hoặc `/admin/dashboard`.
   - `LearningPage`: chuyển bài học, cancellation guard khi unmount/đổi course, mark complete/progress, notes CRUD, comments/report.
   - `CourseDetail`: load course theo slug, enrollment/wishlist/favorite, preview modal, mock payment guard, review/report.
   - `AdminCourses`: filter, pagination, detail modal, approve/reject, block/unblock, soft delete.
   - `InstructorLessonManagementPage`: lesson create/update, resource validation, quiz config & question CRUD, upload error handling.
2. **MySQL 8 + Flyway + Hibernate Validation:** Chạy `V1`–`V4` + `V99` từ DB rỗng trên MySQL 8 cô lập, kiểm tra bảng/index/FK/unique constraint và khởi động Spring Boot với `ddl-auto=validate`.
3. **Backend Runtime API Regression & Security Regression:** Auth (login/refresh cookie/logout/401), Authorization (role escalation `ROLE_ADMIN`, IDOR, ownership), Student/Instructor/Admin/Order flows, Pagination, Soft delete.
4. **Frontend Runtime Smoke & E2E:** `vite preview` kết nối Backend dev, kiểm tra lazy routes, protected redirect, console/network errors.

---

## 5. Nguy cơ ảnh hưởng dữ liệu

- **Rủi ro với MySQL local `3306`:** Tuyệt đối không kết nối tới `localhost:3306`.
- **Rủi ro với Docker volume `mysql_data`:** Nếu Docker Desktop đã có sẵn volume `mysql_data` từ trước, `docker compose up` trực tiếp sẽ dùng lại dữ liệu cũ hoặc lỗi Flyway nếu schema cũ khác V1; do đó cần kiểm tra `docker ps -a` / `docker volume ls` ngay sau khi Docker Desktop được bật và ưu tiên DB/project test cô lập (`-p coursehub-test` hoặc container MySQL 8 sạch).
- **Rủi ro với `package-lock.json`:** Cài `vitest` + RTL sẽ cập nhật `package-lock.json` phần `devDependencies` (cần phê duyệt trước khi chạy `npm install -D`).

---

## 6. Những việc có thể thực hiện an toàn vs Cần phê duyệt

- **Đã thực hiện an toàn trong Phase 0:** Khảo sát Git, Gradle, npm registry compatibility, `.env` presence, port & Docker daemon status.
- **Cần bạn phê duyệt trước khi tiếp tục Phase 7:**
  1. Cho phép cài `devDependencies` (`vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`) vào `coursehub-frontend/`.
  2. Cho phép bật **Docker Desktop** (hoặc xác nhận khởi chạy container MySQL 8 + Redis cô lập trên port `3307`/`6379` hoặc project test riêng) để chạy Flyway `V1`–`V4` + `V99`, Backend runtime API regression và `vite preview` smoke test.
  3. *(Tùy chọn)* Cho phép cài `@playwright/test` + browser binary nếu muốn chạy E2E trình duyệt tự động.

