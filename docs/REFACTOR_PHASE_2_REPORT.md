# Báo Cáo Refactor Giai Đoạn 2 — CourseHub (`CourseMapper`, Batch Query & N+1 Optimization)

**Ngày thực hiện:** 2026-12-04  
**Phạm vi:** Backend Spring Boot (`coursehub`) — Loại bỏ 6 bản sao `mapToCourseResponse`, chuẩn hóa Spring Bean `CourseMapper` dùng chung, tối ưu Batch Query và xử lý N+1 Query trên Course, Chapter, Lesson, Quiz, Order, Enrollment, giữ nguyên 100% API Contract & Frontend.  
**Tài liệu tham chiếu:** `docs/PROJECT_ARCHITECTURE_AUDIT.md`, `docs/REFACTOR_PHASE_1_REPORT.md`

---

## 1. Tóm Tắt Công Việc Đã Hoàn Thành

1. **Tạo Spring Bean `CourseMapper` dùng chung (`com.coursehub.mapper.CourseMapper`)**:
   - Stateless component không phụ thuộc Repository, không tự thực hiện truy vấn DB.
   - Nhận `CourseEntity` kèm thống kê tính sẵn (`totalStudents`, `totalChapters`) để map nhất quán sang `CourseResponse`.
2. **Loại bỏ hoàn toàn 6 bản sao `mapToCourseResponse` trùng lặp**:
   - Xóa các hàm mapping riêng rẽ tại `CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl`, `InstructorDashboardServiceImpl` (`ZERO_DUPLICATE_MAP_TO_COURSE_RESPONSE`).
   - Đồng thời gom 3 đoạn code map curriculum (`ChapterResponse` + `LessonResponse`) bị lặp trong `CourseServiceImpl` về helper `loadCourseCurriculum(...)`.
3. **Tối ưu Batch Query & Diệt N+1 Query**:
   - Bổ sung batch `GROUP BY` `countByCourseIdIn` / `countMapByCourseIds` tại `EnrollmentRepository` và `ChapterRepository` (thay cho `countByCourseId` từng phần tử và `course.getChapters().size()` gây lazy select theo từng course).
   - Bổ sung `LessonRepository.findByCourseIdWithResourceOrderByChapterAndOrderIndex` (`JOIN FETCH l.chapter ch LEFT JOIN FETCH l.resource LEFT JOIN FETCH l.quizConfig`) thay thế vòng lặp `findByChapterIdOrderByOrderIndexAsc` + N+1 lazy `@OneToOne(mappedBy = "lesson")` trên `resource` và `quizConfig`.
   - Bổ sung `OrderItemRepository.findByOrderIdInWithCourse` thay thế `findByOrderId` trong vòng lặp phân trang `OrderServiceImpl.getMyOrders`.
   - Bổ sung `QuestionRepository.findByQuizIdInOrderByOrderIndexAsc` (`@EntityGraph(attributePaths = {"answers"})`) thay thế truy vấn câu hỏi theo từng quiz lesson trong `AdminCourseServiceImpl.getCourseDetail`.
   - Bổ sung `@EntityGraph` chỉ chứa các quan hệ to-one (`instructor`, `instructor.instructorProfile`, `category`, `blockedBy` / `course.*`) cho `CourseRepository.findAll(Specification, Pageable)`, `CourseRepository.findByInstructorIdAndDeletedAtIsNull`, và `EnrollmentRepository.findByUserId` / `findByUserIdAndStatus` (an toàn cho SQL pagination, không fetch collection).
4. **Kiểm thử toàn diện & Build verification**:
   - Bổ sung `Phase2CourseMapperAndBatchQueryTest` (6 integration tests trên H2 kèm đo `Hibernate Statistics getPrepareStatementCount()`).
   - `29 test suites / 173 tests` pass 100%, `bootJar` thành công, Frontend `oxlint` (0 errors) và `tsc -b && vite build` thành công.

---

## 2. Khảo Sát & Các Mapper Trùng Lặp Đã Loại Bỏ

