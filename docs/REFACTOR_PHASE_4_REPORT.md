# BÁO CÁO REFACTOR PHASE 4 — REACT COMPONENT REFACTORING & PERFORMANCE OPTIMIZATION

**Dự án:** CourseHub  
**Phạm vi:** `coursehub-frontend/` (React 19 + TypeScript + Vite + Ant Design)  
**Tài liệu khảo sát:** `docs/REFACTOR_PHASE_4_SURVEY.md`  
**Trạng thái:** Hoàn thành refactor 4 trang ưu tiên & kiểm thử tĩnh (chưa commit/push Git theo đúng quy tắc)

---

## 1. Khảo sát trước refactor

Chi tiết khảo sát được ghi nhận tại `docs/REFACTOR_PHASE_4_SURVEY.md`. Bốn trang lớn nhất trong `coursehub-frontend/src/pages/` có độ phức tạp cao về số dòng, số lượng `useState` và số lượng trách nhiệm UI/nghiệp vụ gộp chung trong một file:

| Trang | Trước refactor (dòng) | Sau refactor (dòng) | `useState` tại Page (trước -> sau) |
| --- | ---: | ---: | --- |
| `LearningPage.tsx` | 1856 | 573 | 39 -> 11 *(phần còn lại cô lập trong subcomponent/hook)* |
| `InstructorLessonManagementPage.tsx` | 1116 | 241 | 18 -> 9 *(form/quiz/resource state chuyển vào modal)* |
| `CourseDetail.tsx` | 1102 | 663 | 32 -> 11 *(review & report state tách ra)* |
| `AdminCourses.tsx` | 874 | 534 | 26 *(modal JSX & chi tiết tách riêng)* |

---

## 2. Các Component đã tách

### Nhóm Learning (`src/components/learning/`)
1. `CurriculumSidebar.tsx`: Thanh đề cương khóa học trên desktop và `Drawer` trên mobile.
2. `LessonContentViewer.tsx`: Hiển thị nội dung theo loại bài học (`VIDEO` YouTube/Vimeo/HTML5, `PDF` với state `pdfZoom` nội bộ, `TEXT` qua `DOMPurify.sanitize`, `QUIZ` qua `LearningQuizSection`).
3. `LearningQuizSection.tsx`: Giao diện làm bài trắc nghiệm, đồng hồ đếm ngược, giải thích đáp án và bảng lịch sử làm bài.
4. `LessonNotesPanel.tsx`: CRUD ghi chú cá nhân và tua nhanh `videoRef` theo mốc thời gian.
5. `LessonCommentsSection.tsx`: Tải bình luận, cây bình luận lồng nhau (`depth < 3`), trả lời/sửa/xóa và mở báo cáo bình luận.
6. `CourseLearningHero.tsx`: Khối giới thiệu khóa học khi chưa chọn bài học.
7. `ReportContentModal.tsx`: Modal báo cáo vi phạm dùng chung cho bình luận, khóa học (`LearningPage`) và đánh giá (`CourseReviewsTab`).

### Nhóm Instructor Lessons (`src/components/instructor/lessons/`)
1. `RichTextEditor.tsx`: Bộ soạn thảo HTML cho bài học dạng `TEXT`.
2. `LessonFormModal.tsx`: Modal tạo mới / chỉnh sửa thông tin cơ bản của bài học.
3. `LessonResourceModal.tsx`: Modal thiết lập tài nguyên Video URL / Upload Video/PDF lên Cloudinary / Nội dung Reading.
4. `QuizBuilderModal.tsx`: Modal cấu hình Quiz, CRUD câu hỏi/đáp án, sắp xếp thứ tự câu hỏi và xem trước Quiz.

### Nhóm Admin Courses (`src/components/admin/courses/`)
1. `AdminCourseDetailModal.tsx`: Modal chi tiết khóa học (4 tab: Thông tin cơ bản, Nội dung khóa học, Trắc nghiệm, Đánh giá) kèm nút duyệt/từ chối/chặn/bỏ chặn theo trạng thái.
2. `AdminCourseActionModals.tsx`: Gom 3 modal phụ trợ (Chặn khóa học, Ghi chú Approve/Reject, Xem lý do).

