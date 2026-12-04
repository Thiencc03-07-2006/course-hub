# BÁO CÁO REFACTOR PHASE 5 — FRONTEND PRODUCTION OPTIMIZATION & REGRESSION TESTING

**Dự án:** CourseHub  
**Phạm vi:** `coursehub-frontend/` (React 19 + TypeScript + Vite 8 + Ant Design 6 + Axios)  
**Tài liệu khảo sát:** `docs/REFACTOR_PHASE_5_SURVEY.md`  
**Trạng thái:** Hoàn thành code splitting, tối ưu Vite chunk, dọn cảnh báo lint an toàn & lập kế hoạch kiểm thử (chưa commit/push Git theo đúng quy tắc)

---

## 1. Survey ban đầu

Chi tiết khảo sát được ghi nhận tại `docs/REFACTOR_PHASE_5_SURVEY.md`:
- `src/AppRouter.tsx` import eager toàn bộ 31 trang, tạo 1 bundle JS đơn `1,611.86 kB`.
- `vite.config.ts` chưa có cấu hình `manualChunks`.
- `oxlint` còn `47` cảnh báo (`29` `no-unused-vars`, `9` `exhaustive-deps`, `5` `no-useless-escape`, `3` `jsx-key`, `1` `only-export-components`).
- `package.json` chưa cài đặt framework test tự động; Backend (`8080`) không chạy tại thời điểm kiểm tra (chỉ có MySQL port `3306` đang listen).

---

## 2. Code splitting đã triển khai

- Tại `src/AppRouter.tsx`:
  - Chuyển các page sang `React.lazy(() => import('./pages/...'))`.
  - Bọc `<Routes>` trong `<Suspense fallback={<RouteFallback description="Đang tải CourseHub..." />}>` tái sử dụng spinner `Spin` + `LoadingOutlined` hiện có.
  - Giữ eager `StudentLayout`, `AdminLayout`, `AuthGuard`, `PublicOnlyRoute` và `ErrorPages` (`PageNotFound`, `AccessDenied`, `ServerError`) để phản hồi ngay lập tức khi điều hướng hoặc xử lý lỗi/redirect.
  - Giữ nguyên 100% URL paths, route params, `allowedRoles`, và logic `Navigate` redirect.

---

## 3. Các route đã lazy load (`30` Page components)

- **Public & Auth:** `HomePage`, `CourseCatalog`, `CourseDetail`, `InstructorProfilePage`, `Login`, `Register`, `VerifyOtp`, `ForgotPassword`, `ResetPassword`.
- **Student:** `StudentDashboard`, `UserProfile`, `WishlistPage`, `FavoritePage`, `OrderHistoryPage`, `LearningPage`, `QuizPage`.
- **Instructor:** `InstructorDashboardPage`, `InstructorCourseManagementPage`, `InstructorChapterManagementPage`, `InstructorLessonManagementPage`, `InstructorReviews`, `InstructorStudentsPage`, `InstructorProfileSettingsPage`.
- **Admin:** `AdminDashboard`, `AdminUsers`, `AdminCategories`, `AdminCourses`, `AdminReviews`, `AdminReportsPage`, `AdminStatisticsPage`.

---

## 4. Vite chunk optimization

Tại `coursehub-frontend/vite.config.ts`, bổ sung `build.rollupOptions.output.manualChunks(id)` cho `node_modules`:
- **`react-vendor`**: `react`, `react-dom`, `react-router-dom`, `react-router` (`43.16 kB` / `15.46 kB` gzip).
- **`antd-vendor`**: `antd`, `@ant-design/*`, `@rc-component/*`, `rc-*` (`1,208.68 kB` / `382.08 kB` gzip).
- **`utils-vendor`**: `axios`, `dompurify` (`75.45 kB` / `28.74 kB` gzip).

Không nâng cấp package, không thêm dependency và không phát sinh cảnh báo circular dependency.

---

## 5. Bundle size trước và sau