### 2.1. 6 bản sao `mapToCourseResponse` trước Phase 2

| Service | Vấn đề trước Phase 2 | Sau Phase 2 |
|---|---|---|
| `CourseServiceImpl` | Tự map `CourseResponse`, gọi `enrollmentRepository.countByCourseId` và `course.getChapters().size()` (N+1 lazy collection) | Dùng `CourseMapper` + batch `countMapByCourseIds` |
| `AdminServiceImpl` | Tự map `CourseResponse`, bỏ trống `totalStudents`, `totalChapters`, `blockedBy`, `rejectReason`, `blockedReason` | Dùng `CourseMapper` + batch `countMapByCourseIds` |
| `EnrollmentServiceImpl` | Tự map `CourseResponse`, bỏ trống `totalStudents`, `totalChapters`, `blockedBy` | Dùng `CourseMapper` + batch `countMapByCourseIds` |
| `FavoriteServiceImpl` | Tự map `CourseResponse`, gọi `countByCourseId` và `course.getChapters().size()` trong stream | Dùng `CourseMapper` + batch `countMapByCourseIds` |
| `WishlistServiceImpl` | Tự map `CourseResponse`, gọi `countByCourseId` và `course.getChapters().size()` trong stream | Dùng `CourseMapper` + batch `countMapByCourseIds` |
| `InstructorDashboardServiceImpl` | Tự map `CourseResponse`, gọi `countByCourseId` và `course.getChapters().size()` trong stream | Dùng `CourseMapper` + batch `countMapByCourseIds` |

### 2.2. Trùng lặp phụ đã gom cùng lúc
- `CourseServiceImpl`: 3 chỗ lặp logic map `ChapterResponse` & `LessonResponse` (`getCourseBySlug`, `getCourseDetailPublic`, `getLearningCourseContent`) đã được gom về 1 helper duy nhất `loadCourseCurriculum(...)`.

---

## 3. Các Query Đã Tối Ưu & N+1 Đã Xử Lý

| File / Method | Query trước khi tối ưu | Số lần gọi tiềm năng (trước) | Tối ưu đã áp dụng (sau) | Số lần gọi (sau) |
|---|---|---|---|---|
| `CourseServiceImpl.searchCourses` / `getInstructorCourses` | `findAll` + mỗi course 1 `countByCourseId` + 1 lazy `chapters.size()` + lazy `instructor`/`category` | `2 + 4N` queries (N=12 → ~50) | `@EntityGraph` to-one trên `CourseRepository` + `enrollmentRepository.countMapByCourseIds` + `chapterRepository.countMapByCourseIds` | **4 queries cố định (`O(1)`)** |
| `CourseServiceImpl.getCourseBySlug` / `getCourseDetailPublic` / `getLearningCourseContent` | `findByCourseId` (chapters) + N `findByChapterId` + M lazy `resource` + M lazy `quizConfig` | `1 + C + 2L` queries (C=4, L=12 → 29; đo thực tế trước fix `quizConfig` là **19**) | 1 query `LessonRepository.findByCourseIdWithResourceOrderByChapterAndOrderIndex` (`JOIN FETCH l.chapter`, `LEFT JOIN FETCH l.resource`, `LEFT JOIN FETCH l.quizConfig`) | **≤ 8 queries (`O(1)`)** |
| `AdminServiceImpl.getDashboardStats` / `searchCourses` | `mapToCourseResponse` trong stream | `1 + N` | Batch `countMapByCourseIds` + `CourseMapper.toResponseList` | **O(1) batch** |
| `AdminCourseServiceImpl.getCourses` | `result.map` gọi `enrollmentRepository.countByCourseId(course.getId())` từng item | `2 + N` | Batch `enrollmentRepository.countMapByCourseIds(courseIds)` | **3 queries (`O(1)`)** |
| `AdminCourseServiceImpl.getCourseDetail` | Loop chapter gọi `findByChapterIdOrderByOrderIndexAsc`; loop quiz lesson gọi `questionRepository.findByQuizIdOrderByOrderIndexAsc` | `1 + C + 2L + Q` | Batch `findByCourseIdWithResourceOrderByChapterAndOrderIndex` + `questionRepository.findByQuizIdInOrderByOrderIndexAsc` | **O(1) batch** |
| `OrderServiceImpl.getMyOrders` | `orders.map` gọi `orderItemRepository.findByOrderId(order.getId())` + lazy `oi.getCourse()` | `2 + 2N` | 1 batch `orderItemRepository.findByOrderIdInWithCourse(orderIds)` + `groupingBy(orderId)` | **≤ 4 queries (`O(1)`)** |
| `EnrollmentServiceImpl.getMyEnrollments` | `findByUserId` + lazy `course` / `instructor` / `category` | `2 + 3N` | `@EntityGraph` to-one trên `findByUserId` + batch `countMapByCourseIds` | **4 queries cố định (`O(1)`)** |
| `FavoriteServiceImpl.getMyFavorites` & `WishlistServiceImpl.getMyWishlist` | `JOIN FETCH` course đã có sẵn nhưng loop `countByCourseId` + lazy `chapters.size()` | `1 + 2N` | Batch `enrollmentRepository.countMapByCourseIds` + `chapterRepository.countMapByCourseIds` | **3 queries cố định (`O(1)`)** |
| `InstructorDashboardServiceImpl.getStats` | Top 5 favorite courses loop `countByCourseId` + lazy `chapters.size()` | `1 + 2N` | Batch `countMapByCourseIds` | **3 queries cố định (`O(1)`)** |
| `CurriculumServiceImpl.getCurriculumByCourseId` | Loop chapter gọi `lessonRepository.findByChapterIdOrderByOrderIndexAsc` | `1 + C + 2L` | 1 batch `findByCourseIdWithResourceOrderByChapterAndOrderIndex` + `groupingBy(chapterId)` | **O(1) batch** |