### Nhóm Course Detail (`src/components/course-detail/`)
1. `CourseReviewsTab.tsx`: Tách `CourseReviewsTab` từ nội bộ `CourseDetail.tsx` ra file riêng, tái sử dụng `ReportContentModal`.
2. `CoursePreviewModal.tsx`: Modal học thử miễn phí (`VIDEO`/`PDF`/`TEXT`/`QUIZ`).
3. `CoursePaymentModal.tsx`: Modal thanh toán, giữ nguyên guard `import.meta.env.PROD || import.meta.env.VITE_ENABLE_MOCK_PAYMENT !== 'true'`.
4. `CourseReportModal.tsx`: Modal báo cáo khóa học vi phạm với `Form` cô lập.

---

## 3. Các custom hooks đã tạo

- **`src/hooks/useLessonQuiz.ts`**:
  - Quản lý toàn bộ state và nghiệp vụ làm bài quiz trong `LearningPage` (`quizLoading`, `quizConfig`, `quizQuestions`, `quizAttempt`, `quizSelectedAnswers`, `quizResult`, `quizTimeLeft`, `quizAttempts`).
  - Tự reset state quiz và tải lại lịch sử làm bài khi `lessonId` thay đổi (kèm `cancelled` guard).
  - Xử lý timer đếm ngược an toàn với `selectedAnswersRef` và `autoSubmittedAttemptIdRef` để tránh stale closure và tránh nộp bài lặp khi `quizTimeLeft <= 0`.

---

## 4. Các helper đã tạo / chuẩn hóa

- Không tạo file utility thừa ngoài nhu cầu thực tế; giữ `src/utils/formatters.ts` và `src/utils/urlUtils.ts` hiện có.
- Bổ sung các pure helper cục bộ có kiểu rõ ràng (không `any`) trong từng module:
  - `computeProgressPercent(chapters)` (`LearningPage.tsx`)
  - `formatTimer(seconds)` (`LearningQuizSection.tsx`)
  - `getLessonIcon(lessonType)` (`CurriculumSidebar.tsx`)
  - `getResourceUrlPreview(url)` (`LessonResourceModal.tsx`)
  - `getErrorMessage(err, fallback)` (xử lý lỗi `unknown` an toàn thay cho `catch (err: any)` ở các file đã refactor).
- Bổ sung trường optional `questionCount?: number` trong `QuizConfig` tại `src/types/learning.types.ts` để khớp UI hiển thị số câu hỏi của quiz.

---

## 5. File đã sửa

### File chỉnh sửa
- `coursehub-frontend/src/types/learning.types.ts`
- `coursehub-frontend/src/pages/LearningPage.tsx`
- `coursehub-frontend/src/pages/InstructorLessonManagementPage.tsx`
- `coursehub-frontend/src/pages/AdminCourses.tsx`
- `coursehub-frontend/src/pages/CourseDetail.tsx`

### File tạo mới (`18` files)
- `coursehub-frontend/src/hooks/useLessonQuiz.ts`
- `coursehub-frontend/src/components/learning/CurriculumSidebar.tsx`
- `coursehub-frontend/src/components/learning/LessonContentViewer.tsx`
- `coursehub-frontend/src/components/learning/LearningQuizSection.tsx`
- `coursehub-frontend/src/components/learning/LessonNotesPanel.tsx`
- `coursehub-frontend/src/components/learning/LessonCommentsSection.tsx`
- `coursehub-frontend/src/components/learning/CourseLearningHero.tsx`
- `coursehub-frontend/src/components/learning/ReportContentModal.tsx`
- `coursehub-frontend/src/components/instructor/lessons/RichTextEditor.tsx`
- `coursehub-frontend/src/components/instructor/lessons/LessonFormModal.tsx`
- `coursehub-frontend/src/components/instructor/lessons/LessonResourceModal.tsx`
- `coursehub-frontend/src/components/instructor/lessons/QuizBuilderModal.tsx`
- `coursehub-frontend/src/components/admin/courses/AdminCourseDetailModal.tsx`
- `coursehub-frontend/src/components/admin/courses/AdminCourseActionModals.tsx`
- `coursehub-frontend/src/components/course-detail/CourseReviewsTab.tsx`
- `coursehub-frontend/src/components/course-detail/CoursePreviewModal.tsx`
- `coursehub-frontend/src/components/course-detail/CoursePaymentModal.tsx`
- `coursehub-frontend/src/components/course-detail/CourseReportModal.tsx`

