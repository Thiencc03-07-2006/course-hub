# Báo Cáo Refactor Giai Đoạn 1 — CourseHub (Option B: Structural Improvement)

**Ngày thực hiện:** 2026-12-04  
**Phạm vi:** Backend Spring Boot (`coursehub`) — Sửa lỗi bảo mật P0, chuẩn hóa DTO & Validation, loại bỏ Entity leak khỏi Controller/Service interfaces, bảo toàn API contract với Frontend (`coursehub-frontend`).  
**Tài liệu tham chiếu:** `docs/PROJECT_ARCHITECTURE_AUDIT.md`

---

## 1. Tóm Tắt Công Việc Đã Hoàn Thành

Trong Giai đoạn 1 của phương án B (*Structural Improvement*), toàn bộ mục tiêu trọng tâm đã được triển khai trực tiếp trên codebase hiện tại mà **không** thay đổi framework, **không** thêm dependency mới, **không** chỉnh sửa schema/Flyway migration, **không** sửa đổi cấu trúc Frontend và **không** commit/push Git:

1. **Khắc phục triệt để lỗ hổng bảo mật P0** tại `AdminServiceImpl.addUserRole` và đồng bộ kiểm tra an toàn tại `AdminServiceImpl.removeUserRole`.
2. **Chuẩn hóa Request DTO & Bean Validation**: thay thế `@RequestBody Map<String, String>` ở `ProgressController` bằng Java `record ProgressUpdateRequest`, bổ sung ràng buộc validation bị thiếu trên `AnswerDto`, `SubmitQuizRequest`, `CreateNoteRequest`, `CreateCommentRequest`, `UpdateCommentRequest`, `CreateReportRequest`, `UpdateResourceRequest`, dọn import Hibernate dư thừa khỏi DTO, và chuyển đổi các leaf Request DTO phẳng sang Java `record`.
3. **Loại bỏ hoàn toàn JPA `@Entity` khỏi tầng Controller và Service interfaces**: chuyển toàn bộ logic map `Entity -> Response DTO` từ `CommentController`, `NoteController`, `ReviewController`, `QuizController` vào `CommentServiceImpl`, `NoteServiceImpl`, `ReviewServiceImpl`, `QuizServiceImpl` bên trong `@Transactional`, đồng thời loại bỏ thao tác mutate collection `@OneToMany` của Hibernate entity trong `CommentServiceImpl.getLessonComments`.
4. **Chuẩn hóa Response DTO & loại bỏ `authResponse.setRefreshToken(null)` mutation**: chuyển các Response DTO phẳng/immutable sang Java `record` với factory method `from(...)`, tách token nội bộ qua `AuthResult(AuthResponse response, String refreshToken)` để không chứa `refreshToken` trong HTTP JSON response, đồng thời giữ nguyên các DTO phức tạp (`CourseResponse`, `AdminCourseDetailResponse`) dưới dạng class.
5. **Xác minh Contract API (`AdminCourseResponse` vs `CourseResponse`, `ReviewResponse`, `AuthResponse`, `SubmitQuizRequest`)** dựa trên đối chiếu thực tế với Frontend (`coursehub-frontend/src`).
6. **Kiểm thử toàn diện & Build verification**: 28 test suites / 167 test cases (bao gồm unit tests, Bean Validation, Jackson JSON serialization và `@WebMvcTest`) pass 100%, `bootJar` đóng gói thành công, Frontend `oxlint` (0 errors) và `tsc -b && vite build` thành công.

---

## 2. Lỗi Bảo Mật P0 Đã Sửa (`AdminServiceImpl`)

### Vấn đề trước khi sửa
Tại `coursehub/src/main/java/com/coursehub/service/impl/AdminServiceImpl.java`:
- `addUserRole` và `removeUserRole` kiểm tra `"ROLE_ADMIN".equalsIgnoreCase(roleName)` **trước** khi gọi `roleName.toUpperCase().trim()`. Chuỗi có khoảng trắng hoặc ký tự trắng như `" ROLE_ADMIN "`, `" role_admin\t"` vượt qua được kiểm tra chặn ban đầu, sau đó được chuẩn hóa thành `"ROLE_ADMIN"` và cấp/gỡ trực tiếp quyền quản trị.
- Chưa kiểm tra `null`/blank trước khi gọi `roleName.toUpperCase()`.
- `addUserRole` dùng `.orElseGet(() -> roleRepository.save(...))` tự động tạo role mới trong database cho bất kỳ chuỗi tùy ý nào (ví dụ `"ROLE_SUPERUSER"`, `"INSTRUCTOR"`).

