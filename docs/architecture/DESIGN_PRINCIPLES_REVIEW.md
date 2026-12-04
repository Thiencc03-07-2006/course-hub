# CourseHub — Đánh Giá Tuân Thủ Nguyên Lý Thiết Kế (Design Principles Review)

Tài liệu đánh giá mức độ tuân thủ **SOLID** và các nguyên lý kỹ thuật phần mềm (**DRY, KISS, YAGNI, Separation of Concerns, Encapsulation, Fail Fast, Explicit over Implicit, Secure by Default, Least Privilege, Defense in Depth**) dựa trên bằng chứng mã nguồn thực tế, kèm phân loại mức độ ảnh hưởng và quyết định **Sửa ngay (Phase 1)** hay **Ghi nhận Technical Debt**.

---

## 1. Bảng Đánh Giá Tổng Quan Theo Nguyên Lý

### 1.1. Nguyên lý SOLID

| Nguyên lý | Trạng thái tổng thể | Vi phạm tiêu biểu & bằng chứng | Mức độ | Quyết định |
| --- | --- | --- | --- | --- |
| **SRP (Single Responsibility)** | Đạt ở mức trung bình khá | 1) `LearningPage.tsx` (~1,860 dòng) đảm nhiệm video/PDF player, inline quiz, notes, comments, reports; 2) `AuthServiceImpl` kiêm OTP, lockout, JWT/RTR, reset password, gọi HTTP Google tokeninfo; 3) `AdminController` từng chứa logic xóa khóa học trực tiếp | **P0** (AdminController) / **P3** (FE & Auth) | **Đã sửa** ở `AdminController` (xóa trùng) và trích `urlUtils.ts` cho FE; phần tách nhỏ `LearningPage` giữ làm Technical Debt |
| **OCP (Open/Closed)** | Khá tốt | Bộ lọc khóa học dùng JPA `Specification` (`CourseServiceImpl`, `AdminCourseServiceImpl`, `AdminServiceImpl`), dễ mở rộng tiêu chí lọc. Điểm chưa tốt: thanh toán `OrderServiceImpl` viết cứng logic mock trong `completeOrder` | **P0** (Payment) | **Đã khóa** bằng cờ `app.payment.mock-enabled` (Phase 1); khi tích hợp VNPay/PayOS nên trích interface `PaymentGatewayStrategy` |
| **LSP (Liskov Substitution)** | Tốt | Tất cả `ServiceImpl` thực thi đúng contract interface `service/*`; cây ngoại lệ `CourseHubException` (`BadRequestException`, `ForbiddenException`, `ResourceNotFoundException`) thay thế nhất quán trong `GlobalExceptionHandler` | INFO | Không có vi phạm gây lỗi |
| **ISP (Interface Segregation)** | Tốt | Các service interface (`AuthService`, `QuizService`, `NoteService`, `EnrollmentService`, `ReportService`...) tách theo từng nghiệp vụ hẹp; không có "fat interface" ép class cài đặt rỗng | INFO | Đạt |
| **DIP (Dependency Inversion)** | Tốt ở Service, yếu ở vài chỗ phụ | Service phụ thuộc abstraction `Repository` và interface `EmailService` / `CloudinaryService`. Tuy nhiên `AuthServiceImpl` tạo mới trực tiếp `HttpClient` trong method (`line 343` trước fix), và một số FE pages gọi trực tiếp `axiosInstance` thay vì service wrapper | **P2** / **P3** | **Đã chuyển** `HttpClient` thành field dùng lại trong `AuthServiceImpl`; thống nhất `services/*.ts` FE ghi nhận làm Technical Debt |

### 1.2. Các Nguyên Lý Thiết Kế & Bảo Mật Cốt Lõi Khác