---

## 6. Lý do refactor

- Các page lớn (`1100–1850+` dòng) gộp quá nhiều trách nhiệm độc lập trong một component đơn, làm khó đọc, khó bảo trì và trộn lẫn nhiều nhóm state không liên quan nhau.
- Nhiều `any` trong `LearningPage.tsx`, `InstructorLessonManagementPage.tsx` và `CourseDetail.tsx` đã được thay bằng các type chuẩn từ `src/types/`.
- Tránh lặp lại UI modal giống hệt nhau (ví dụ: modal báo cáo bình luận, khóa học, đánh giá dùng chung `ReportContentModal`).

---

## 7. State/effect đã cải thiện

- **Cancellation guard cho async `useEffect`:** Bổ sung cờ `cancelled` khi fetch dữ liệu theo `courseId`, `lessonId`, `chapterId`, `slug` tại `LearningPage.tsx`, `LessonCommentsSection.tsx`, `useLessonQuiz.ts`, `InstructorLessonManagementPage.tsx`, `QuizBuilderModal.tsx`, `CourseDetail.tsx`, `CourseReviewsTab.tsx` nhằm tránh cập nhật state sau khi unmount hoặc chuyển nhanh giữa các bài học/khóa học.
- **Khắc phục stale closure ở countdown timer Quiz:** `useLessonQuiz.ts` dùng `selectedAnswersRef` và `autoSubmittedAttemptIdRef` để khi hết giờ luôn nộp đáp án mới nhất và chỉ tự nộp đúng một lần.
- **Hợp nhất state report modal trong `LearningPage.tsx`:** Thay 2 bộ state tách biệt (comment report + course report) bằng một `reportTarget` có type phân biệt rõ ràng.
- **Cô lập state cục bộ vào đúng component sở hữu:** `pdfZoom` chuyển vào `LessonContentViewer`; form/editing state ghi chú chuyển vào `LessonNotesPanel`; reply/edit bình luận chuyển vào `LessonCommentsSection`; form tạo/sửa bài học, resource và quiz chuyển vào các modal tương ứng.

---

## 8. Render/performance optimization

- **Cô lập re-render theo tần suất thay đổi state:**
  - Khi đồng hồ đếm ngược `quizTimeLeft` chạy mỗi giây trong `useLessonQuiz` / `LearningQuizSection`, các phần còn lại của `LearningPage` (sidebar đề cương, tabs ghi chú, bình luận, navbar) không còn bị ép re-render mỗi giây.
  - Khi gõ ghi chú, trả lời bình luận hoặc zoom PDF, chỉ component con tương ứng re-render thay vì toàn bộ 1856 dòng của `LearningPage`.
- Không thêm `React.memo` / `useMemo` / `useCallback` máy móc cho các JSX đơn giản; chỉ dùng `useCallback` cho các callback truyền xuống effect/subcomponent có tham chiếu ổn định.

---

## 9. Các chức năng đã kiểm tra regression (rà soát code & luồng tĩnh)

- **LearningPage:** Chuyển bài học (`CurriculumSidebar` & Prev/Next), chuyển chương (`toggleChapter`), cập nhật tiến độ (`handleMarkComplete` & `onAutoMarkComplete`), ghi chú (`LessonNotesPanel` + seek `videoRef`), làm quiz (`useLessonQuiz` + `LearningQuizSection`), bình luận lồng nhau (`LessonCommentsSection`), báo cáo bình luận/khóa học (`ReportContentModal`), trạng thái loading/empty/hero.
- **InstructorLessonManagementPage:** Tạo/sửa/xóa bài học (`LessonFormModal`), thiết lập Video/PDF/Reading & upload Cloudinary (`LessonResourceModal`), cấu hình Quiz + CRUD + reorder câu hỏi (`QuizBuilderModal`).
- **AdminCourses:** Lọc/phân trang, xem chi tiết 4 tab (`AdminCourseDetailModal`), duyệt/từ chối/chặn/bỏ chặn/xóa mềm (`AdminCourseActionModals`).
- **CourseDetail:** Tải chi tiết theo `slug`, kiểm tra enrollment/wishlist/favorite, học thử miễn phí (`CoursePreviewModal`), checkout & mock payment guard (`CoursePaymentModal`), báo cáo khóa học (`CourseReportModal`), đánh giá khóa học (`CourseReviewsTab`).

