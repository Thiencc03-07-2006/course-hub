# CourseHub — Báo Cáo Kiểm Toán Kiến Trúc, DTO & Đề Xuất Nâng Cấp

> [!IMPORTANT]
> **Nguyên tắc thực hiện (AUDIT ONLY):** Tài liệu này phản ánh khảo sát trực tiếp mã nguồn hiện tại trong workspace (**361 files non-generated** sau đợt chuẩn hóa & cleanup trước đó). **Không có bất kỳ file source code, cấu hình, SQL, dependency hay Git state nào bị thay đổi** trong quá trình audit. Mọi kết luận đều dựa trên bằng chứng đọc trực tiếp từ source code. Chờ phê duyệt của bạn trước khi thực thi bất kỳ refactor nào.

---

## A. Tổng Quan Dự Án (Phase 0)

### 1. Công nghệ & Phiên bản thực tế
- **Backend (`coursehub/`):**
  - Ngôn ngữ & Runtime: **Java 21**, **Gradle 9.5.1** (wrapper)
  - Framework: **Spring Boot `3.4.0`** (`spring-boot-starter-web`, `data-jpa`, `data-redis`, `security`, `validation`, `mail`, `actuator`)
  - Database & Migration: **MySQL 8.x** (`mysql-connector-j`), **Flyway (`flyway-core`, `flyway-mysql`)** với `hibernate.ddl-auto: validate` và `open-in-view: false`
  - Cache & Rate Limit: **Redis 7** (`lettuce-core`, `StringRedisTemplate`) kèm fallback in-memory trong `RateLimitFilter`
  - Security & Docs & Media: **JJWT `0.12.5`** (`HS256`), **SpringDoc OpenAPI `2.7.0`** (tắt ở `prod`), **Cloudinary SDK `1.36.0`**
  - Test: JUnit 5, Spring Security Test, Mockito, **H2 in-memory (`MODE=MySQL`, `flyway.enabled=false`)** — `26 suites / 150 tests` pass từ lần kiểm chứng gần nhất
- **Frontend (`coursehub-frontend/`):**
  - Core: **React `19.2.7`**, **TypeScript `~6.0.2`**, **Vite `8.1.1`**
  - UI & Routing: **Ant Design `6.5.1`**, `@ant-design/icons` `6.3.2`, **React Router DOM `7.18.1`**
  - HTTP & Security: **Axios `1.18.1`** (`withCredentials: true`), **DOMPurify `3.5.1`**
  - Quality Tooling: **Oxlint `1.71.0`** (`79 warnings, 0 errors` trên 65 files), `tsc -b`
- **Hạ tầng & CI/CD:**
  - Containerization: Multi-stage [`coursehub/Dockerfile`](../coursehub/Dockerfile) (Eclipse Temurin 21 JDK -> JRE Alpine non-root), [`docker-compose.yml`](../docker-compose.yml) (dev), [`docker-compose.prod.yml`](../docker-compose.prod.yml) (prod VPS)
  - Hosting & CI/CD: [`coursehub-frontend/vercel.json`](../coursehub-frontend/vercel.json) (SPA rewrites + security headers), [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml), [`start.bat`](../start.bat), [`start.sh`](../start.sh)
  - Tài liệu tham chiếu: `CourseHub_Final_SRS.docx`, `docs/architecture/`, `docs/security/`, `docs/deployment/`, `docs/maintenance/`

### 2. Kiến trúc & Sơ đồ cấu trúc thực tế
CourseHub đang vận hành theo mô hình **Layered Modular Monolith (Backend REST API)** kết hợp **Single Page Application (React SPA)**:

```text
coursehub-workspace/ (361 files non-generated)
├── .github/workflows/ci-cd.yml        # Pipeline CI lint/build/test & deploy hooks
├── docker-compose.yml / .prod.yml     # MySQL 8 + Redis 7 + Backend container
├── start.bat / start.sh               # Dev launcher Windows & macOS/Linux
├── .env.example                       # Template biến môi trường chuẩn
├── coursehub/ (243 files src + 10 build/wrapper)
│   ├── build.gradle                   # Spring Boot 3.4.0, Java 21, JJWT, Flyway, Cloudinary
│   └── src/main/java/com/coursehub/
│       ├── config/        (7 files)   # SecurityConfig, RedisConfig, JpaConfig, AsyncConfig, OpenAPIConfig, CloudinaryConfig, AdminBootstrapInitializer
│       ├── constant/      (1 file)    # AppConstants
│       ├── controller/    (21 files)  # REST endpoints /api/v1/**
│       ├── dto/request/   (31 files)  # Input DTOs
│       ├── dto/response/  (30 files)  # Output DTOs (+ nested static classes)
│       ├── entity/        (28 files)  # 26 @Entity + 2 @IdClass (khớp 27 bảng SQL)
│       ├── enums/         (10 files)  # Domain status/type enums
│       ├── exception/     (5 files)   # GlobalExceptionHandler + custom exceptions
│       ├── repository/    (26 files)  # Spring Data JPA + JpaSpecificationExecutor
│       ├── scheduler/     (1 file)    # TokenCleanupScheduler (@Scheduled)
│       ├── security/      (6 files)   # JwtUtils, JwtAuthenticationFilter, RateLimitFilter, UserPrincipal...
│       ├── service/       (20 interfaces + 20 impl)
│       └── util/          (1 file)    # AppUtils
└── coursehub-frontend/ (65 src + 1 public + 12 root cfg)
    ├── vercel.json / vite.config.ts / package.json
    └── src/
        ├── api/           (1 file)    # axiosInstance.ts (in-memory token + refresh queue)
        ├── components/    (13 files)  # common/Layout (3), common/UI (9), NotificationBell (1)
        ├── context/       (1 file)    # AuthContext.tsx
        ├── pages/         (33 files)  # 31 pages + AdminLayout.tsx + StudentLayout.tsx
        ├── services/      (10 files)  # API service modules
        ├── types/         (1 file)    # auth.types.ts
        └── utils/         (2 files)   # formatters.ts, urlUtils.ts
```

