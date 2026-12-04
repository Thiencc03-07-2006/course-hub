# DOCKER SAMPLE DATA AUDIT (PHASE 0 & PHASE 1) — COURSEHUB

**Ngày khảo sát:** 2026-12-04  
**Phạm vi:** `docker-compose.yml`, `docker-compose.prod.yml`, `coursehub/src/main/resources/`, `db/seed-dev/V99__dev_sample_data.sql`, MySQL `coursehub`

---

## 1. Bằng chứng thu thập từ Database & Cấu hình

### Trạng thái `flyway_schema_history` trước khi sửa
- `1 | 1 | coursehub schema | 1`
- `2 | 2 | coursehub constraints | 1`
- `3 | 3 | coursehub indexes | 1`
- `4 | 4 | seed roles | 1`
- **V99 (`V99__dev_sample_data.sql`) chưa từng được thực thi.**

### Số lượng bản ghi trước khi sửa
- `categories = 0`, `courses = 0`, `users = 0`, `chapters = 0`, `lessons = 0`, `roles = 3`.

---

## 2. Nguyên nhân gốc (Phase 1)

1. **`docker-compose.yml` chạy `backend` với `SPRING_PROFILES_ACTIVE: prod`:**
   - Trong `application-prod.yml`, `spring.flyway.locations` chỉ đặt là `classpath:db/migration` (cố ý loại trừ `classpath:db/seed-dev` để production không nạp dữ liệu mẫu).
   - Ngoài ra `coursehub/.dockerignore` loại trừ `application-dev.yml`, nên ngay cả khi đổi sang `dev`, `application-dev.yml` cũng không có trong Docker image (và `application-dev.yml` còn bật `spring.docker.compose.enabled: true` trỏ `../docker-compose.yml` vốn chỉ dành cho chạy IDE/Gradle trên host).
2. **Tương thích `V99__dev_sample_data.sql`:**
   - File `V99__dev_sample_data.sql` có sẵn trong image (`src/main/resources/db/seed-dev/`), sử dụng `INSERT IGNORE INTO ...` trên các bảng `roles`, `users`, `user_roles`, `instructor_profiles`, `categories`, `courses`, `chapters`, `lessons`, `lesson_resources`, `quiz_configs`, `questions`, `answers`, `enrollments`, `progress`, `quiz_attempts`, `reviews`, `comments`, `notifications`, `wishlists`, `favorites`, `reports`, `course_approval_history`, `orders`, `order_items`.
   - `application.yml` đã cấu hình `spring.flyway.mixed: true` và `encoding: UTF-8`.

---

## 3. Phương án sửa (Phase 2)

- Giữ nguyên `docker-compose.prod.yml` và `application-prod.yml` (`classpath:db/migration` — đảm bảo **production tuyệt đối không nạp V99**).
- Trong `docker-compose.yml` (dành riêng cho môi trường Docker local), bổ sung biến môi trường cho service `backend`:
  ```yaml
  SPRING_FLYWAY_LOCATIONS: classpath:db/migration,classpath:db/seed-dev
  ```
- Khởi chạy lại `docker compose up -d backend` để Flyway tự động nhận diện và thực thi `V99__dev_sample_data.sql` trên nền `V1`–`V4` hiện có mà **không xóa hay reset database/volume**.

