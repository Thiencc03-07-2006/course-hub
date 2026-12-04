# CourseHub — Báo Cáo Sẵn Sàng Trước Triển Khai (Pre-Deploy Fix Report)

> **Trạng thái cuối cùng:** **`READY FOR CLOUD VALIDATION`**
> Hệ thống **đã hoàn tất khắc phục các lỗi P0/P1/P2**, pass sạch bộ test tự động, đóng gói JAR và production frontend bundle. Hệ thống **CHƯA triển khai live lên Vercel / Cloud VPS** (chưa có tài khoản dịch vụ ngoài và Docker daemon trên máy hiện đang tắt).

---

## 1. Bảng So Sánh Trước Và Sau Khi Sửa Lỗi Pre-Deploy

| Hạng mục | Trước Audit (`FINAL_PRE_DEPLOY_AUDIT`) | Sau Sửa Lỗi (Verified Build Hiện Tại) |
| --- | --- | --- |
| **Google Login (`aud` & `iss`)** | Mở cửa khi `GOOGLE_CLIENT_ID` rỗng, placeholder `YOUR_GOOGLE_CLIENT_ID` | Fail-closed (`403 AUTH_GOOGLE_DISABLED`) nếu chưa cấu hình Client ID; verify `aud`, `iss`, `exp`, `email_verified`; `Login.tsx` hiển thị nút Google khi có `VITE_GOOGLE_CLIENT_ID` |
| **Mock Payment Production** | `POST /orders/{id}/complete` mở toàn cục; JS bundle chứa modal giả lập & `MOCK-TX-` | BE khóa sau `app.payment.mock-enabled` (`false` ở default & `prod`, `true` ở `dev`); JS bundle quét được `0` chuỗi `MOCK-TX-` |
| **Admin Delete Course & Flyway** | Trùng endpoint ở `AdminController` vs `AdminCourseController`; ghi `"DELETE"` vi phạm check constraint `V2` | Đã xóa route trùng khỏi `AdminController`; tạo [`V5__update_approval_history_action_check.sql`](../../coursehub/src/main/resources/db/migration/V5__update_approval_history_action_check.sql) cho phép `'DELETE'`, `'UNBLOCK'` |
| **Docker & Healthcheck** | `docker-compose.yml` hardcode `-p12345678`; `application-prod.yml` bật mail healthcheck (nguy cơ 503 restart-loop) | Healthcheck MySQL dùng `$$MYSQL_ROOT_PASSWORD`; `prod` tắt `management.health.mail.enabled`, thêm SMTP timeout `5000 ms`, bắt buộc `MAIL_*` trong `docker-compose.prod.yml` |
| **Access Control & Auth Security** | Lộ `GET /lessons/*/comments`, IDOR `quiz/config`, bypass lockout hoa/thường email Redis | Khóa quyền chặt `comments` và `quiz/config` theo ownership/enrollment; chuẩn hóa email lowercase cho Redis keys + TTL; thêm kiểm tra `Origin`/`Referer` cookie auth |
| **XSS / URL / Upload / Error Handling** | Không validate scheme URL (`javascript:`), `file.getBytes()` 100MB vào heap, thiếu handler UUID 400 | `AppUtils.isSafeHttpUrl` + FE `urlUtils.ts` (`noopener,noreferrer` + YT/Vimeo embed); temp-file streaming Cloudinary; chuẩn hóa 400/404 trong `GlobalExceptionHandler` |
| **Đồng bộ biến môi trường & Docs** | Lệch `SERVER_PORT`/`PORT`, `JWT_*_EXPIRATION*`, placeholder cũ | Thống nhất fallback YAML & đồng bộ toàn bộ `.env.example`, `VERCEL_SETUP.md`, `BACKEND_CLOUD_SETUP.md`, `DATABASE_SETUP.md`, `PRODUCTION_ENV.md`, `PRODUCTION_CHECKLIST.md` |

---

## 2. Bằng Chứng Build & Kiểm Thử (Thực Thi Sau Lần Sửa Code Cuối)

1. **Backend Test + Package (`./gradlew.bat test bootJar --no-daemon --rerun-tasks`):**
   - Trạng thái: **`BUILD SUCCESSFUL in 1m 14s`** (`exit code 0`)
   - Tổng hợp JUnit XML (`coursehub/build/test-results/test/TEST-*.xml`): **`26 suites, 150 tests, 0 failures, 0 errors, 0 skipped`**
   - File JAR đóng gói: `coursehub/build/libs/coursehub-0.0.1-SNAPSHOT.jar` (`112,214,949 bytes`)
   - Bộ test HTTP bảo mật bật full Spring Security filter (`SecurityFilterChainTest`): `8/8 PASS`
   - Bộ test unit hồi quy bảo mật (`SecurityRemediationRegressionTest`): `10/10 PASS`
