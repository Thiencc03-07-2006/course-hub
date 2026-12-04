# BÁO CÁO PHASE 7 — TESTING INFRASTRUCTURE, MYSQL 8 INTEGRATION & RUNTIME REGRESSION

**Dự án:** CourseHub  
**Phạm vi:** `coursehub-frontend/` & `coursehub/`  
**Tài liệu khảo sát:** `docs/REFACTOR_PHASE_7_SURVEY.md`  
**Trạng thái:** Hoàn thành hạ tầng Frontend Automated Testing (`14/14` tests PASS), Backend Automated Suite (`29 suites / 173 tests` PASS), Frontend Static & `vite preview` smoke test; các hạng mục phụ thuộc Docker Desktop (`MySQL 8`, `Flyway`, `Hibernate validate`, `Backend Runtime API Regression`) được ghi nhận chính xác là **BLOCKED** do Docker Desktop daemon không thể khởi chạy từ phiên shell nền.

---

## 1. Summary

- **Frontend Testing Infrastructure:** Đã cài `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` vào `devDependencies`; cấu hình `vitest.config.ts` độc lập với `vite.config.ts`; viết và chạy thành công **6 test files / 14 tests** kiểm chứng hành vi thực tế của `useLessonQuiz`, `AuthGuard`, `PublicOnlyRoute`, `LearningPage`, `CourseDetail`, `AdminCourses`, `InstructorLessonManagementPage`.
- **Backend Automated Suite:** Xác minh lại `.\gradlew.bat test` đạt **29 suites / 173 tests (0 failures, 0 errors, 0 skipped)**.
- **Docker / MySQL 8 / Flyway / Runtime API:** **BLOCKED** — `dockerDesktopLinuxEngine` không khởi chạy được từ phiên non-interactive (`Get-Process *docker*` rỗng), không sử dụng MySQL local `3306`, không xóa/reset dữ liệu hay volume hiện có.

---

## 2. Environment

- **OS:** Windows (`PowerShell 5.1`)
- **Frontend:** React `^19.2.7`, Vite `^8.1.1`, TypeScript `~6.0.2`, Oxlint `^1.71.0`
- **Backend:** Java 21, Spring Boot `3.4.0`, Gradle `9.5.1` (H2 test profile)
- **Ports:** `3306` (local MySQL — không chạm tới), `3307`/`6379`/`8080`/`5173` (không hoạt động).
- **Docker:** CLI `29.6.1` / Compose `v5.3.0`, daemon `dockerDesktopLinuxEngine` **OFFLINE**.

---

## 3. Dependency changes

Chỉ bổ sung vào `coursehub-frontend/package.json` (`devDependencies`, không đụng `dependencies` production):
- `vitest` (`^5.1.2` / installed via `npm install -D`)
- `@testing-library/react`
- `@testing-library/jest-dom`
- `jsdom`
- Cập nhật `coursehub-frontend/package-lock.json` tương ứng.
- Thêm scripts `"test": "vitest run"` và `"test:watch": "vitest"` trong `coursehub-frontend/package.json`.

---

## 4. Frontend automated test results

- **Command:** `Set-Location coursehub-frontend; npm run test`
- **Kết quả:** **PASS** (`Test Files 6 passed (6)`, `Tests 14 passed (14)`, `Duration 65.21s`).