| Giai đoạn | Main Entry Chunk | Vendor Chunks | Page Chunks tiêu biểu |
| --- | --- | --- | --- |
| **Trước Phase 5** (Eager, no `manualChunks`) | `index-quLs_Avi.js`: **`1,611.86 kB`** (`489.77 kB` gzip) | N/A | N/A (gộp chung 1 file) |
| **Sau Phase 1** (`React.lazy` only) | `index-H8Q8xQnS.js`: `160.94 kB` (`52.52 kB` gzip) | `jsx-runtime`: `522.93 kB` (`174.50 kB` gzip) | `LearningPage`: `44.38 kB`, `AdminCourses`: `31.81 kB`, `CourseDetail`: `25.79 kB` |
| **Sau Phase 2** (`React.lazy` + `manualChunks`) | `index-hEQPueCm.js`: **`26.60 kB`** (`7.38 kB` gzip) | `react-vendor`: `43.16 kB`; `utils-vendor`: `75.45 kB`; `antd-vendor`: `1,208.68 kB` (`382.08 kB` gzip) | `LearningPage`: `40.64 kB`, `InstructorLessonManagementPage`: `25.99 kB`, `CourseDetail`: `24.97 kB`, `AdminCourses`: `19.42 kB`, `HomePage`: `12.56 kB` |

- Main entry bundle tải ban đầu giảm từ **`1,611.86 kB`** xuống **`26.60 kB`** (và chỉ load thêm `react-vendor` + `utils-vendor` + `antd-vendor` được browser cache lâu dài + chunk trang hiện tại).

---

## 6. Lint warnings trước và sau

- **Trước Phase 5:** `47 warnings, 0 errors` (trên 94 files).
- **Sau Phase 5:** **`10 warnings, 0 errors`** (trên 94 files — giảm `37` warnings, không dùng bất kỳ `disable` rule nào).

---

## 7. Các warning đã sửa

1. **5 `eslint(no-useless-escape)`:**
   - `src/components/instructor/lessons/LessonResourceModal.tsx` (dòng 40: bỏ escape thừa `\&`, `\?` trong regex YouTube).
   - `src/pages/Register.tsx` (dòng 51) & `src/pages/UserProfile.tsx` (dòng 112): bỏ `\[` thừa trong character class `[^...]`, giữ nguyên tập ký tự loại trừ.
2. **3 `react(jsx-key)`:**
   - `src/pages/InstructorChapterManagementPage.tsx` (dòng 129, 136, 148): thêm `key="lessons"`, `key="edit"`, `key="delete"` cho mảng `actions` của `List.Item`.
3. **29 `eslint(no-unused-vars)`:**
   - Thay `catch (err)` / `catch (err: any)` không sử dụng biến `err` thành `catch` tại đúng 29 vị trí thuộc 19 file (`AuthContext.tsx`, `StudentDashboard.tsx`, `WishlistPage.tsx`, `FavoritePage.tsx`, `AdminReviews.tsx`, `InstructorReviews.tsx`, `UserProfile.tsx`, `InstructorDashboardPage.tsx`, `AdminReportsPage.tsx`, `InstructorProfileSettingsPage.tsx`, `InstructorChapterManagementPage.tsx`, `InstructorProfilePage.tsx`, `AdminDashboard.tsx`, `AdminUsers.tsx`, `InstructorCourseManagementPage.tsx`, `AdminStatisticsPage.tsx`, `CourseCatalog.tsx`, `AdminCategories.tsx`).

**10 cảnh báo giữ lại có chủ đích:**
- `9` `react-hooks(exhaustive-deps)` tại `CourseCatalog.tsx`, `AdminUsers.tsx`, `AdminReviews.tsx`, `InstructorReviews.tsx`, `InstructorChapterManagementPage.tsx`, `InstructorProfileSettingsPage.tsx`, `Login.tsx`, `QuizPage.tsx` (tránh thêm hàm fetch đọc search input vào deps gây gọi API theo từng phím gõ hoặc thay đổi vòng đời timer/script ngoài phạm vi).
- `1` `react(only-export-components)` tại `src/context/AuthContext.tsx` (export `useAuth` cùng `AuthProvider` để giữ nguyên import toàn dự án).

---

## 8. Automated test framework