### Kết quả đo thực tế qua Hibernate Statistics (`Phase2CourseMapperAndBatchQueryTest`)
- `CourseServiceImpl.getCourseDetailPublic` (4 chapters, 12 lessons, 12 `LessonResourceEntity`): trước khi bổ sung `LEFT JOIN FETCH l.quizConfig`, Hibernate Statistics đo được **19 prepared statements** (do 12 lazy selects từ `@OneToOne(mappedBy = "lesson") quizConfig`); sau khi bổ sung `LEFT JOIN FETCH l.quizConfig`, test xác nhận **≤ 8 prepared statements**.
- `CourseServiceImpl.searchCourses` (5 courses, mỗi course có 2 chapters + 1 enrollment): xác nhận **≤ 5 prepared statements** và trả đầy đủ `totalStudents = 1`, `totalChapters = 2` cho cả 5 courses.
- `OrderServiceImpl.getMyOrders` (5 orders, mỗi order có 1 item + course): xác nhận **≤ 4 prepared statements** và trả đầy đủ `items` cho cả 5 orders.

---

## 4. Bảo Toàn API Contract

- **`CourseResponse`**: Giữ nguyên dạng Java `class` với `@Builder`, giữ nguyên 100% tên field, kiểu dữ liệu (`totalStudents: Long`, `totalChapters: Integer`, `totalLessons: Integer`, `InstructorSummary`, `CategorySummary`, `BlockedBySummary`, `chapters: List<ChapterResponse>`). Các endpoint trước đây vô tình để trống `totalStudents`/`totalChapters` ở `AdminServiceImpl` và `EnrollmentServiceImpl` nay trả số liệu chính xác đồng nhất với `CourseServiceImpl`.
- **`AdminCourseResponse` & `AdminCourseDetailResponse`**: Giữ nguyên toàn bộ JSON fields và mapping trạng thái `ACTIVE` / `PENDING` / `DRAFT` / `BLOCKED` / `BLOCKED_EDITED` / `REJECTED` theo đúng contract Frontend `AdminCourses.tsx`.
- **`OrderResponse`**: Giữ nguyên `record OrderResponse` + `OrderCourseItem` từ Phase 1.
- **Pagination & Access Control**: Không sử dụng `JOIN FETCH` trên collection trong query phân trang; toàn bộ `@EntityGraph` trên `Page<...>` chỉ áp dụng cho quan hệ to-one. Giữ nguyên mọi rule quyền truy cập (`validateCourseAccess`, soft-delete `deletedAt IS NULL`, `@PreAuthorize`).