| Test File | Số test | Kết quả | Hành vi đã kiểm chứng |
| --- | ---: | --- | --- |
| `src/test/useLessonQuiz.test.tsx` | 2 | **PASS** | Countdown mỗi giây, auto-submit đúng 1 lần với đáp án mới nhất (`selectedAnswersRef`), reset state khi đổi `lessonId` |
| `src/test/AppRouter.guards.test.tsx` | 4 | **PASS** | `AuthGuard` (unauthenticated -> `/login`, sai role -> `/403`, đúng role -> render), `PublicOnlyRoute` (admin -> `/admin/dashboard`, student -> `/dashboard`) |
| `src/test/LearningPage.test.tsx` | 2 | **PASS** | Load course & curriculum, mark complete gọi `enrollmentService.updateProgress`, chuyển bài học tiếp theo, lỗi API redirect về `/courses` |
| `src/test/CourseDetail.test.tsx` | 2 | **PASS** | Load course theo slug, checkout tạo đơn & giữ mock payment guard khi chưa bật dev mock flag, mở preview modal |
| `src/test/AdminCourses.test.tsx` | 2 | **PASS** | Load danh sách, lọc keyword, duyệt khóa học `PENDING`, validation lý do rỗng trước khi gọi `blockCourse` |
| `src/test/InstructorLessonManagementPage.test.tsx` | 2 | **PASS** | Load bài học, mở modal tài nguyên TEXT và kiểm tra validation bắt buộc, mở Quiz Builder gọi config & questions |

---

## 5. Backend automated test results

- **Command:** `Set-Location coursehub; .\gradlew.bat test`
- **Kết quả:** **PASS** (`BUILD SUCCESSFUL in 9s` / lần chạy đầy đủ trước đó `10s`; `29 suites / 173 tests / 0 failures / 0 errors / 0 skipped` trên profile `test` H2 + Mockito + MockMvc).

---

## 6. MySQL 8 integration results

- **Trạng thái:** **BLOCKED**
- **Nguyên nhân:** `dockerDesktopLinuxEngine` không chạy và không khởi chạy được từ phiên shell nền (`Start-Process "Docker Desktop.exe"` không tạo daemon pipe trong session không tương tác). Không dùng port `3306` để bảo vệ dữ liệu sẵn có, và không dùng H2 để thay thế kết quả MySQL.

---

## 7. Flyway migration results

- **Trạng thái:** **BLOCKED** (phụ thuộc container MySQL 8 test cô lập chưa khởi chạy được).

---

## 8. Hibernate validation results

- **Trạng thái:** **BLOCKED** (phụ thuộc khởi động Spring Boot với profile `dev`/test trỏ MySQL 8 thực).

---

## 9. Runtime API regression

- **Trạng thái:** **BLOCKED** (Backend Spring Boot `8080`, MySQL `3307`, Redis `6379` chưa chạy).

---

## 10. Frontend runtime smoke test

- **Phần static bundle serving (`vite preview --port 4173 --strictPort`):** **PASS** (`HTTP 200 | Length=1054 | HasRoot=True`).
- **Phần end-to-end tương tác API sống (Login/CORS/Role routes với Backend `8080`):** **BLOCKED** do Backend `8080` chưa chạy.

---

## 11. E2E test results

- **Trạng thái:** **NOT RUN / BLOCKED** (chưa phê duyệt `@playwright/test` + browser binary và chưa có Backend sống).

---

## 12. Security regression

- **Backend automated security tests (H2/MockMvc):** **PASS** (`SecurityFilterChainTest`, `SecurityRemediationRegressionTest`, `ProductionSecurityAndBusinessTest`, `AdminServiceImplTest`, `Phase1ControllersWebMvcTest`).
- **Frontend AuthGuard/PublicOnlyRoute & Mock Payment Guard tests (Vitest):** **PASS**.
- **Live runtime security probing trên server thật:** **BLOCKED** (chưa có server sống).

---

## 13. Bugs discovered

- Không phát hiện bug chức năng mới trong source code ứng dụng.
- Trong quá trình viết test, phát hiện và chỉnh test mock cho khớp hợp đồng TypeScript thật (`PageResponse.first`, `CourseCategorySummary.slug`, `OrderRecord`, `AuthContextType`, và accessible name của Ant Design button có icon).

---

## 14. Bugs fixed

- Không cần sửa business logic ứng dụng.

---

## 15. Open issues

1. Docker Desktop chưa chạy trong môi trường Windows hiện tại -> chưa chạy được MySQL 8, Flyway `V1`–`V4`/`V99`, `ddl-auto=validate` và Runtime API Regression.
2. Chưa chạy Playwright E2E trình duyệt thật.

---

## 16. Pass / Fail / Blocked matrix