*(Lưu ý: Kiểm tra regression được thực hiện bằng rà soát tĩnh cấu trúc component, props, types, service calls, lint, TypeScript và build; chưa chạy kiểm thử runtime E2E với Backend/DB sống trong phiên này.)*

---

## 10. Kết quả lint

Chạy `npm run lint` (`oxlint`) trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

```text
Found 47 warnings and 0 errors.
Finished in 21ms on 94 files with 103 rules using 12 threads.
```

- **Exit code:** `0` (`0 errors`; số warnings giảm từ `79` xuống `47`).

---

## 11. Kết quả typecheck

Chạy `.\node_modules\.bin\tsc -b` trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

- **Exit code:** `0` (`0` lỗi TypeScript).

---

## 12. Kết quả build

Chạy `npm run build` (`tsc -b && vite build`) trong `coursehub-frontend/` sau lần chỉnh sửa cuối:

```text
vite v8.1.4 building client environment for production...
✓ 3208 modules transformed.
dist/index.html                     0.48 kB │ gzip:   0.30 kB
dist/assets/index-RSAllw3-.css      3.76 kB │ gzip:   1.32 kB
dist/assets/index-quLs_Avi.js   1,611.86 kB │ gzip: 489.77 kB
✓ built in 1.15s
```

- **Exit code:** `0`.

---

## 13. Các vấn đề còn tồn tại

- **Bundle JS chính vẫn lớn (`1,611.86 kB`):** Do chưa tách route bằng `React.lazy()` / `Suspense` và chưa cấu hình chunk splitting.
- **47 cảnh báo `oxlint` còn lại:** Chủ yếu ở các page chưa đụng tới trong Phase 4 (`AdminReviews.tsx`, `AdminReportsPage.tsx`, `AdminUsers.tsx`, `Login.tsx`, `UserProfile.tsx`, v.v.) và 3 `no-useless-escape` trong regex YouTube ở `LessonResourceModal.tsx`.
- **Chưa có automated frontend test & chưa chạy runtime E2E** với Backend/MySQL sống trong phiên này.

---

## 14. Các phần chưa refactor và lý do

- `CourseCatalog.tsx` (680 dòng), `InstructorCourseManagementPage.tsx` (631 dòng), `HomePage.tsx` (457 dòng), `AdminReportsPage.tsx` (453 dòng), `QuizPage.tsx` (277 dòng), `UserProfile.tsx` (225 dòng): Chưa tách thêm vì mỗi file đang đảm nhiệm một luồng tương đối tập trung và rủi ro/lợi ích thấp hơn 4 page ưu tiên; dừng đúng phạm vi để tránh tách vụn quá mức.
- Không sửa `AdminReviews.tsx`, `AdminUsers.tsx`, `Login.tsx`... chỉ để dọn warning `oxlint` ngoài phạm vi Phase 4.

---

## 15. Đề xuất Phase 5

1. **Code Splitting & Route Lazy Loading:** Áp dụng `React.lazy()` + `Suspense` trong `AppRouter.tsx` và cấu hình `manualChunks` ở `vite.config.ts` để giảm kích thước bundle `1,611.86 kB`.
2. **Dọn dẹp 47 `oxlint` warnings còn lại** (unused catch `err`, `exhaustive-deps`, regex escape).
3. **Bổ sung Frontend Unit/Integration Tests (Vitest) & E2E smoke test** kết hợp chạy kiểm thử runtime toàn luồng với Backend + MySQL trước khi deploy production.