---

## 5. Danh Sách File Đã Tạo / Sửa Trong Phase 2

### Tạo mới (3 files)
- `coursehub/src/main/java/com/coursehub/mapper/CourseMapper.java`
- `coursehub/src/test/java/com/coursehub/mapper/Phase2CourseMapperAndBatchQueryTest.java`
- `docs/REFACTOR_PHASE_2_REPORT.md`

### Đã chỉnh sửa (21 files trong `coursehub`)
- **Repositories (6):** `ChapterRepository.java`, `CourseRepository.java`, `EnrollmentRepository.java`, `LessonRepository.java`, `OrderItemRepository.java`, `QuestionRepository.java`
- **Service Implementations (9):** `AdminCourseServiceImpl.java`, `AdminServiceImpl.java`, `CourseServiceImpl.java`, `CurriculumServiceImpl.java`, `EnrollmentServiceImpl.java`, `FavoriteServiceImpl.java`, `InstructorDashboardServiceImpl.java`, `OrderServiceImpl.java`, `WishlistServiceImpl.java`
- **Tests (6):** `AdminCourseServiceImplTest.java`, `AdminServiceImplTest.java`, `FavoriteServiceImplTest.java`, `ProductionSecurityAndBusinessTest.java`, `SecurityRemediationRegressionTest.java`, `WishlistServiceImplTest.java`

---

## 6. Kết Quả Kiểm Thử Và Build

### Backend (`Set-Location coursehub; .\gradlew.bat clean test bootJar --no-daemon`)
- **Build & Packaging:** `BUILD SUCCESSFUL in 1m 5s` (exit code `0`), tạo `coursehub/build/libs/coursehub-0.0.1-SNAPSHOT.jar` (78,805,041 bytes).
- **Tổng hợp JUnit XML (`coursehub/build/test-results/test/TEST-*.xml`):**
  - **Tổng số suites:** `29`
  - **Tổng số test cases:** `173`
  - **Passed:** `173`
  - **Failures:** `0`
  - **Errors:** `0`
  - **Skipped:** `0`

### Frontend (`Set-Location coursehub-frontend; npm run lint; if ($LASTEXITCODE -eq 0) { npm run build }`)
- **`oxlint`:** exit code `0`, `0 errors` (`79 warnings` sẵn có ngoài phạm vi Phase 2).
- **`tsc -b && vite build`:** exit code `0`, build `3183 modules` trong `716ms`.

---

## 7. Các Vấn Đề Còn Tồn Tại (Ngoài Phạm Vi Phase 2)

1. **`AdminCourseServiceImpl.mapDbStatusToApi` (`ACTIVE`/`PENDING` vs `PUBLISHED`/`PENDING_REVIEW`)**: Vẫn giữ nguyên theo Phase 1 để không gãy `AdminCourses.tsx` phía Frontend; cần một PR phối hợp BE+FE nếu muốn chuẩn hóa hoàn toàn.
2. **Đo lường SQL hiện chạy trên H2 (`test` profile)**: Số lượng prepared statements đã được kiểm chứng trên H2; vẫn khuyến nghị kiểm tra lại execution plan (`EXPLAIN`) trên MySQL 8.0 trước khi deploy production.
3. **Frontend 79 cảnh báo `oxlint` và chunk JS `1,605.39 kB`**: Chưa đụng tới Frontend trong Phase 2 theo ràng buộc phạm vi.

---

**Trạng thái:** Phase 2 đã hoàn tất và vượt qua toàn bộ kiểm thử. Đã dừng theo đúng yêu cầu để chờ phê duyệt trước khi chuyển sang bước tiếp theo (hoặc commit/deploy).