| Hạng mục | Trạng thái | Chi tiết |
| --- | --- | --- |
| Frontend Lint (`oxlint`) | **PASS** | `0 errors, 10 warnings` (`102 files`) |
| Frontend Typecheck (`tsc -b`) | **PASS** | `0 errors` |
| Frontend Production Build (`vite build`) | **PASS** | `0 errors`, `✓ built` |
| Frontend Automated Tests (`npm run test`) | **PASS** | `6 files / 14 tests` pass |
| Frontend `vite preview` Static Smoke | **PASS** | `HTTP 200`, `HasRoot=True` |
| Backend Automated Suite (`.\gradlew.bat test`) | **PASS** | `29 suites / 173 tests` pass |
| Docker Isolated Test Environment | **BLOCKED** | Docker Desktop daemon offline |
| MySQL 8 + Flyway `V1`–`V4` + `V99` | **BLOCKED** | Phụ thuộc Docker MySQL 8 |
| Hibernate `ddl-auto=validate` | **BLOCKED** | Phụ thuộc MySQL 8 + Backend |
| Backend Runtime API Regression | **BLOCKED** | Phụ thuộc Backend `8080` + MySQL + Redis |
| Playwright E2E | **NOT RUN** | Chưa phê duyệt cài Playwright |

---

## 17. Production readiness assessment

- **Code, Static Security, TypeScript Contract, Bundle Optimization & Automated Unit/Component Tests:** **READY**.
- **Live MySQL 8 + Flyway + Runtime Integration Verification:** **CHƯA ĐẠT (BLOCKED)** — cần khởi động Docker Desktop tương tác trên máy và chạy nốt bước MySQL 8 + Runtime API regression trước khi deploy production.

---

## 18. Commands executed

1. `npm install -D vitest @testing-library/react @testing-library/jest-dom jsdom` (`coursehub-frontend/`)
2. `npm run lint` (`coursehub-frontend/`)
3. `.\node_modules\.bin\tsc -b` (`coursehub-frontend/`)
4. `npm run build` (`coursehub-frontend/`)
5. `npm run test` (`coursehub-frontend/`)
6. `npx vite preview --port 4173 --strictPort` + `Invoke-WebRequest http://localhost:4173/` (`coursehub-frontend/`)
7. `.\gradlew.bat test` (`coursehub/`)
8. `docker info` / `Get-Process *docker*` (xác nhận daemon offline)

---

## 19. Files modified

### Chỉnh sửa
- `coursehub-frontend/package.json`
- `coursehub-frontend/package-lock.json`
- `coursehub-frontend/src/AppRouter.tsx` *(thêm `export` cho `AuthGuard` & `PublicOnlyRoute` để test trực tiếp, không đổi logic)*

### Tạo mới
- `docs/REFACTOR_PHASE_7_SURVEY.md`
- `docs/REFACTOR_PHASE_7_REPORT.md`
- `coursehub-frontend/vitest.config.ts`
- `coursehub-frontend/src/test/setup.ts`
- `coursehub-frontend/src/test/useLessonQuiz.test.tsx`
- `coursehub-frontend/src/test/AppRouter.guards.test.tsx`
- `coursehub-frontend/src/test/LearningPage.test.tsx`
- `coursehub-frontend/src/test/CourseDetail.test.tsx`
- `coursehub-frontend/src/test/AdminCourses.test.tsx`
- `coursehub-frontend/src/test/InstructorLessonManagementPage.test.tsx`

---

## 20. Next-step recommendations

1. Mở **Docker Desktop** trực tiếp trên Windows để daemon `dockerDesktopLinuxEngine` sẵn sàng.
2. Chạy container MySQL 8 + Redis test cô lập (tránh port `3306` và không dùng `mysql_data` nếu cần giữ data cũ), chạy Backend `dev` để xác minh Flyway `V1`–`V4` + `V99` và `ddl-auto=validate`.
3. Thực thi Runtime API Regression và (nếu phê duyệt) Playwright E2E smoke test trước khi commit/deploy.