### Giải pháp đã triển khai
Trong `AdminServiceImpl.java`:
- Bổ sung helper dùng chung `normalizeAndValidateAssignableRole(String roleName, String action)`:
  1. Từ chối `null` hoặc blank (`trim().isEmpty()`) bằng `BadRequestException("VALID_001", ...)`.
  2. Chuẩn hóa **trước** khi kiểm tra: `String cleanRoleName = roleName.trim().toUpperCase(Locale.ROOT);`.
  3. Chặn `AppConstants.ROLE_ADMIN` với `AccessDeniedException` (bảo toàn exception type và HTTP 403 handler hiện tại).
  4. Áp dụng allowlist `ASSIGNABLE_SYSTEM_ROLES = Set.of(AppConstants.ROLE_STUDENT, AppConstants.ROLE_INSTRUCTOR)`. Mọi giá trị ngoài danh sách đều bị từ chối bằng `BadRequestException("VALID_001", ...)`.
- Xóa hoàn toàn `.orElseGet(() -> roleRepository.save(...))` trong `addUserRole`; thay bằng `roleRepository.findByName(cleanRoleName).orElseThrow(() -> new ResourceNotFoundException("Role", "name", cleanRoleName))`.
- Áp dụng cùng `normalizeAndValidateAssignableRole` cho cả `addUserRole` và `removeUserRole`.

---

## 3. Danh Sách DTO Đã Chuẩn Hóa

### 3.1. Request DTO & Validation

| DTO | Hình thức | Thay đổi đã thực hiện |
|---|---|---|
| `ProgressUpdateRequest` | **Tạo mới (`record`)** | Thay thế `@RequestBody Map<String, String>` tại `ProgressController.updateProgress`; định nghĩa `@NotNull UUID courseId`, `@NotNull UUID lessonId`. |
| `AnswerDto` | Giữ `class` (tương thích test/Javadoc) | Bổ sung `@NotBlank`, `@Size(max = 1000)` cho `content` và `@Min(0)` cho `orderIndex`; giữ nguyên fix `@JsonProperty("isCorrect") Boolean isCorrect` và helper `isCorrect()`. |
| `SubmitQuizRequest` | Giữ `class` (tương thích test) | Bổ sung `@NotNull` cho `selectedAnswers` (không dùng `@NotEmpty` để bảo toàn trường hợp nộp bài rỗng `{}` khi hết giờ ở FE & `QuizServiceTest`). |
| `CreateNoteRequest` | Chuyển sang `record` | Bổ sung `@Size(max = 5000)` cho `content` và `@Min(0)` cho `timestampSeconds` (đồng bộ với `UpdateNoteRequest`). |
| `UpdateNoteRequest` | Chuyển sang `record` | Giữ nguyên `@NotBlank`, `@Size(max = 5000)`, `@Min(0)`. |
| `CreateCommentRequest` | Chuyển sang `record` | Xóa import Hibernate dư thừa (`JdbcTypeCode`, `Types`), bổ sung `@Size(max = 5000)` cho `content`. |
| `UpdateCommentRequest` | Chuyển sang `record` | Bổ sung `@Size(max = 5000)` cho `content`. |
| `CreateReviewRequest` | Chuyển sang `record` | Giữ nguyên `@Min(1) @Max(5) int rating`, `@NotBlank @Size(min = 5, max = 1000) String comment`. |
| `ReorderQuestionsRequest` | Chuyển sang `record` | Giữ nguyên `@NotEmpty List<UUID> questionIds`. |
| `RefreshTokenRequest` | Chuyển sang `record` | Giữ nguyên `@NotBlank String refreshToken`. |
| `GoogleLoginRequest` | Chuyển sang `record` | Giữ nguyên `@NotBlank String idToken`. |
| `ResendOtpRequest` | Chuyển sang `record` | Giữ nguyên `@NotBlank @Email String email`. |
| `ForgotPasswordRequest` | Chuyển sang `record` | Giữ nguyên `@NotBlank @Email String email`. |
| `CreateReportRequest` | Giữ `class` | Bổ sung `@Size(max = 500)` cho `reason`, `@Size(max = 2000)` cho `description`, `@Size(max = 50)` cho `reportableType`. |
| `UpdateResourceRequest` | Giữ `class` (dùng `.builder()` trong test) | Bổ sung `@Size(max = 1000)` cho `resourceUrl` và `@Min(0)` cho `durationSeconds`. |

