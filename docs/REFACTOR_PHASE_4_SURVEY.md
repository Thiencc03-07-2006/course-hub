# KHẢO SÁT FRONTEND PHASE 4 — REACT COMPONENT REFACTORING & PERFORMANCE OPTIMIZATION

**Ngày khảo sát:** 2026-12-04  
**Phạm vi:** `coursehub-frontend/src/` (Read-Only Survey trước khi chỉnh sửa code)  
**Tài liệu tham chiếu:** `docs/PROJECT_ARCHITECTURE_AUDIT.md`, `docs/REFACTOR_PHASE_3_SURVEY.md`, `docs/REFACTOR_PHASE_3_REPORT.md`

---

## 1. Thống kê các Page & Component lớn nhất

| File | Số dòng | `useState` | `useEffect` | `useMemo` | `useCallback` | `useRef` | Modals/Drawers |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/pages/LearningPage.tsx` | 1856 | 39 | 4 | 0 | 0 | 2 | 3 |
| `src/pages/InstructorLessonManagementPage.tsx` | 1116 | 18 | 3 | 0 | 0 | 1 | 0 *(custom modal JSX)* |
| `src/pages/CourseDetail.tsx` | 1102 | 32 | 5 | 0 | 0 | 0 | 5 |
| `src/pages/AdminCourses.tsx` | 874 | 26 | 2 | 0 | 0 | 0 | 4 |
| `src/pages/CourseCatalog.tsx` | 680 | 16 | 4 | 0 | 0 | 0 | 0 |
| `src/pages/InstructorCourseManagementPage.tsx` | 631 | 9 | 2 | 0 | 0 | 0 | 0 |
| `src/pages/HomePage.tsx` | 457 | - | - | - | - | - | - |
| `src/pages/AdminReportsPage.tsx` | 453 | - | - | - | - | - | - |
| `src/pages/AdminUsers.tsx` | 362 | - | - | - | - | - | - |
| `src/pages/AdminDashboard.tsx` | 343 | - | - | - | - | - | - |
| `src/components/common/Layout/Header.tsx` | 314 | - | - | - | - | - | - |
| `src/pages/AdminCategories.tsx` | 297 | - | - | - | - | - | - |
| `src/pages/QuizPage.tsx` | 277 | 8 | 3 | 0 | 0 | 0 | 0 |
| `src/pages/UserProfile.tsx` | 225 | 5 | 2 | 0 | 0 | 0 | 0 |

Hiện tại chưa có thư mục `src/hooks/`; `src/components/` mới chỉ có `common/` (`Layout/`, `UI/`, `NotificationBell.tsx`).

---

## 2. Phân tích chi tiết từng Page ưu tiên

### 2.1. `LearningPage.tsx` (1856 dòng — Ưu tiên #1, Rủi ro: Cao)
- **Vấn đề cụ thể:**
  - Ôm cùng lúc 6 trách nhiệm: (1) tải dữ liệu khóa học & điều hướng lesson/progress, (2) video/PDF/reading player (`renderVideoPlayer`, `pdfZoom`), (3) làm bài quiz + countdown timer, (4) quản lý ghi chú (`notes`), (5) bình luận & trả lời lồng nhau + 2 modal báo cáo (comment/course), (6) sidebar mục lục & mobile drawer.
  - 39 `useState` nằm phẳng tại root page -> mọi thay đổi nhỏ (như gõ comment, gõ ghi chú, đếm ngược `quizTimeLeft` mỗi giây) đều ép toàn bộ 1856 dòng JSX re-render.
  - **Rủi ro effect/stale closure:**
    - `fetchLearningData` / `fetchComments` / `fetchQuizAttempts` khi chuyển `courseId` hoặc `activeLesson` nhanh chưa có cancellation guard (`ignore` / `cancelled` flag).
    - Timer đếm ngược `quizTimeLeft` dùng `setTimeout` gọi `handleSubmitQuiz()`, dễ gặp stale closure hoặc reset sai nếu không dùng ref/guard hợp lý.
- **Đề xuất refactor:**
  - Tạo `src/components/learning/`:
    - `LessonContentViewer.tsx` (Video YouTube/direct player, PDF viewer + zoom, Reading HTML với DOMPurify, nút Mark Complete).
    - `LearningQuizSection.tsx` (hoặc tách kèm hook `useLessonQuiz.ts` quản lý state quiz, timer countdown an toàn, submit & lịch sử làm bài).
    - `LessonNotesPanel.tsx` (CRUD ghi chú theo bài học).
    - `LessonCommentsSection.tsx` (Comment tree, reply, edit, delete, mở report modal).
    - `CurriculumSidebar.tsx` (Desktop sidebar + Mobile drawer mục lục chương/bài học).
    - `ReportContentModal.tsx` (Dùng chung cho báo cáo bình luận và báo cáo khóa học).
  - Thêm cancellation guard cho async effects khi đổi `courseId` / `activeLesson`.

### 2.2. `InstructorLessonManagementPage.tsx` (1116 dòng — Ưu tiên #2, Rủi ro: Trung bình–Cao)
- **Vấn đề cụ thể:**
  - Gom chung 3 màn hình nghiệp vụ lớn: (1) danh sách bài học + modal tạo/sửa bài học, (2) modal soạn nội dung/upload tài nguyên (Video URL / PDF upload / Reading HTML), (3) Quiz Builder modal (cấu hình quiz + CRUD câu hỏi/đáp án + sắp xếp thứ tự lên/xuống).
  - Quản lý nhiều state lỗi và form lồng nhau trong cùng 1 component.
- **Đề xuất refactor:**
  - Tạo `src/components/instructor/lessons/`:
    - `LessonFormModal.tsx` (Modal tạo/sửa thông tin bài học).
    - `LessonResourceModal.tsx` (Modal cập nhật Video / Upload PDF / Reading HTML).
    - `QuizBuilderModal.tsx` (Modal cấu hình quiz & CRUD + reorder câu hỏi/đáp án).
  - Giữ điều phối danh sách bài học & fetch chính tại `InstructorLessonManagementPage.tsx`.

### 2.3. `AdminCourses.tsx` (874 dòng — Ưu tiên #3, Rủi ro: Trung bình)
- **Vấn đề cụ thể:**
  - 26 `useState` phục vụ đồng thời bảng lọc/tìm kiếm khóa học và 4 modal (`Detail`, `Block`, `Approve/Reject Note`, `Reason`).
  - JSX modal chi tiết khóa học (hiển thị thông tin giảng viên, chương/bài học, đánh giá) chiếm ~330 dòng ngay trong page.
- **Đề xuất refactor:**
  - Tạo `src/components/admin/courses/`:
    - `AdminCourseDetailModal.tsx` (Hiển thị chi tiết khóa học, chương/bài học, đánh giá).
    - `AdminCourseActionModals.tsx` (Các modal Block khóa học, Ghi chú Approve/Reject, Xem lý do).
  - Giữ filter bar, bảng khóa học và `fetchCourses` tại `AdminCourses.tsx`.

### 2.4. `CourseDetail.tsx` (1102 dòng — Ưu tiên #4, Rủi ro: Trung bình)
- **Vấn đề cụ thể:**
  - Chứa sẵn 2 component lớn trong cùng một file (`CourseDetail` và `CourseReviewsSection` ở nửa dưới file) với tổng cộng 32 `useState` và 5 `useEffect`.
  - `CourseDetail` gánh thêm modal xem trước bài học (`PreviewModal`), modal thanh toán (`PaymentModal`), modal báo cáo khóa học (`ReportModal`), và khối mục lục chương/bài học.
- **Đề xuất refactor:**
  - Tạo `src/components/course-detail/`:
    - `CourseReviewsSection.tsx` (Tách component đánh giá + modal viết/sửa/báo cáo đánh giá ra file riêng).
    - `CoursePaymentModal.tsx` (Modal thanh toán / mock payment guard giữ nguyên 100%).
    - `CoursePreviewModal.tsx` (Modal xem trước video/reading/PDF bài học preview).
  - Giữ fetch chi tiết khóa học, kiểm tra enrollment, wishlist/favorite và điều phối tại `CourseDetail.tsx`.

### 2.5. Các Page khác (Đánh giá mức độ cần thiết)
- `CourseCatalog.tsx` (680 dòng, 16 `useState`, 4 `useEffect`): Mức độ trung bình; có thể xem xét tách `CourseFiltersSidebar` / `CourseCard` nếu còn thời gian sau 4 page ưu tiên.
- `InstructorCourseManagementPage.tsx` (631 dòng, 9 `useState`, 2 `useEffect`): Cấu trúc tương đối gọn (1 bảng + 1 form modal); tách nếu có lợi ích rõ ràng, không tách máy móc.
- `QuizPage.tsx` (277 dòng, 8 `useState`) và `UserProfile.tsx` (225 dòng, 5 `useState`): Kích thước vừa phải, trách nhiệm đơn nhất — **không cần refactor** để tránh tách vụn không cần thiết.

---

## 3. Các phần không nên refactor trong Phase 4

- `QuizPage.tsx` (277 dòng), `UserProfile.tsx` (225 dòng) và các trang nhỏ < 350 dòng đã tách service ở Phase 3.
- `AuthContext.tsx` & `axiosInstance.ts` (giữ nguyên luồng Auth/Refresh Token).
- Không thay đổi Ant Design components, CSS/Tailwind classes, UI layout, hoặc tên props/API contract.
- Không thêm `useMemo` / `useCallback` / `React.memo` hàng loạt một cách máy móc nếu không có vấn đề re-render đo lường được (như isolation của `quizTimeLeft` hoặc modal/tab tách riêng).

---

## 4. Thứ tự triển khai

1. **Bước 1:** Refactor `LearningPage.tsx` -> tách `LessonContentViewer`, `LearningQuizSection` + `useLessonQuiz`, `LessonNotesPanel`, `LessonCommentsSection`, `CurriculumSidebar`, `ReportContentModal`.
2. **Bước 2:** Refactor `InstructorLessonManagementPage.tsx` -> tách `LessonFormModal`, `LessonResourceModal`, `QuizBuilderModal`.
3. **Bước 3:** Refactor `AdminCourses.tsx` -> tách `AdminCourseDetailModal`, `AdminCourseActionModals`.
4. **Bước 4:** Refactor `CourseDetail.tsx` -> tách `CourseReviewsSection`, `CoursePaymentModal`, `CoursePreviewModal`.
5. **Bước 5:** Kiểm thử `npm run lint`, `tsc -b`, `npm run build`, rà soát regression theo checklist và viết `docs/REFACTOR_PHASE_4_REPORT.md`.