2. **Frontend Lint & Production Build:**
   - `npm run lint` (`oxlint`): **`Found 79 warnings and 0 errors`** trên `66 files` (`exit code 0`)
   - `npm run build` (`tsc -b && vite build`): **`built in 47.94s`** (`exit code 0`), sinh:
     - `coursehub-frontend/dist/index.html` (`0.48 kB`)
     - `coursehub-frontend/dist/assets/index-RSAllw3-.css` (`3.76 kB`)
     - `coursehub-frontend/dist/assets/index-BvuqshJu.js` (`1,605.39 kB | gzip: 487.32 kB`)
   - Bundle audit (`Select-String` trên `dist/assets/*.js`): `MOCK-TX` (`0`), `localhost:8080` (`0`), `localhost:5173` (`0`), `127.0.0.1` (`0`), `joeschmoe` (`0`).
3. **Docker Compose & Env Config Validation:**
   - `docker compose config --quiet` -> **`exit code 0`**
   - `docker compose -f docker-compose.prod.yml config --quiet` (truyền đầy đủ biến bắt buộc) -> **`exit code 0`**
   - Quét cấu hình tìm giá trị nhạy cảm / placeholder cũ (`12345678`, `YOUR_GOOGLE_CLIENT_ID`): **`0 matches`**.

---

## 3. Tài Liệu Kiến Trúc, Thiết Kế & Triển Khai Đã Cập Nhật

- Kiến trúc & Bảo mật:
  - [`ARCHITECTURE_SECURITY_AUDIT.md`](../security/ARCHITECTURE_SECURITY_AUDIT.md) — Phase 0 Read-Only Audit & Master Matrix
  - [`SECURITY_REMEDIATION_REPORT.md`](../security/SECURITY_REMEDIATION_REPORT.md) — Chi tiết khắc phục & kiểm thử bảo mật
  - [`ARCHITECTURE_REVIEW.md`](../architecture/ARCHITECTURE_REVIEW.md) — Đánh giá kiến trúc phân lớp & technical debt
  - [`DESIGN_PRINCIPLES_REVIEW.md`](../architecture/DESIGN_PRINCIPLES_REVIEW.md) — Đối chiếu SOLID, DRY, KISS, Fail Fast, Secure by Default
- Tài liệu Triển khai (đã đồng bộ tên biến, cờ mock payment, mail healthcheck & `V5` migration):
  - [`VERCEL_SETUP.md`](./VERCEL_SETUP.md)
  - [`BACKEND_CLOUD_SETUP.md`](./BACKEND_CLOUD_SETUP.md)
  - [`DATABASE_SETUP.md`](./DATABASE_SETUP.md)
  - [`PRODUCTION_ENV.md`](./PRODUCTION_ENV.md)
  - [`PRODUCTION_CHECKLIST.md`](./PRODUCTION_CHECKLIST.md)

---

## 4. Hạng Mục Cần Xác Minh Trên Hạ Tầng Thật Trước Khi Mở Cho Người Dùng

> [!WARNING]
> **Không bỏ qua các bước dưới đây khi đưa lên môi trường cloud thật:**

1. **Docker & MySQL 8.0 + Flyway (`V1`–`V5`):**
   - Khởi động Docker hoặc Managed MySQL 8.0, kiểm tra Flyway áp dụng đủ 5 file `V1`–`V5` (xem `flyway_schema_history`).
   - Nếu là nâng cấp DB đã có từ trước, kiểm tra ràng buộc `chk_cah_action` đã được cập nhật thành công trong bảng `course_approval_history` và thử thao tác Admin xóa mềm 1 khóa học test.
2. **Redis TLS & Account Lockout:**
   - Bật `REDIS_SSL_ENABLED=true` khi dùng Upstash/Redis Cloud (`rediss://` hoặc port TLS); thử đăng nhập sai 5 lần liên tiếp bằng email lẫn chữ hoa/thường để xác nhận lockout hoạt động trên Redis thật.
3. **Domain Chung Gốc Cho Cookie `SameSite=None`:**
   - Gắn tên miền cùng gốc (ví dụ `coursehub.example.com` trỏ Vercel và `api.coursehub.example.com` trỏ Backend Cloud) để Refresh Token `HttpOnly` cookie không bị Safari ITP / trình duyệt bên thứ ba chặn khi F5.
4. **Dịch Vụ Bên Ngoài (SMTP, Cloudinary, Google OAuth, Payment Gateway):**
   - Điền App Password Gmail thật (`MAIL_USERNAME`, `MAIL_PASSWORD`) hoặc dịch vụ SMTP production, test đăng ký nhận OTP.
   - Cấu hình `GOOGLE_CLIENT_ID` và `VITE_GOOGLE_CLIENT_ID` nếu bật Google Login (Authorized JavaScript Origins phải khớp URL Vercel/Domain).
   - Vì mock payment mặc định bị khóa trên production (`APP_PAYMENT_MOCK_ENABLED=false`), chỉ mở đăng ký miễn phí trước hoặc tích hợp cổng thanh toán thật (VNPay/PayOS/Stripe có webhook signature verification) trước khi bật bán khóa học trả phí.
5. **Thay Mật Khẩu Admin Khởi Tạo:**
   - Sau lần boot đầu tiên tạo tài khoản admin qua `ADMIN_BOOTSTRAP_EMAIL` / `ADMIN_BOOTSTRAP_PASSWORD`, tiến hành đổi mật khẩu quản trị ngay trên hệ thống.