### 3.2. Response DTO & Java `record`

| DTO | Hình thức | Chi tiết chuẩn hóa |
|---|---|---|
| `NoteResponse` | `record` + `from(NoteEntity)` | Loại bỏ mapping thủ công ở `NoteController`. |
| `CommentResponse` | `record` + `from(...)`, `of(...)` | Hỗ trợ đệ quy cây bình luận (`List<CommentResponse> replies`) mà không mutate collection JPA của `CommentEntity`. |
| `ReviewResponse` | `record` + `from(ReviewEntity)` | Bổ sung `@JsonProperty("isEdited")` để đồng bộ JSON key với FE (`CourseDetail.tsx`, `AdminReviews.tsx`, `InstructorReviews.tsx`, `reviewService.ts`); tái sử dụng ở cả `ReviewServiceImpl` và `AdminCourseServiceImpl`. |
| `QuizAttemptResponse` | `record` + `from(QuizAttemptEntity)` | Dùng chung cho `startQuizAttempt`, `submitQuizAttempt`, `getMyAttempts` trong `QuizServiceImpl`. |
| `InstructorProfileResponse` | `record` + `from(...)`, `summaryFrom(...)` | Dùng chung giữa `UserServiceImpl` và `AdminServiceImpl`; không chứa thông tin payout nhạy cảm (`payoutBankName`, `payoutAccountNumber`, `payoutAccountName`). |
| `OrderResponse` & `OrderCourseItem` | `record` + `from(OrderEntity, List<OrderItemEntity>)` | Tái sử dụng trong `OrderServiceImpl`. |
| `AuthResponse` & `UserDto` | `record` (loại bỏ `refreshToken`) | Tách refresh token ra `AuthResult(AuthResponse response, String refreshToken)`; xóa toàn bộ pattern mutate `authResponse.setRefreshToken(null)` khỏi `AuthController`. |
| `CourseResponse`, `AdminCourseDetailResponse` | **Giữ nguyên `class`** | DTO lớn, lồng nhiều cấu trúc phức tạp, giữ nguyên để tránh churn không cần thiết. |

---

## 4. Danh Sách Controller / Service Đã Loại Bỏ Entity Leak

Kiểm tra toàn bộ package `com.coursehub.controller` và `com.coursehub.service` sau refactor xác nhận: **`NO_ENTITY_IMPORTS_IN_CONTROLLERS_OR_SERVICE_INTERFACES`** (0 file controller hoặc service interface còn import hoặc trả về `com.coursehub.entity.*`).

| Controller | Service & Implementation | Phương thức đã chuẩn hóa kiểu trả về |
|---|---|---|
| `CommentController` | `CommentService` / `CommentServiceImpl` | `addComment(...) -> CommentResponse`, `getLessonComments(...) -> List<CommentResponse>`, `updateComment(...) -> CommentResponse`. |
| `NoteController` | `NoteService` / `NoteServiceImpl` | `createNote(...) -> NoteResponse`, `updateNote(...) -> NoteResponse`, `getMyNotesForLesson(...) -> List<NoteResponse>`, `getMyNotesForCourse(...) -> List<NoteResponse>`. |
| `ReviewController` | `ReviewService` / `ReviewServiceImpl` | `createOrUpdateReview(...) -> ReviewResponse`, `updateReview(...) -> ReviewResponse`. |
| `QuizController` | `QuizService` / `QuizServiceImpl` | `startQuizAttempt(...) -> QuizAttemptResponse`, `submitQuizAttempt(...) -> QuizAttemptResponse`. |

---

## 5. Quyết Định Xử Lý API Contract (Phase 3)