| Nguyên lý | File / Class vi phạm | Bằng chứng cụ thể | Tác động thực tế | Giải pháp tối thiểu & Quyết định |
| --- | --- | --- | --- | --- |
| **DRY** | 6 Service (`CourseServiceImpl`, `AdminServiceImpl`, `EnrollmentServiceImpl`, `InstructorDashboardServiceImpl`, `FavoriteServiceImpl`, `WishlistServiceImpl`), `CourseDetail.tsx` vs `LearningPage.tsx` | 1) Hàm `mapToCourseResponse` sao chép 6 lần với sai khác nhẹ (`totalStudents`, `blockedBy`); 2) Regex parse YouTube/Vimeo và validate URL lặp lại; 3) `ReportServiceImpl` lặp đoạn auto-hide ở 2 method | Dễ quên sửa đồng bộ (điển hình: `textContent` bị quên ở `CourseServiceImpl` dù có ở `CurriculumServiceImpl`) | **Đã trích** `urlUtils.ts` (FE) & `AppUtils.isSafeHttpUrl` / `clampPage` / `clampSize` (BE) trong Phase 1; hợp nhất `CourseMapper` ghi nhận Technical Debt |
| **KISS & YAGNI** | `build.gradle` (MapStruct, iText, Apache POI), `CoursehubApplication.java` | Khai báo nhiều thư viện/dependency ít hoặc chưa dùng (MapStruct chưa tạo mapper; iText/POI không thấy controller xuất chứng chỉ/Excel hoạt động) | Tăng kích thước build JAR & diện tích bề mặt phụ thuộc (Supply Chain A03:2025) | **Ghi nhận Technical Debt:** Chỉ gỡ khi xác nhận không thuộc phạm vi SRS mở rộng của nhóm |
| **Separation of Concerns** | `CommentController`, `ReviewController`, `NoteController`, `AdminController` | Service trả Entity JPA (`CommentEntity`, `ReviewEntity`, `NoteEntity`) để Controller tự map; `AdminController` từng gọi `CourseRepository` trực tiếp | Rủi ro `LazyInitializationException` với `open-in-view=false`; trộn tầng dữ liệu và tầng Web | **Đã sửa** ở `AdminController` (Phase 1); mapping Entity ở 3 controller kia ghi nhận Technical Debt |
| **Fail Fast** | `AuthServiceImpl.googleLogin`, `docker-compose.prod.yml`, `ProgressController` | 1) `googleLogin` chỉ kiểm `aud` nếu `GOOGLE_CLIENT_ID` khác rỗng -> bỏ qua im lặng khi rỗng; 2) `docker-compose.prod.yml` không bắt buộc `MAIL_*`; 3) `ProgressController` để NPE nổ thành 500 | Lỗ hổng bypass nghiêm trọng ở prod; container crash muộn hoặc `/actuator/health` báo 503 khó chẩn đoán | **Đã sửa toàn bộ ở Phase 1** |
| **Secure by Default** | `AuthServiceImpl`, `OrderServiceImpl`, `application-prod.yml`, `SecurityConfig` | 1) `OrderServiceImpl.completeOrder` mặc định mở thanh toán giả lập trên mọi profile; 2) `SecurityConfig` mở public `/lessons/*/comments`; 3) `AuthServiceImpl` không normalize lowercase email vào Redis | Người dùng mua khóa học trả phí 0đ; lộ Q&A nội bộ; bypass brute-force lockout & OTP limit | **Đã sửa toàn bộ ở Phase 1** (`app.payment.mock-enabled: false` mặc định & `prod`, giữ `true` ở `dev`) |
| **Explicit over Implicit** | `application.yml` vs `application-prod.yml`, `.env.example`, `CommentReportController` | 1) Hai file config đặt tên biến khác nhau (`JWT_ACCESS_EXPIRATION` vs `JWT_ACCESS_EXPIRATION_MS`, `SERVER_PORT` vs `PORT`); 2) `NotificationController` & `UserController.changePassword` dựa ngầm vào `SecurityConfig` | Triển khai theo `.env.example` khiến TTL JWT không có hiệu lực ở `prod`; khó rà soát quyền trên Controller | **Đã đồng bộ** biến môi trường hỗ trợ fallback rõ ràng và bổ sung `@PreAuthorize` tường minh ở Phase 1 |
| **Least Privilege & Defense in Depth** | `QuizController` / `QuizServiceImpl`, `CommentServiceImpl`, `LearningPage` & DTO URL | 1) `getConfig` thiếu kiểm tra quyền sở hữu / enrollment; 2) `CourseDetail` & `LearningPage` mở URL chưa lọc scheme `javascript:` và thiếu `noopener,noreferrer`; 3) `AdminServiceImpl.updateUserStatus` không chặn khóa tài khoản `ROLE_ADMIN` | IDOR đọc cấu hình quiz, Stored XSS nếu URL chứa `javascript:`, hoặc admin khóa nhầm tài khoản admin | **Đã sửa toàn bộ ở Phase 1** |
| **Composition over Inheritance** | Toàn bộ hệ thống | Backend dùng DI composition (tiêm interface Repository/Service), Frontend dùng React Hook & wrapper UI component (`Card`, `Button`, `Loading`) | Không có cây kế thừa sâu cứng nhắc | **Đạt tốt** |
| **Encapsulation** | Entities (`UserEntity`, `CourseEntity`) | `CourseEntity.isOwnedBy(UUID)`, `CourseEntity.isEditable()`, `UserEntity.hasRole(String)`, `UserEntity.isActive()` đóng gói rule trạng thái bên trong Entity | Giảm lặp điều kiện kiểm tra quyền sở hữu ở Service | **Tốt** (đã tận dụng đồng nhất hơn trong `QuizServiceImpl` / `CommentServiceImpl`) |

---

## 2. Kết Luận Về Technical Debt So Với Refactor Ngay

- **Đã sửa ngay (Phase 1):** Tất cả vi phạm gắn với **Fail Fast, Secure by Default, Least Privilege, Defense in Depth, Explicit over Implicit** và các điểm trùng lặp gây lỗi thực tế (`P0/P1` và `P2` an toàn cao).
- **Ghi nhận Technical Debt (chưa refactor ngay để tránh rủi ro regression & giữ KISS/YAGNI):**
  1. Hợp nhất `mapToCourseResponse` vào một Mapper duy nhất + xử lý N+1 `enrollmentCount`.
  2. Chuyển Entity->DTO mapping ra khỏi `CommentController`, `ReviewController`, `NoteController`.
  3. Chia nhỏ `LearningPage.tsx` và áp dụng `React.lazy()` code splitting.
  4. Chuẩn hóa mọi FE page dùng `src/services/*` thay vì gọi `axiosInstance` trực tiếp rải rác.