---

## B. Các Vấn Đề Phát Hiện (Phase 1, 2, 4, 5)

| STT | File / Module | Vấn đề | Mức độ | Đề xuất |
| ---: | --- | --- | --- | --- |
| 1 | [`AdminServiceImpl.java#L294-L320`](../coursehub/src/main/java/com/coursehub/service/impl/AdminServiceImpl.java) | **`addUserRole` kiểm tra `"ROLE_ADMIN"` trước khi `.trim()`** (dòng 295 check `roleName`, đến dòng 306 mới `trim()`), nên payload `" ROLE_ADMIN "` lọt qua check; đồng thời `orElseGet(() -> roleRepository.save(...))` cho phép tự động tạo role rác bất kỳ trong bảng `roles` | **P0** | Trim & uppercase `cleanRoleName` ngay đầu hàm, chặn nghiêm ngặt `ROLE_ADMIN`, và dùng allowlist / `findByName(...).orElseThrow(...)` thay vì tự tạo role mới |
| 2 | [`CourseRepository.java#L35`](../coursehub/src/main/java/com/coursehub/repository/CourseRepository.java) vs [`AdminCourseServiceImpl.java#L291`](../coursehub/src/main/java/com/coursehub/service/impl/AdminCourseServiceImpl.java) | `softDeleteCourse` giữ nguyên `course.status` (chỉ gán `deletedAt`), trong khi `CourseRepository.countByStatus(status)` không lọc `deletedAt IS NULL`; các nơi đếm khóa học cần kiểm tra kỹ soft-delete consistency | **P1** | Thay bằng `countByStatusAndDeletedAtIsNull` hoặc set `status = ARCHIVED` / lọc `deletedAt IS NULL` đồng nhất ở thống kê |
| 3 | [`CommentController.java`](../coursehub/src/main/java/com/coursehub/controller/CommentController.java), [`NoteController.java`](../coursehub/src/main/java/com/coursehub/controller/NoteController.java), [`QuizController.java#L157-L203`](../coursehub/src/main/java/com/coursehub/controller/QuizController.java), [`ReviewController.java#L36-L120`](../coursehub/src/main/java/com/coursehub/controller/ReviewController.java) | Service trả thẳng `@Entity` (`CommentEntity`, `NoteEntity`, `QuizAttemptEntity`, `ReviewEntity`) về Controller tự map DTO bên ngoài `@Transactional`; dễ gây `LazyInitializationException` khi `open-in-view=false` và trùng logic mapping với method khác trong cùng Service | **P1** | Chuyển toàn bộ mapping `@Entity -> Response DTO` vào tầng Service (bên trong `@Transactional`); xóa helper mapping ở 4 Controller |
| 4 | 6 Service (`CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `InstructorDashboardServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl`) | Sao chép hàm `mapToCourseResponse(CourseEntity)` tới **6 lần** với trường trả về không đồng nhất (`EnrollmentServiceImpl` và `AdminServiceImpl` bỏ trống `totalStudents`); mỗi khóa học chạy riêng `enrollmentRepository.countByCourseId(...)` gây **N+1 SQL queries** | **P1** | Tách 1 component `CourseMapper` (hoặc `CourseResponse.from(...)`) kèm batch count query (`GROUP BY course_id`) |
| 5 | [`AdminController.java`](../coursehub/src/main/java/com/coursehub/controller/AdminController.java) vs [`AdminCourseController.java`](../coursehub/src/main/java/com/coursehub/controller/AdminCourseController.java) vs [`AdminModerationController.java`](../coursehub/src/main/java/com/coursehub/controller/AdminModerationController.java) | Trùng/phân mảnh API Admin: duyệt khóa học (`approve`/`reject`) nằm ở `AdminController`, còn `block`/`unblock`/`delete`/detail nằm ở `AdminCourseController`; quản lý status user vừa có `PUT /admin/users/{id}/status` ở `AdminController` vừa có `/lock`, `/unlock`, `/disable` ở `AdminModerationController`. Ngoài ra `AdminCourseServiceImpl.mapToAdminCourseResponse` đổi `"PUBLISHED"` -> `"ACTIVE"` còn `AdminServiceImpl` trả enum thô `"PENDING_REVIEW"`/`"PUBLISHED"`; typo `"Tài khóa đã bị khóa"` (`AdminController:63`) | **P1** | Giữ API path cũ (tránh gãy FE), thống nhất service sở hữu logic; lập lộ trình chuẩn hóa DTO status Admin & gom moderation user về 1 nguồn |
| 6 | [`ProgressController.java#L38-L54`](../coursehub/src/main/java/com/coursehub/controller/ProgressController.java), [`AnswerDto.java`](../coursehub/src/main/java/com/coursehub/dto/request/AnswerDto.java), [`SubmitQuizRequest.java`](../coursehub/src/main/java/com/coursehub/dto/request/SubmitQuizRequest.java) | `POST /api/v1/progress` nhận `@RequestBody Map<String, String>` thay vì typed DTO; `AnswerDto` thiếu `@NotBlank content`; `SubmitQuizRequest` thiếu `@NotNull selectedAnswers` | **P1** | Thay `Map<String, String>` bằng `ProgressUpdateRequest(UUID courseId, UUID lessonId)` với `@Valid @NotNull`; bổ sung `@NotBlank`/`@NotNull` |
| 7 | [`AuthController.java#L75-L163`](../coursehub/src/main/java/com/coursehub/controller/AuthController.java) & [`AuthResponse.java`](../coursehub/src/main/java/com/coursehub/dto/response/AuthResponse.java) | `AuthServiceImpl` đặt `refreshToken` vào `AuthResponse`, sau đó `AuthController` đọc ra để set cookie rồi gán lại `authResponse.setRefreshToken(null)` — vi phạm immutability nếu chuyển sang `record` và rủi ro lộ field nếu quên xóa | **P2** | Tách kết quả nội bộ service thành `AuthResult(AuthResponse response, String refreshToken)` để `refreshToken` không tồn tại trên DTO trả HTTP |
| 8 | [`CourseServiceImpl.java#L491,544`](../coursehub/src/main/java/com/coursehub/service/impl/CourseServiceImpl.java), [`AdminCourseServiceImpl.java#L129`](../coursehub/src/main/java/com/coursehub/service/impl/AdminCourseServiceImpl.java), [`OrderServiceImpl.java#L153`](../coursehub/src/main/java/com/coursehub/service/impl/OrderServiceImpl.java) | **N+1 Queries:** Loop qua từng Chapter để gọi `lessonRepository.findByChapterId...` và loop qua từng Order để gọi `orderItemRepository.findByOrderId` | **P1** | Fetch batch theo `courseId` / `orderId IN (...)` hoặc `@EntityGraph` / `JOIN FETCH` |
| 9 | [`axiosInstance.ts#L103-L111`](../coursehub-frontend/src/api/axiosInstance.ts) | Các request bị đẩy vào `pendingQueue` khi đang `isRefreshing` chưa được gắn `originalRequest._retry = true` trước khi replay | **P2** | Gán `originalRequest._retry = true` trước khi replay trong `.then((token) => ...)` |
| 10 | Frontend `src/pages/*.tsx` (**19/33 file** gọi thẳng `axiosInstance`) | `LearningPage.tsx` (`1,857 L`, 13 direct calls), `InstructorLessonManagementPage.tsx` (`1,116 L`, 12 calls), `CourseDetail.tsx` (`1,118 L`, 6 calls), `AdminCourses.tsx` (`970 L`, 5 calls + 9 inline interfaces), v.v. bỏ qua `src/services/*`; định nghĩa **21 interface phân tán inline** trong pages và dùng `any` ở `dashboardService.ts`, `favoriteService.ts`, `wishlistService.ts` | **P1/P2** | Chuẩn hóa mọi API call vào `src/services/*`, gom Domain Type về `src/types/`, tách component con cho `LearningPage` & `InstructorLessonManagementPage`, thêm `React.lazy()` để giảm chunk JS chính `1,605.39 kB` |
| 11 | Frontend/Backend Auth DTO parity ([`auth.types.ts#L16-L21`](../coursehub-frontend/src/types/auth.types.ts)) | FE `RegisterRequest` khai báo `confirmPassword: string`, còn BE `RegisterRequest.java` chỉ nhận `email`, `password`, `fullName` | **P2** | Đồng bộ lại interface FE `RegisterRequest` (bỏ `confirmPassword` khỏi payload gửi API, chỉ giữ ở Form state) |
| 12 | [`RateLimitFilter.java#L119-L130`](../coursehub/src/main/java/com/coursehub/security/RateLimitFilter.java) | Đọc thô `X-Forwarded-For` của client trước `request.getRemoteAddr()`; dễ bị spoof IP nếu app lộ thẳng port 8080 không qua reverse proxy tin cậy | **P2** | Đọc `getRemoteAddr()` kết hợp cấu hình `server.forward-headers-strategy: framework` + `trusted-proxies` trên Cloud/Nginx |
| 13 | Kiểm thử (Backend H2 only + Frontend không có automated test) | Toàn bộ 150 backend tests chạy trên H2 (`flyway.enabled=false`); `oxlint` còn 79 warnings; Frontend chưa có Vitest/Playwright E2E; `V1`–`V4` + `V99` chưa chạy live trên MySQL 8 | **P1/P2** | Bật Docker chạy live Flyway + `hibernate.ddl-auto=validate`; bổ sung Testcontainers (hoặc MySQL CI job) và Vitest cho `urlUtils`/`axiosInstance`/Auth |
| 14 | [`ReviewController.java#L89`](../coursehub/src/main/java/com/coursehub/controller/ReviewController.java) | `@PreAuthorize("hasRole('ROLE_ADMIN') or hasRole('ADMIN')")` dư thừa so với chuẩn `@PreAuthorize("hasRole('ADMIN')")` dùng ở 20 controller khác | **P3** | Chuẩn hóa thành `@PreAuthorize("hasRole('ADMIN')")` |

---

## C. Đánh Giá DTO, Data Transfer & Java `record` (Phase 3 — Trọng tâm)

### 1. Hiện trạng DTO trên Backend & Frontend
- **Backend:** Có **31 Request DTOs** và **30 Response DTOs** tách biệt hoàn toàn với `@Entity` ở 17/21 Controller; không có controller nào nhận trực tiếp `@Entity` từ `@RequestBody` (chặn được Mass Assignment).
- **4 điểm gãy cần xử lý:**
  1. `CommentService`, `NoteService`, `QuizService` (`startAttempt`/`submitAttempt`) và `ReviewService` (`createOrUpdateReview`/`updateReview`) trả trực tiếp JPA `@Entity` ra Controller.
  2. `CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `InstructorDashboardServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl` tự viết 6 bản `mapToCourseResponse(CourseEntity)` khác nhau.
  3. `ProgressController.updateProgress` dùng raw `Map<String, String>` thay vì Request DTO.
  4. `AuthResponse` mang theo `refreshToken` rồi bị mutate thành `null` ở Controller.
- **Bảo mật dữ liệu nhạy cảm:** `UserProfileResponse` không trả `passwordHash`; `InstructorProfileResponse` chủ động loại bỏ thông tin tài khoản ngân hàng (`payoutBankName`, `payoutAccountNumber`, `payoutAccountName`). Không phát hiện field nhạy cảm bị rò rỉ trong Response DTO hiện tại.

### 2. Bảng đánh giá DTO theo từng Module

| Module | Hiện trạng DTO & Mapping | Đề xuất | Lý do |
| --- | --- | --- | --- |
| **Auth** (`Login`, `Register`, `Otp`, `Password`, `AuthResponse`) | Class Lombok `@Data`/`@Builder`; `AuthController` mutate `authResponse.setRefreshToken(null)` | Chuyển Request DTOs (`LoginRequest`, `RegisterRequest`, `VerifyOtpRequest`, `ResendOtpRequest`, `ForgotPasswordRequest`, `ResetPasswordRequest`, `ChangePasswordRequest`, `GoogleLoginRequest`, `OAuth2MockRequest`, `RefreshTokenRequest`) -> **Java `record`**; tách `AuthResult(AuthResponse, String refreshToken)` | Dữ liệu bất biến thuần truyền tải + Bean Validation gọn; loại bỏ thao tác `setRefreshToken(null)` |
| **User / Instructor Profile** (`UserProfileResponse`, `InstructorProfileResponse`, `BecomeInstructorRequest`, `UpdateProfileRequest`) | `@Data`/`@Builder` class; mapping nằm rải rác trong `UserServiceImpl` & `AdminServiceImpl` | Chuyển `BecomeInstructorRequest`, `UpdateProfileRequest`, `InstructorProfileResponse` -> **`record`** với `static from(InstructorProfileEntity)` | Tránh trùng lặp `InstructorProfileResponse.builder()...` giữa `UserServiceImpl` và `AdminServiceImpl` |
| **Course** (`CourseResponse`, `CreateCourseRequest`, `CourseSummary`) | `CourseResponse` có 25 fields, 3 nested static classes, 6 bản `mapToCourseResponse` và bị `.setChapters(...)` / `.setTotalLessons(...)` ở bước sau | **Giữ `CourseResponse` (hoặc tách `CourseSummaryResponse` + `CourseDetailResponse` `record`)**; chuyển 3 nested static classes (`InstructorSummary`, `CategorySummary`, `BlockedBySummary`) -> **`record`**; gom mapping về 1 `CourseMapper` duy nhất | 25 tham số constructor của `record` sẽ khó đọc hơn `@Builder`, nhưng 3 nested summary bất biến lại rất gọn với `record` + `from()` |
| **Curriculum & Lesson** (`CreateChapterRequest`, `CreateLessonRequest`, `UpdateResourceRequest`, `ChapterResponse`, `LessonResponse`) | Mix `@Builder` không `@Data`, dùng `@JsonProperty("isPreview")` / `@JsonProperty("isDownloadable")` | Giữ `@Builder` class cho DTO có nhiều flag boolean `@JsonProperty("is...")`; có thể chuyển `CreateChapterRequest` sang `record` | Java `record` đặt tên accessor boolean là `isPreview()` dễ gây lệch chuẩn Jackson/Swagger nếu không kiểm thử serialization kỹ |
| **Quiz** (`QuizConfigDto`, `QuestionDto`, `AnswerDto`, `SubmitQuizRequest`, `ReorderQuestionsRequest`, `QuizAttemptResponse`...) | `QuizController` tự map `QuizAttemptEntity -> QuizAttemptResponse`; `SubmitQuizRequest` & `AnswerDto` thiếu `@Valid` annotations | Chuyển mapping vào `QuizServiceImpl`; chuyển `SubmitQuizRequest`, `ReorderQuestionsRequest`, `QuizConfigResponse`, `AnswerResponse`, `QuizAttemptResponse` -> **`record`** + `static from(QuizAttemptEntity)` | Xóa hoàn toàn mapping khỏi `QuizController` và đồng bộ `QuizAttemptResponse.from()` với `getMyAttempts` |
| **Review / Comment / Note / Report** | Service trả `ReviewEntity`, `CommentEntity`, `NoteEntity` cho Controller tự map | Chuyển mapping vào Service bằng `static from(Entity)` trên `ReviewResponse`, `CommentResponse`, `NoteResponse` **`record`**; bổ sung `from()` trên `ReportResponse` | Khắc phục triệt để nguy cơ `LazyInitializationException` khi `open-in-view=false` |
| **Order & Enrollment & Progress** | `OrderServiceImpl` loop `findByOrderId`; `ProgressController` dùng `Map<String, String>` | Thêm `ProgressUpdateRequest(UUID courseId, UUID lessonId)` **`record`**; chuyển `CheckoutRequest`, `EnrollmentResponse`, `OrderResponse` (+ `OrderCourseItem`) -> **`record`** | Xóa raw `Map` ở `ProgressController`, giúp OpenAPI sinh schema chuẩn |
| **Envelope (`ApiResponse`, `PageResponse`) & Dashboard Stats** | Generic `@Data @Builder` class; `PageResponse.from(Page<T>)` | **Giữ nguyên** `ApiResponse<T>` & `PageResponse<T>` (hoặc giữ contract JSON hiện tại không thay đổi) | Đang ổn định ở 100% API và khớp FE `ApiResponse<T>`; đổi chỉ gây churn không cần thiết |

### 3. Kết luận về Java `record`, `static from()`, và MapStruct
- **Có nên dùng Java `record`?** **CÓ — áp dụng chọn lọc (~70–75% DTO)** cho các Request DTO phẳng (<= 10 fields) và Response/Nested Summary DTO bất biến. **Không chuyển máy móc 100%**: giữ `@Builder` class cho DTO > 12–15 fields (`CourseResponse`, `AdminCourseDetailResponse`) hoặc DTO dùng `@JsonProperty("is...")` phức tạp cho đến khi tách được Summary/Detail DTO.
- **Có nên dùng `static from()` vs Mapper riêng vs MapStruct?**
  - **Không cần MapStruct** (đã gỡ khỏi `build.gradle` — YAGNI, giảm chi phí annotation processor & build complexity).
  - Với DTO đơn giản 1 Entity (`NoteResponse.from(entity)`, `InstructorProfileResponse.from(entity)`, `ReviewResponse.from(entity)`): **`static from(Entity)` ngay trên `record`/`DTO`** rất sạch và không cần thêm class trung gian.
  - Riêng **`CourseResponse`** (cần ghép `CourseEntity` + `InstructorProfile` headline + batch `enrollmentCount` từ Repository): cần **1 Spring `@Component` `CourseMapper`** (nhận `CourseEntity` + `Map<UUID, Long> studentCounts`) để xóa 6 bản sao `mapToCourseResponse` và diệt N+1 query.
- **Chuẩn hóa API Response & Validation Error:**
  - `ApiResponse<T>` (`success`, `message`, `errorCode`, `data`, `timestamp`) và `PageResponse<T>` đã đồng nhất trên toàn hệ thống — **giữ nguyên format**.
  - Lưu ý 2 điểm lệch nhỏ khi lên Phương án B: (a) Chuẩn hóa `GlobalExceptionHandler` khi trả `VALIDATION_ERROR` (hiện trả `data: Map<String, String>` trong khi mọi lỗi khác trả `data: null` -> FE cần xử lý nhất quán nếu hiển thị lỗi từng field); (b) Thống nhất field `status` của `AdminCourseResponse` với `CourseStatus` enum thay vì map thầm `"PUBLISHED"` -> `"ACTIVE"`.

---

## D. Cấu Trúc Thư Mục: Hiện Tại vs Đề Xuất

### Đánh giá cấu trúc hiện tại
- **Backend (`com.coursehub.*`):** Phân tầng theo layer (`controller`, `service`, `repository`, `entity`, `dto`, `security`, `config`, `exception`) phù hợp với team nhỏ–vừa và Monolith ~27 bảng. **Không nên đập đi chia lại theo Package-by-Feature hay Microservices** vì sẽ làm vỡ toàn bộ package imports, tests và không giải quyết thêm vấn đề nghiệp vụ nào (chỉ cần thêm package `mapper/` nhỏ và tách nhẹ `AuthResult` / DTOs).
- **Frontend (`coursehub-frontend/src/`):** Đây là nơi cần tổ chức lại cục bộ nhiều nhất do UI logic + API calls + TypeScript types đang dồn hết vào `src/pages/`.

### Cấu trúc đề xuất (khi thực hiện Phương án B — giữ nguyên gốc, chỉ bổ sung đúng chỗ thiếu)

```text
coursehub/src/main/java/com/coursehub/
├── mapper/                        # [THÊM MỚI] CourseMapper (thay 6 bản copy), UserMapper
├── dto/request/                   # Chuẩn hóa Request nhỏ sang Java record + thêm ProgressUpdateRequest
└── dto/response/                  # Chuẩn hóa Response nhỏ/vừa sang record + static from(...)

coursehub-frontend/src/
├── types/
│   ├── api.types.ts               # [THÊM MỚI] ApiResponse<T>, PageResponse<T> (xóa bản trùng trong services)
│   ├── auth.types.ts              # [GIỮ & ĐỒNG BỘ] RegisterRequest khớp BE
│   ├── course.types.ts            # [THÊM MỚI] Course, Chapter, Lesson, Quiz, Order, AdminCourse (gom từ pages)
│   └── community.types.ts         # [THÊM MỚI] Comment, Review, Report, Notification
├── services/                      # [BỔ SUNG] orderService, quizService, curriculumService, userService, categoryService
└── components/
    ├── course/                    # [TÁCH TỪ CourseDetail/CourseCatalog] VideoPreviewModal, PaymentModal...
    └── learning/                  # [TÁCH TỪ LearningPage 1857L] VideoPlayer, NotePanel, CommentPanel, InlineQuizRunner
```

---

## E. Đánh Giá Bảo Mật (Phase 4)

### Điểm đã làm tốt (có bằng chứng thực tế từ mã nguồn)
- **Authentication & Token Lifecycle:** Mật khẩu dùng `BCryptPasswordEncoder(10)` kết hợp `@Size(min = 8, max = 72)` + regex mạnh; Access Token HS256 (15 phút) giữ **trong RAM JS** (`axiosInstance.ts`); Refresh Token UUID lưu DB có **Rotation + Reuse Detection** với Pessimistic Write Lock (`findByTokenWithLock` + `@Transactional(noRollbackFor = CourseHubException.class)`); khóa tài khoản / OTP Redis đã chuẩn hóa email lowercase và có TTL; Google Login fail-closed nếu thiếu `GOOGLE_CLIENT_ID` và verify `aud`, `iss`, `exp`, `email_verified`.
- **Authorization & Anti-IDOR:** Đã vá IDOR trên `comments`, `quiz/config`, `quiz/questions`, `submitQuizAttempt`, `completeLesson`, `getInstructorStudents`, `getLearningCourseContent`; cookie auth `/logout` & `/refresh-token` kiểm tra `Origin`/`Referer` cùng `CorsFilter`; mock payment bị chặn (`403 PAYMENT_MOCK_DISABLED`) trên default/prod BE và tree-shake khỏi JS bundle FE; `/actuator/**` (trừ `/health`) yêu cầu `ROLE_ADMIN`; Swagger tắt ở `prod`.
- **Injection & Upload:** Query JPA/JPQL/Native hoàn toàn parameterized; URL người dùng nhập được lọc protocol `http://`/`https://` ở cả BE (`AppUtils.isSafeHttpUrl`) và FE (`urlUtils.ts` + `noopener,noreferrer`); HTML bài học TEXT qua `DOMPurify.sanitize`; Upload kiểm tra MIME + Magic Bytes + giới hạn dung lượng (2MB/5MB/20MB/100MB) và ghi streaming qua temp file; Rate Limiter Redis + fallback bảo vệ `/api/v1/auth/**` (20 req/min) và `/api/**` (120 req/min).

### Phát hiện bảo mật còn lại / mới tìm thấy khi audit sâu
1. **[P0 — CRITICAL LOGIC BUG] `AdminServiceImpl.addUserRole` (`#L294-L320`):** Check `"ROLE_ADMIN".equalsIgnoreCase(roleName)` chạy trước `roleName.toUpperCase().trim()`, nên truyền `" ROLE_ADMIN "` sẽ vượt qua chặn và tự tạo/gán role admin; đồng thời `orElseGet(() -> roleRepository.save(...))` cho phép tạo tên role tùy ý trong DB.
2. **[P1 — HIGH RUNTIME/DEPLOYMENT]** Cross-domain Refresh Cookie (`SameSite=None; Secure=true`): Nếu FE (`*.vercel.app`) và BE (`*.railway.app`/`render.com`) khác root domain (eTLD+1), Safari/Privacy Sandbox sẽ chặn cookie khi reload trang -> cần domain/subdomain cùng gốc.
3. **[P2 — MEDIUM] `RateLimitFilter.extractClientIp`:** Tin `X-Forwarded-For` trực tiếp -> cần firewall/cloud chỉ cho phép traffic đi qua trusted proxy.
4. **[P2 — MEDIUM]** `AnswerDto` và `SubmitQuizRequest` thiếu Jakarta Validation annotations (`@NotBlank`, `@NotNull`), và `Login.tsx` mới test Google Login khi có `VITE_GOOGLE_CLIENT_ID` thật.

---

## F. Đánh Giá Database & API (Phase 1.3 & Phase 3.4)

- **Database Schema & Flyway (`V1`–`V4` + `seed-dev/V99`):**
  - Toàn bộ **27 bảng** khớp chính xác **26 `@Entity` + `@JoinTable` `user_roles`** về cột, kiểu (`VARCHAR(36)`, `DECIMAL`, `JSON`, `TINYINT(1)`), Foreign Keys (`ON DELETE CASCADE`/`SET NULL`), `CHECK` constraints enum & miền số, và index đã lược bỏ trùng lặp.
  - **Vấn đề còn lại:**
    1. **N+1 Queries** ở `CourseServiceImpl`, `AdminCourseServiceImpl`, `OrderServiceImpl` và 6 bản `mapToCourseResponse` (`countByCourseId` từng item).
    2. `CourseRepository.countByStatus` chưa kèm `deletedAt IS NULL` (nên chuẩn hóa để mọi đếm số liệu loại bỏ khóa học đã soft-delete).
    3. **Chưa kiểm thử runtime thật trên MySQL 8.0** (150 test hiện tại dùng H2 `ddl-auto: create-drop`, tắt Flyway) — bắt buộc xác minh Flyway `V1`–`V4` + `V99` + Hibernate `validate` trên container MySQL 8 thật trước deploy.
- **API Consistency:**
  - `ApiResponse<T>` + `PageResponse<T>` rất nhất quán.
  - Có 3 điểm lệch cần chuẩn hóa nhẹ theo lộ trình: `ProgressController` nhận raw `Map<String, String>`; Admin status mapping `"ACTIVE"`/`"PENDING"` ở `AdminCourseResponse` lệch với `"PUBLISHED"`/`"PENDING_REVIEW"` ở `CourseResponse`; `AdminController` vs `AdminModerationController` trùng endpoint khóa/mở tài khoản user (`PUT /users/{id}/status` vs `/lock`, `/unlock`, `/disable`).

---

## G. Kế Hoạch Cải Tiến Theo Mức Độ Ưu Tiên

- **P0 — Lỗi nghiêm trọng cần xử lý ngay trước khi triển khai / mở quyền Admin:**
  1. Sửa `AdminServiceImpl.addUserRole` & `removeUserRole`: `.trim().toUpperCase()` trước khi check `ROLE_ADMIN`, không tự động `roleRepository.save(...)` tạo role lạ, chỉ chấp nhận `ROLE_STUDENT` / `ROLE_INSTRUCTOR`.
  2. Khởi chạy Docker MySQL 8 + Redis 7 thực tế để xác minh Flyway `V1`–`V4` + `V99` và Hibernate `ddl-auto: validate` pass 100%.

- **P1 — Cần cải thiện trước khi mở rộng tính năng mới:**
  1. Diệt toàn bộ entity leak ra Controller (`CommentService`, `NoteService`, `ReviewService`, `QuizService` -> trả Response DTO ngay trong Service).
  2. Tạo `CourseMapper` chung + batch `countByCourseId` query (xóa 6 bản sao `mapToCourseResponse` và diệt N+1 ở Course/Chapter/Order).
  3. Thay `Map<String, String>` ở `ProgressController` bằng typed DTO `ProgressUpdateRequest` + thêm `@Valid` cho `AnswerDto`/`SubmitQuizRequest`.
  4. Đồng bộ Frontend: gom API calls từ 19 trang vào `src/services/*`, chuẩn hóa `src/types/` (xóa 21 inline interfaces và `RegisterRequest.confirmPassword` dư thừa), sửa `originalRequest._retry = true` trong `axiosInstance.ts`.

- **P2 — Nâng cao chất lượng & khả năng bảo trì:**
  1. Chuyển dần Request DTO phẳng & Response DTO nhỏ/vừa sang **Java `record`** + `static from(...)`; tách `AuthResult` khỏi `AuthResponse`.
  2. Tách `LearningPage.tsx` (1,857 dòng) & `InstructorLessonManagementPage.tsx` (1,116 dòng) thành subcomponents + cấu hình route-based `React.lazy()` để giảm chunk JS từ `1,605 kB` xuống `< 500 kB`.
  3. Xử lý `RateLimitFilter` `trusted-proxies`, chuẩn hóa `countByStatusAndDeletedAtIsNull`, thêm Testcontainers (hoặc MySQL CI step) + Vitest cho FE `urlUtils`/`axiosInstance`.

- **P3 — Tùy chọn (Polish):**
  1. Sửa chính tả `"Tài khóa đã bị khóa"` (`AdminController:63`), chuẩn hóa `@PreAuthorize("hasRole('ADMIN')")` ở `ReviewController:89`, thu gọn 79 cảnh báo `oxlint`, dời 4 file `.docx`/`.xlsx` khỏi root khi kết thúc đồ án, và thống nhất DTO status Admin (khi sẵn sàng chỉnh cả FE `AdminCourses`).

---

## H. Các Thành Phần Nên Giữ Nguyên (Không Cần Refactor)

- **Kiến trúc tổng thể Layered Monolith + React SPA:** Rất phù hợp với quy mô ~27 bảng và đội ngũ hiện tại.
- **Tầng Security cốt lõi:** `SecurityConfig`, `JwtUtils`, `JwtAuthenticationFilter`, `CustomUserDetailsService`, `UserPrincipal`, `AuthServiceImpl` (RTR + Pessimistic Lock + normalized Redis keys + fail-closed Google verifier), `AppUtils` (magic bytes + URL validator).
- **Database Schema & Flyway (`V1`–`V4` + `seed-dev/V99`):** Vừa được chuẩn hóa sạch sẽ, không cần tách bảng hay đổi mô hình dữ liệu.
- **Các module ổn định sạch sẽ:** `CategoryController`/`CategoryServiceImpl`, `FavoriteServiceImpl`/`WishlistServiceImpl` (chỉ thay hàm mapping Course chung), `NotificationController`/`NotificationServiceImpl`, `CloudinaryServiceImpl`, `EmailServiceImpl`, `OrderServiceImpl` (chỉ batch `orderItems`), `ApiResponse`/`PageResponse`, `urlUtils.ts`, `AuthContext.tsx` và bộ UI kit `components/common/UI/*`.

---

## I. So Sánh 2 Phương Án & Kết Luận Trực Tiếp

### So sánh phương án nâng cấp

| Tiêu chí | Phương án A — Minimal Refactoring | Phương án B — Structural Improvement *(Khuyến nghị từng bước)* |
| --- | --- | --- |
| **Phạm vi** | Chỉ sửa P0 (`AdminServiceImpl.addUserRole` + chạy live MySQL Flyway + sửa `_retry` trong `axiosInstance` + vá `ProgressController` & DTO validation) | Bao gồm toàn bộ Phương án A + gom `CourseMapper` chung, xóa Entity leak ở 4 Controller, dùng `record` cho DTO vừa/nhỏ, gom FE types/services, tách `LearningPage` + `React.lazy()` |
| **Ưu điểm** | Thời gian cực nhanh (1–2 giờ), gần như `0%` rủi ro gãy API/UI, giữ nguyên toàn bộ cấu trúc | Triệt tiêu 6 chỗ duplicate code, diệt N+1 queries, tránh `LazyInitializationException`, giảm bundle FE < 500 kB, dễ mở rộng module mới |
| **Nhược điểm** | Vẫn giữ 6 bản copy `mapToCourseResponse`, Entity leak ở 4 Controller, và God Component 1,857 dòng ở FE | Tốn ~2–3 ngày công; cần regression test kỹ Jackson/Swagger khi chuyển `record` và refactor UI |
| **Rủi ro** | Rủi ro bảo trì tăng dần nếu thêm tính năng mới | Thấp-Trung bình nếu thực hiện từng PR nhỏ theo thứ tự ưu tiên (không đổi HTTP JSON contract) |

> **Khuyến nghị:** Áp dụng **Phương án B theo lộ trình cuốn chiếu (Incremental Strangler)** — làm **P0 ngay lập tức**, sau đó thực hiện **P1 theo từng module** mà **không đổi API JSON contract** của Frontend.

### Trả lời trực tiếp 8 câu hỏi trọng tâm

1. **Kiến trúc hiện tại có phù hợp không?** **Có.** Layered Monolith + React SPA rất phù hợp với bài toán LMS ~27 bảng; vấn đề nằm ở ranh giới thực thi (4 service trả `@Entity`, lặp mapper, 19 page FE gọi thẳng `axiosInstance`) chứ không phải sai kiến trúc tổng thể.
2. **Có cần thay đổi cấu trúc thư mục không?** **Backend: gần như không** (chỉ cần thêm 1 package `mapper/` nhỏ). **Frontend: có ở mức nội bộ `src/`** (bổ sung `types/`, hoàn thiện `services/`, tách `components/learning/` và `components/course/` khỏi 2 file page > 1,100 dòng).
3. **Code cũ nào thực sự cần refactor?**
   - `AdminServiceImpl.addUserRole` (`P0` role-check & auto-create role)
   - `CommentService`/`NoteService`/`ReviewService`/`QuizService` + 4 Controller tương ứng đang trả/map `@Entity` ngoài Transaction
   - 6 hàm `mapToCourseResponse` trùng lặp + N+1 `lessonRepository`/`orderItemRepository`/`countByCourseId`
   - `LearningPage.tsx` (1,857 L), `InstructorLessonManagementPage.tsx` (1,116 L), `CourseDetail.tsx` (1,118 L), `AdminCourses.tsx` (970 L)
4. **Có nên sử dụng DTO không?** **Bắt buộc tiếp tục dùng DTO hoàn toàn** và khắc phục 100% 4 chỗ đang trả `@Entity` từ Service ra Controller + thay `Map<String, String>` ở `ProgressController` bằng DTO tường minh.
5. **Có nên sử dụng `record` nếu Backend là Java không?** **Nên dùng có chọn lọc** (~70% DTO: các Request DTO validation phẳng và Response/Summary DTO bất biến <= 10 fields kèm `static from(...)`). **Không nên ép sang `record`** với `CourseResponse` (25 fields được set từng phần) hoặc DTO dùng flag boolean `@JsonProperty("is...")` phức tạp khi chưa có test JSON contract bảo vệ.
6. **Có cần Mapper riêng không?** **Không cần MapStruct**, chỉ cần **1 Spring Bean `CourseMapper`** (xử lý `CourseEntity` + batch count `totalStudents`) và dùng **`static from(Entity)`** trực tiếp trên các DTO đơn giản (`NoteResponse`, `ReviewResponse`, `CommentResponse`, `QuizAttemptResponse`, `InstructorProfileResponse`).
7. **Những thay đổi nào có giá trị thực tế nhất?**
   1) Sửa bug role check `AdminServiceImpl.addUserRole` (`P0`) + verify live MySQL 8 Flyway (`P0`);
   2) Diệt Entity leak ở 4 Controller + gom `CourseMapper` chung + batch query diệt N+1 (`P1`);
   3) Đồng bộ FE `services/` + `types/` + tách `LearningPage` với `React.lazy()` (`P1`/`P2`).
8. **Nên thực hiện theo thứ tự nào?**
   - **Bước 1 (Ngay — P0):** Vá `AdminServiceImpl.addUserRole` + chạy Docker xác minh Flyway `V1`–`V4` & `V99` + `ddl-auto: validate` trên MySQL 8.
   - **Bước 2 (Backend P1 — giữ nguyên JSON contract):** Thêm `ProgressUpdateRequest`, đóng gói DTO cho 4 Service đang trả `@Entity`, tạo `CourseMapper` + batch queries diệt N+1.
   - **Bước 3 (Backend DTO Record — P2):** Tách `AuthResult`, chuyển các Request/Response DTO nhỏ sang Java `record` + `from()` kèm test MockMvc serialize/deserialize.
   - **Bước 4 (Frontend Clean — P1/P2):** Sửa `_retry` ở `axiosInstance.ts`, đồng bộ `src/types/` & `src/services/`, tách subcomponent & bật `React.lazy()`.

---

**Trạng thái:** Báo cáo kiểm toán đã hoàn tất tại `docs/PROJECT_ARCHITECTURE_AUDIT.md`. **Chưa có bất kỳ file code/config/SQL/test nào bị chỉnh sửa.** Đang chờ bạn duyệt phương án (**A** hoặc **B** và thứ tự bước) trước khi triển khai.