1. **Giữ nguyên trạng thái `ACTIVE` / `PENDING` trong `AdminCourseServiceImpl.mapDbStatusToApi` (`AdminCourseResponse` & `AdminCourseDetailResponse`)**:
   - Qua kiểm tra thực tế tại `coursehub-frontend/src/pages/AdminCourses.tsx` (lines 327–334, 412, 501–506, 598, 682), màn hình Admin Courses đang phụ thuộc trực tiếp vào giá trị `"ACTIVE"` và `"PENDING"` ở cả bộ lọc request (`?status=ACTIVE`) và hiển thị badge/hành động.
   - Đổi `AdminCourseResponse` sang `"PUBLISHED"` / `"PENDING_REVIEW"` khi chưa cập nhật đồng bộ Frontend sẽ làm hỏng luồng quản trị khóa học hiện tại. Do đó Phase 1 **giữ nguyên** contract này và ghi nhận để đồng bộ BE+FE ở Phase sau.
2. **Loại bỏ hoàn toàn field `refreshToken` khỏi `AuthResponse` JSON**:
   - Đối chiếu `coursehub-frontend/src/types/auth.types.ts` (lines 9–14) cho thấy Frontend định nghĩa `AuthResponse` gồm `accessToken`, `tokenType`, `expiresInMs`, `user` (không đọc `refreshToken` từ JSON body; toàn bộ codebase Frontend không tham chiếu `data.refreshToken`).
   - Do vậy, chuyển `AuthService` sang trả về `AuthResult` và loại bỏ hoàn toàn field `refreshToken` khỏi `AuthResponse` vừa giữ nguyên cookie HttpOnly `refreshToken`, vừa loại bỏ mutation `setRefreshToken(null)` và ngăn nguy cơ rò rỉ token qua serialization.
3. **Bổ sung `@JsonProperty("isEdited")` trên `ReviewResponse`**:
   - Trước đây `ReviewResponse` là `class` có `private boolean isEdited` với Lombok `@Getter` (sinh method `isEdited()`), khiến Jackson mặc định serialize thành `"edited"` thay vì `"isEdited"`, trong khi toàn bộ Frontend (`CourseDetail.tsx`, `AdminReviews.tsx`, `InstructorReviews.tsx`, `reviewService.ts`) đều đọc `isEdited`. Thêm `@JsonProperty("isEdited")` trên component record `ReviewResponse` giữ đúng tên field mà Frontend mong đợi.
4. **Dùng `@NotNull` thay vì `@NotEmpty` trên `SubmitQuizRequest.selectedAnswers`**:
   - Frontend (`LearningPage.tsx`, `QuizPage.tsx`) và unit test (`QuizServiceTest`) cho phép nộp bài quiz với `selectedAnswers: {}` khi học viên hết giờ hoặc bỏ trống toàn bộ câu hỏi. `@NotNull` chặn payload null/thiếu key (`{}`) nhưng vẫn giữ nguyên hành vi hợp lệ với `{ "selectedAnswers": {} }`.

---

## 6. Danh Sách Toàn Bộ File Đã Tạo / Sửa

### Tạo mới (4 files trong `coursehub` + 1 file báo cáo)
- `coursehub/src/main/java/com/coursehub/dto/request/ProgressUpdateRequest.java`
- `coursehub/src/main/java/com/coursehub/dto/response/AuthResult.java`
- `coursehub/src/test/java/com/coursehub/controller/Phase1ControllersWebMvcTest.java`
- `coursehub/src/test/java/com/coursehub/dto/Phase1DtoAndContractTest.java`
- `docs/REFACTOR_PHASE_1_REPORT.md`