- **Hiện trạng:** `coursehub-frontend/package.json` **chưa có** test framework (`vitest`, `@testing-library/react`, `jest`, `playwright`).
- **Đánh giá tương thích (chưa cài đặt để tuân thủ ràng buộc không tự thêm dependency):**
  - Đề xuất bộ **Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`** (cùng hệ sinh thái Vite 8, hỗ trợ React 19 + TypeScript `~6.0.2`, chỉ nằm ở `devDependencies`, không ảnh hưởng production bundle).

---

## 9. Test cases và kết quả

- Do chưa có framework test cài đặt sẵn, chưa chạy automated unit/component test trong Phase 5.
- **Test Plan đề xuất (ưu tiên theo Phase 5):**
  1. `useLessonQuiz`: countdown giảm mỗi giây, auto-submit khi `quizTimeLeft <= 0` với đáp án mới nhất (`selectedAnswersRef`), chống double-submit (`autoSubmittedAttemptIdRef`), reset state khi đổi `lessonId`.
  2. `LearningPage`: điều hướng bài học, `cancelled` guard khi đổi `courseId`, cập nhật progress, notes, quiz, comments.
  3. `InstructorLessonManagementPage`: CRUD lesson (`LessonFormModal`), upload resource & validation reading (`LessonResourceModal`), Quiz Builder CRUD & reorder (`QuizBuilderModal`).
  4. `CourseDetail`: fetch theo `slug`, enrollment/wishlist/favorite, preview modal, mock payment guard, review & report.
  5. `AdminCourses`: filter/pagination, detail modal 4 tab, approve/reject/block/unblock/soft-delete.

---

## 10. Runtime regression test đã thực hiện

- **Kiểm tra cổng dịch vụ:** Port `3306` (MySQL) đang listen, nhưng port `8080` (Spring Boot Backend) **không chạy**.
- Theo ràng buộc Phase 5 (không tự bật Docker/migration, không ghi kết quả giả định), **chưa thực hiện runtime E2E test** với Backend/DB sống.
- Đã kiểm tra tĩnh cấu trúc `AppRouter.tsx` (direct URL, nested routes `/instructor/*`, `/admin/*`, `/dashboard`, `/learning/course/:courseId`, `AuthGuard` role check, `PublicOnlyRoute` redirect, `/403`, `/404`, `*`).

---

## 11. Các test chưa thực hiện và lý do

1. **Automated Vitest/RTL tests:** Chưa cài `vitest` / `@testing-library/react` do ràng buộc không tự thêm dependency trước khi được phê duyệt.
2. **Runtime E2E tests (Login/Refresh token/Learning/Quiz/Instructor/Admin):** Backend Spring Boot (`8080`) không chạy tại thời điểm kiểm tra.

---

## 12. Rủi ro còn tồn tại

- `antd-vendor` (`1,208.68 kB`, `382.08 kB` gzip) vẫn vượt ngưỡng cảnh báo `500 kB` mặc định của Vite do đặc thù thư viện Ant Design 6; tuy nhiên chỉ tải 1 lần và được cache tách biệt hoàn toàn khỏi code app (`26.60 kB`).
- 9 cảnh báo `exhaustive-deps` ở các trang chưa refactor (`CourseCatalog`, `AdminUsers`, `QuizPage`, v.v.) vẫn cần chú ý nếu nâng cấp logic tìm kiếm/filter ở Phase sau.
- Chưa có xác minh runtime E2E với Backend + MySQL sống.

---

## 13. Kết quả lint

Chạy `npm run lint` (`oxlint`) sau lần sửa cuối:

```text
Found 10 warnings and 0 errors.
Finished in 20ms on 94 files with 103 rules using 12 threads.
```

- **Exit code:** `0`.

---

## 14. Kết quả typecheck

Chạy `.\node_modules\.bin\tsc -b` sau lần sửa cuối:

- **Exit code:** `0` (`0` lỗi TypeScript).

---

## 15. Kết quả build

Chạy `npm run build` (`tsc -b && vite build`) sau lần sửa cuối:

```text
vite v8.1.4 building client environment for production...
✓ 3208 modules transformed.
dist/assets/index-hEQPueCm.js     26.60 kB │ gzip:   7.38 kB
dist/assets/react-vendor-*.js     43.16 kB │ gzip:  15.46 kB
dist/assets/utils-vendor-*.js     75.45 kB │ gzip:  28.74 kB
dist/assets/antd-vendor-*.js   1,208.68 kB │ gzip: 382.08 kB
✓ built in 1.00s
```

- **Exit code:** `0`.

---

## 16. Đề xuất Phase 6

1. **Phê duyệt cài đặt `vitest` + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`** vào `devDependencies` để triển khai bộ test cho `useLessonQuiz` và 4 luồng trang trọng tâm.
2. **Chạy Runtime Regression E2E** trên môi trường dev (Backend Spring Boot + MySQL 8 + Frontend `vite preview` / `vite dev`) để xác minh thực tế Login/Refresh Token, Learning/Quiz, Instructor Upload, Checkout/Mock Payment Guard và Admin Moderation.
3. **Chuẩn hóa phần `exhaustive-deps` còn lại** (tách search draft state vs applied filter state ở `CourseCatalog`, `AdminUsers`, `AdminReviews` để đạt `0` cảnh báo `oxlint`).

