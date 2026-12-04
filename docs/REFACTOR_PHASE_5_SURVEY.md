# KHẢO SÁT FRONTEND PHASE 5 — PRODUCTION OPTIMIZATION & REGRESSION TESTING

**Ngày khảo sát:** 2026-12-04  
**Phạm vi:** `coursehub-frontend/` (Read-Only Survey trước khi chỉnh sửa code)  
**Tài liệu tham chiếu:** `docs/REFACTOR_PHASE_4_REPORT.md`, `src/AppRouter.tsx`, `vite.config.ts`, `package.json`

---

## 1. Hiện trạng Bundle, Router & Cấu hình Vite

- **`package.json`:**
  - `react` `^19.2.7`, `react-dom` `^19.2.7`, `react-router-dom` `^7.18.1`
  - `antd` `^6.5.1`, `@ant-design/icons` `^6.3.2`, `axios` `^1.18.1`, `dompurify` `^3.5.1`
  - Build/lint: `vite` `^8.1.1`, `@vitejs/plugin-react` `^6.0.3`, `typescript` `~6.0.2`, `oxlint` `^1.71.0`
  - **Chưa có test framework** (`vitest`, `@testing-library/react`, `playwright`, v.v. chưa được cài đặt; chỉ có scripts `dev`, `build`, `lint`, `preview`).
- **`vite.config.ts`:** Chỉ cấu hình `plugins: [react()]`, chưa có `build.rollupOptions` / `manualChunks` (`rolldownOptions` trên Vite 8).
- **`src/AppRouter.tsx`:**
  - Toàn bộ **31 trang** (`Login`, `Register`, `HomePage`, `CourseCatalog`, `CourseDetail`, `LearningPage`, `QuizPage`, tất cả trang `Instructor*` và `Admin*`) đang được **import eager** ngay tại top-level.
  - Kết quả build sau Phase 4: duy nhất 1 bundle JS lớn `dist/assets/index-quLs_Avi.js` = **`1,611.86 kB`** (gzip: `489.77 kB`) + CSS `3.76 kB`.

---

## 2. Phân tích Code Splitting (`React.lazy` & `Suspense`)

### Các module nên giữ eager
- `AppRouter.tsx`, `AuthGuard`, `PublicOnlyRoute`, `ErrorPages` (`PageNotFound`, `AccessDenied`, `ServerError`) — nhẹ, cần phản hồi tức thì cho fallback/guard.
- `StudentLayout`, `AdminLayout` có thể giữ eager hoặc lazy tùy tác động; giữ eager hoặc lazy cùng outlet đều an toàn, nhưng ưu tiên lazy load toàn bộ **Page components** nặng để tách riêng bundle theo từng luồng Guest/Student/Instructor/Admin.

### Các Page phù hợp `React.lazy()`
- **Auth:** `Login`, `Register`, `VerifyOtp`, `ForgotPassword`, `ResetPassword`
- **Public / Student:** `HomePage`, `CourseCatalog`, `CourseDetail`, `InstructorProfilePage`, `StudentDashboard`, `UserProfile`, `WishlistPage`, `FavoritePage`, `OrderHistoryPage`, `LearningPage`, `QuizPage`
- **Instructor:** `InstructorDashboardPage`, `InstructorCourseManagementPage`, `InstructorChapterManagementPage`, `InstructorLessonManagementPage`, `InstructorReviews`, `InstructorStudentsPage`, `InstructorProfileSettingsPage`
- **Admin:** `AdminDashboard`, `AdminUsers`, `AdminCategories`, `AdminCourses`, `AdminReviews`, `AdminReportsPage`, `AdminStatisticsPage`

### `Suspense` Fallback
- Tái sử dụng spinner Ant Design hiện có trong `AppRouter.tsx` (`Spin` với `LoadingOutlined`) làm `Suspense` fallback cho `<Routes>`, giữ nguyên UX đồng nhất khi chuyển route.

---

## 3. Phân tích Vite Chunk Optimization

- Vì `antd` (`^6.5.1`) + `@ant-design/icons` + `react`/`react-dom`/`react-router-dom` + `dompurify` + `axios` chiếm phần lớn kích thước `1,611.86 kB`, việc cấu hình `manualChunks` an toàn trong `vite.config.ts` (Vite 8 dùng Rolldown dưới nền, hỗ trợ `build.rollupOptions.output.manualChunks` hoặc hàm `manualChunks(id)`) sẽ giúp:
  - Tách `react-vendor` (`react`, `react-dom`, `react-router-dom`) để browser cache dài hạn.
  - Tách `antd-vendor` (`antd`, `@ant-design/icons`, `@ant-design/*`, `rc-*`) riêng khỏi code nghiệp vụ ứng dụng.
  - Tách `utils-vendor` (`axios`, `dompurify`).
- Không chia quá vụn thành hàng chục chunk nhỏ, không nâng cấp hay thêm dependency.

---

## 4. Phân tích 47 `oxlint` Warnings Hiện Tại

| Rule | Số lượng | Phân tích an toàn |
| --- | ---: | --- |
| `eslint(no-unused-vars)` | 29 | Chủ yếu là `catch (err)` / `catch (err: any)` không dùng biến `err` -> đổi thành `catch {` giữ nguyên 100% behavior |
| `eslint(no-useless-escape)` | 5 | `\&`, `\?` trong regex YouTube (`LessonResourceModal.tsx`) và `\[` trong character class (`Register.tsx`, `UserProfile.tsx`) -> bỏ escape thừa giữ nguyên semantics regex |
| `react-hooks(exhaustive-deps)` | 9 | Tại `AdminReviews.tsx`, `AdminUsers.tsx`, `CourseCatalog.tsx`, `QuizPage.tsx`, `Login.tsx`... Cần kiểm tra kỹ closure & tránh vòng lặp vô hạn; chỉ sửa những chỗ an toàn rõ ràng |
| `react(jsx-key)` | 3 | Thiếu `key` prop trong array/list render -> kiểm tra & bổ sung `key` hợp lệ |
| `react(only-export-components)` | 1 | `AuthContext.tsx` export cả `AuthProvider` và `useAuth` -> giữ nguyên để không đổi cấu trúc import toàn dự án |

---

## 5. Đánh giá Automated Testing & Runtime Regression

- **Automated Test Framework:** Hiện **chưa có** Vitest / React Testing Library / Playwright trong `package.json`.
  - Theo ràng buộc Phase 5 ("Không tự cài dependency ngay", "Không thêm dependency nếu chưa đánh giá tương thích và báo cáo"), **không tự ý `npm install`** trong Phase 5.
  - Sẽ đánh giá tính tương thích (`vitest` + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom` với React 19 & Vite 8) và lập Test Plan chi tiết cho Phase tiếp theo trong báo cáo.
- **Runtime Environment:** Port `3306` (MySQL) đang listen, nhưng port `8080` (Spring Boot Backend) **không chạy**. Theo ràng buộc Phase 5, không tự bật Docker/migration hay giả lập runtime test; ghi nhận rõ trạng thái chưa chạy runtime và hoàn thành tối đa các kiểm tra tĩnh (`oxlint`, `tsc -b`, `vite build`, phân tích chunk & kiểm tra code routing/auth guard).