### Đã chỉnh sửa (46 files trong `coursehub`)
- **Controllers (6):** `AuthController.java`, `CommentController.java`, `NoteController.java`, `ProgressController.java`, `QuizController.java`, `ReviewController.java`
- **Request DTOs (14):** `AnswerDto.java`, `CreateCommentRequest.java`, `CreateNoteRequest.java`, `CreateReportRequest.java`, `CreateReviewRequest.java`, `ForgotPasswordRequest.java`, `GoogleLoginRequest.java`, `RefreshTokenRequest.java`, `ReorderQuestionsRequest.java`, `ResendOtpRequest.java`, `SubmitQuizRequest.java`, `UpdateCommentRequest.java`, `UpdateNoteRequest.java`, `UpdateResourceRequest.java`
- **Response DTOs (7):** `AuthResponse.java`, `CommentResponse.java`, `InstructorProfileResponse.java`, `NoteResponse.java`, `OrderResponse.java`, `QuizAttemptResponse.java`, `ReviewResponse.java`
- **Service Interfaces (5):** `AuthService.java`, `CommentService.java`, `NoteService.java`, `QuizService.java`, `ReviewService.java`
- **Service Implementations (9):** `AdminCourseServiceImpl.java`, `AdminServiceImpl.java`, `AuthServiceImpl.java`, `CommentServiceImpl.java`, `NoteServiceImpl.java`, `OrderServiceImpl.java`, `QuizServiceImpl.java`, `ReviewServiceImpl.java`, `UserServiceImpl.java`
- **Tests (5):** `AuthControllerTest.java`, `AdminServiceImplTest.java`, `AuthServiceTest.java`, `NoteServiceImplTest.java`, `QuizServiceTest.java`

---

## 7. Các Breaking Change Tiềm Ẩn (Nội Bộ / Contract)

1. **Internal Java callers của `AuthService`, `CommentService`, `NoteService`, `QuizService`, `ReviewService`**:
   - Chữ ký hàm service đã chuyển từ `Entity` sang `Response DTO` (`CommentResponse`, `NoteResponse`, `QuizAttemptResponse`, `ReviewResponse`) hoặc `AuthResult`, và một số DTO chuyển sang `record` (truy cập qua `field()` thay cho `getField()`). Toàn bộ nơi gọi trong `src/main` và `src/test` đã được cập nhật đồng bộ và biên dịch sạch.
2. **Field `refreshToken` trong HTTP JSON của `/api/v1/auth/login`, `/refresh-token`, `/oauth2/mock`, `/oauth2/google`**:
   - Key `"refreshToken": null` không còn xuất hiện trong `data` JSON (đã cập nhật `AuthControllerTest` từ `.isEmpty()` sang `.doesNotExist()`). Nếu có client bên thứ ba tự parse field `"refreshToken": null` ở HTTP body thay vì HttpOnly cookie sẽ không thấy key này. Frontend chính thức không bị ảnh hưởng.
3. **JSON key `"isEdited"` trong `ReviewResponse`**:
   - Khắc phục sai lệch Jackson `"edited"` -> `"isEdited"` để khớp Frontend; client cũ nào đọc `"edited"` (nếu từng workaround) sẽ thấy `"isEdited"`.
4. **`AdminServiceImpl.addUserRole` / `removeUserRole`**:
   - Chuỗi role có khoảng trắng bao quanh (`" role_admin "`) bị chặn ngay; role không nằm trong `{"ROLE_STUDENT", "ROLE_INSTRUCTOR"}` hoặc thiếu tiền tố `"ROLE_"` (ví dụ `"INSTRUCTOR"`) bị trả `BadRequestException` thay vì tự tạo role mới trong DB.

---

## 8. Kết Quả Kiểm Thử Và Build

### 8.1. Backend (`coursehub`)
Lệnh thực thi sau chỉnh sửa cuối cùng:
```powershell
Set-Location coursehub; .\gradlew.bat clean test bootJar --no-daemon
```
- **Build & Packaging:** `BUILD SUCCESSFUL in 1m 1s` (exit code `0`), tạo thành công `coursehub/build/libs/coursehub-0.0.1-SNAPSHOT.jar` (78,802,837 bytes).
- **Tổng hợp JUnit XML (`coursehub/build/test-results/test/TEST-*.xml`):**
  - **Tổng số suites:** `28`
  - **Tổng số test cases:** `167`
  - **Passed:** `167`
  - **Failures:** `0`
  - **Errors:** `0`
  - **Skipped:** `0`
