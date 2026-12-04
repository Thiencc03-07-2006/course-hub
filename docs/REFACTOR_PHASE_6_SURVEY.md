# KHẢO SÁT MÔI TRƯỜNG PHASE 6 — AUTOMATED TESTING, RUNTIME REGRESSION & INTEGRATION VERIFICATION

**Ngày khảo sát:** 2026-12-04  
**Phạm vi:** `coursehub/` (Backend), `coursehub-frontend/` (Frontend), `docker-compose.yml`  
**Chế độ:** Read-Only Environment Audit trước khi chạy kiểm thử.

---

## 1. Cấu hình Backend & Services

- **Spring Boot `application.yml` (`coursehub/src/main/resources/application.yml`):**
  - Profile mặc định: `dev` (`SPRING_PROFILES_ACTIVE:dev`).
  - Database mặc định: `jdbc:mysql://localhost:3307/coursehub?...` (khớp `docker-compose.yml` map `127.0.0.1:3307:3306`), `jpa.hibernate.ddl-auto: validate`, `open-in-view: false`.
  - Flyway: `enabled: true`, `locations: classpath:db/migration` (`V1__coursehub_schema.sql`, `V2__coursehub_constraints.sql`, `V3__coursehub_indexes.sql`, `V4__seed_roles.sql`), `baseline-on-migrate: false`, `clean-disabled: true`, `mixed: true`. Ngoài ra có `db/seed-dev/V99__dev_sample_data.sql`.
  - Redis: `localhost:6379`.
  - External services: Cloudinary (`CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET`), Mail SMTP (`MAIL_USERNAME/PASSWORD`), Google OAuth2 (`GOOGLE_CLIENT_ID`), `JWT_SECRET`.
- **Cấu hình Test Backend (`coursehub/src/test/resources/application.yml`):**
  - Profile `test`: dùng **H2 in-memory** (`jdbc:h2:mem:testdb;MODE=MySQL`), `ddl-auto: create-drop`, `flyway.enabled: false`, JWT test secret riêng, Cloudinary/Mail mock/test values.
  - Hiện có **28 file test Java** trong `coursehub/src/test/java/` (bao gồm WebMvcTest, SecurityFilterChainTest, SecurityRemediationRegressionTest, Phase1DtoAndContractTest, Phase2CourseMapperAndBatchQueryTest, ServiceImpl tests).

---

## 2. Cấu hình Frontend & Test Tooling

- **`coursehub-frontend/package.json`:**
  - Package manager: `npm` (có `package-lock.json`).
  - React `^19.2.7`, React DOM `^19.2.7`, React Router DOM `^7.18.1`, Vite `^8.1.1`, TypeScript `~6.0.2`, Oxlint `^1.71.0`.
  - **Chưa có test framework** (`vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@playwright/test` chưa được cài đặt).
  - Không có file `.env*` chứa credentials test trong `coursehub-frontend/`.

---

## 3. Trạng thái Port & Dịch vụ hiện tại

Kiểm tra các cổng đang lắng nghe trên máy local (`Get-NetTCPConnection`):
- Port `3306` (MySQL local của máy): **Listen** *(không rõ dữ liệu hiện hữu — tuyệt đối không đụng hoặc reset)*.
- Port `3307` (Docker MySQL `coursehub-mysql`): **Không chạy**.
- Port `6379` (Redis `coursehub-redis`): **Không chạy**.
- Port `8080` (Backend Spring Boot): **Không chạy**.
- Port `5173` (Frontend Vite Dev): **Không chạy**.

---

## 4. Phân loại khả năng kiểm thử ở Phase 6

1. **Có thể chạy ngay an toàn (không cần cài dependency hay đụng DB ngoài):**
   - Toàn bộ Backend test suite (`.\gradlew.bat test` trên H2 + Mockito + MockMvc): xác minh DTO validation, Security/Role escalation, Entity leak prevention, CourseMapper, Batch query, N+1 regression, Quiz/Note/Admin/Auth/Course services.
   - Frontend static verification (`npm run lint`, `tsc -b`, `npm run build`) xác nhận production build & lazy-loaded chunks.
2. **Cần phê duyệt thêm `devDependencies` trước khi triển khai:**
   - **Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`** cho Frontend unit/component tests (`useLessonQuiz`, `AuthGuard`, `LearningPage`, `CourseDetail`, `AdminCourses`, `InstructorLessonManagementPage`).
   - **Playwright (`@playwright/test`)** nếu triển khai Frontend E2E browser tests.
3. **Cần môi trường Docker/DB test cô lập + test credentials:**
   - **MySQL 8 Flyway Migration (`V1`–`V4`, `V99`)**: cần bật container `mysql:8.0` trên cổng `3307` (hoặc DB test riêng cô lập) với `MYSQL_ROOT_PASSWORD` và Redis `6379`.
   - **Runtime API Regression & E2E**: cần Backend Spring Boot (`8080`) + MySQL 8 + Redis + biến môi trường dev (`JWT_SECRET`, v.v.) và tài khoản test Student/Instructor/Admin.
4. **Không chạy ở Phase này (bảo vệ an toàn):**
   - Không chạy migration lên MySQL local port `3306` đang tồn tại sẵn.
   - Không test thanh toán thật, không dùng credentials thật.