- Các test mới/mở rộng tiêu biểu đã chạy qua:
  - `AdminServiceImplTest` (10 tests): kiểm tra `" role_admin "`, `"\tRole_Admin\n"`, `null`, `"   "`, `"ROLE_SUPERUSER"`, `"INSTRUCTOR"`, chuẩn hóa `"  role_student "`, và `removeUserRole` với `" role_admin "` / `"ROLE_CUSTOM"`.
  - `Phase1DtoAndContractTest` (7 tests): Bean Validation & Jackson của `ProgressUpdateRequest`, `AnswerDto`, `SubmitQuizRequest`, `ReviewResponse` serialize `"isEdited"`, `AuthResponse` không chứa `"refreshToken"`, `InstructorProfileResponse` không lộ payout fields, `OrderResponse` & `QuizAttemptResponse` records, và `CommentServiceImpl.getLessonComments` tạo cây `CommentResponse` không mutate `CommentEntity.replies`.
  - `Phase1ControllersWebMvcTest` (5 tests): MockMvc + `GlobalExceptionHandler` cho `ProgressController`, `NoteController`, `CommentController`, `ReviewController`, `QuizController`.
  - `AuthControllerTest` (4 tests): xác minh `/login` và `/refresh-token` đặt cookie HttpOnly `refreshToken` và `$.data.refreshToken` không tồn tại trong JSON body.

### 8.2. Frontend (`coursehub-frontend` — chỉ đọc để xác minh tương thích)
Lệnh thực thi:
```powershell
Set-Location coursehub-frontend; npm run lint; if ($LASTEXITCODE -eq 0) { npm run build }
```
- **`oxlint`:** exit code `0`, `0 errors` (`79 warnings` sẵn có trên các trang FE ngoài phạm vi chỉnh sửa).
- **`tsc -b && vite build`:** exit code `0`, build thành công `3183 modules` trong `1.22s`.

---

## 9. Vấn Đề Còn Tồn Tại & Rủi Ro Chưa Xử Lý Trong Phase 1

1. **Lệch trạng thái khóa học giữa Admin Course API và Course API**: `AdminCourseServiceImpl` vẫn map `PUBLISHED -> "ACTIVE"` và `PENDING_REVIEW -> "PENDING"` để giữ nguyên tương thích với `AdminCourses.tsx`, trong khi `CourseResponse` và `AdminController.searchCourses` dùng `PUBLISHED`/`PENDING_REVIEW`.
2. **Các DTO phản hồi lớn và một số Request DTO dùng `.builder()` trong test**: `CourseResponse`, `AdminCourseDetailResponse`, `UserProfileResponse`, `QuestionDto`, `QuizConfigDto`, `CreateCourseRequest`, `LoginRequest`, `RegisterRequest` vẫn giữ dạng `class` để tránh sửa diện rộng ngoài scope Phase 1.
3. **Thiếu chuẩn hóa mapping thống nhất ở một vài service khác**: `AdminServiceImpl.mapToCourseResponse` / `CourseServiceImpl` (mapping `CourseResponse`) và `ReportServiceImpl` chưa được gom mapper tập trung (nằm ngoài danh sách 4 controller rò rỉ entity).
4. **79 cảnh báo `oxlint` phía Frontend** (`no-unused-vars`, `exhaustive-deps`, `jsx-key`) vẫn tồn tại do không sửa code Frontend trong giai đoạn này.

---

## 10. Đề Xuất Cho Phase 2

1. **Đồng bộ Course Status Contract giữa Backend & Frontend**: cập nhật phối hợp `AdminCourses.tsx` và `AdminCourseServiceImpl` để thống nhất sử dụng enum `CourseStatus` (`PUBLISHED`, `PENDING_REVIEW`, `DRAFT`, `BLOCKED`, `BLOCKED_EDITED`, `REJECTED`), loại bỏ `mapDbStatusToApi`/`mapApiStatusToDb`.
2. **Gom tầng Mapper chuyên biệt (hoặc `static from(...)` mở rộng)** cho `CourseResponse`, `ChapterResponse`, `LessonResponse`, `UserProfileResponse` nhằm giảm trùng lặp mapping giữa `CourseServiceImpl`, `AdminServiceImpl`, và `AdminCourseServiceImpl` (đồng thời đánh giá khắc phục query N+1 nếu có).
3. **Hoàn thiện Request DTO & Security Hardening nhẹ ở Frontend/Backend**: chuẩn hóa các DTO auth còn lại, xử lý 79 warnings của `oxlint`, và bổ sung integration tests sử dụng Testcontainers / MySQL profile bên cạnh unit/WebMvc tests.

