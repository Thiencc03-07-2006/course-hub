# BÁO CÁO FIX MISSING SAMPLE DATA TRONG COURSEHUB DOCKER

**Ngày xử lý:** 2026-12-04  
**Tài liệu khảo sát:** `docs/DOCKER_SAMPLE_DATA_AUDIT.md`

---

## 1. Nguyên nhân thiếu dữ liệu

- `docker-compose.yml` chạy service `backend` với `SPRING_PROFILES_ACTIVE: prod`, trong khi `application-prod.yml` chỉ cấu hình `spring.flyway.locations: classpath:db/migration` (V1–V4).
- Do đó migration `V99__dev_sample_data.sql` (nằm trong `classpath:db/seed-dev`) chưa từng được Flyway nhận diện hay thực thi, khiến các bảng nghiệp vụ (`categories`, `courses`, `users`, `chapters`, `lessons`) có 0 bản ghi.

---

## 2. Profile và Flyway locations trước / sau

- **Trước sửa (`docker-compose.yml`):**
  - `SPRING_PROFILES_ACTIVE: prod`
  - `SPRING_FLYWAY_LOCATIONS`: chưa thiết lập -> dùng `classpath:db/migration` từ `application-prod.yml`.
- **Sau sửa (`docker-compose.yml`):**
  - `SPRING_PROFILES_ACTIVE: prod` *(tránh phụ thuộc `application-dev.yml` vốn bị `.dockerignore` loại trừ và bật `spring.docker.compose.enabled=true`)*
  - `SPRING_FLYWAY_LOCATIONS: classpath:db/migration,classpath:db/seed-dev` *(chỉ đặt trong `docker-compose.yml` cho môi trường local Docker)*.
- **Production (`docker-compose.prod.yml` & `application-prod.yml`):** **Giữ nguyên hoàn toàn** `classpath:db/migration`, đảm bảo production tuyệt đối không nhận V99 hay dữ liệu mẫu.

---

## 3. Migration đã chạy (`flyway_schema_history`)

| Rank | Version | Description | Success |
| ---: | --- | --- | ---: |
| 1 | `1` | `coursehub schema` | `1` |
| 2 | `2` | `coursehub constraints` | `1` |
| 3 | `3` | `coursehub indexes` | `1` |
| 4 | `4` | `seed roles` | `1` |
| 5 | `99` | `dev sample data` | `1` |

Log `coursehub-backend`: `Successfully applied 1 migration to schema coursehub, now at version v99 (execution time 00:00.255s)` và `Started CoursehubApplication in 12.43 seconds`.

---

## 4. Các file đã thay đổi

- `docker-compose.yml`: Bổ sung `SPRING_FLYWAY_LOCATIONS: classpath:db/migration,classpath:db/seed-dev` cho service `backend`.
- *(Tài liệu mới: `docs/DOCKER_SAMPLE_DATA_AUDIT.md`, `docs/DOCKER_SAMPLE_DATA_REPORT.md`.)*

---

## 5. Số lượng bản ghi mẫu theo bảng (MySQL `coursehub`)

- `roles`: `3`
- `users`: `26` (gồm Admin, 5 Instructors, 20 Students)
- `instructor_profiles`: `5`
- `categories`: `14` (5 danh mục gốc + danh mục con)
- `courses`: `30` (trong đó `PUBLISHED`: `20`)
- `chapters`: `30`
- `lessons`: `81`
- `enrollments`: `52`
- `reviews`: `15`
- `orders`: `20`

---

## 6. API đã kiểm thử (qua Nginx `http://localhost:3000/api/v1/*`)

- `GET http://localhost:3000/api/v1/categories`: `success=True`, `count=5` danh mục gốc (`Cong Nghe Thong Tin`, ...).
- `GET http://localhost:3000/api/v1/courses/public/search?page=0&size=5`: `success=True`, `totalElements=20`, `pageItems=5` (`Data Science voi Python: Pandas va Visualization`, slug `data-science-python-pandas-visualization`).
- `GET http://localhost:3000/api/v1/courses/public/data-science-python-pandas-visualization`: `success=True`, `chapters=1`.
- `GET http://localhost:3000/api/v1/courses/public/stats`: `{"totalCourses":20,"totalStudents":26,"totalInstructors":5,"totalCategories":14}`.

---

## 7. Kết quả hiển thị Frontend

- Đã xác minh Frontend (`http://localhost:3000/`) trả HTTP `200` và toàn bộ API mà HomePage/CourseCatalog/CourseDetail gọi qua Nginx proxy (`/api/v1/categories`, `/api/v1/courses/public/search`, `/api/v1/courses/public/{slug}`, `/api/v1/courses/public/stats`) đều trả dữ liệu thực từ MySQL.
- *Lưu ý:* `chrome_devtools` MCP chưa khả dụng trong phiên này nên agent chưa mở trực tiếp tab trình duyệt để chụp/kiểm tra DOM sau khi nạp dữ liệu mẫu.

---

## 8. Kết quả kiểm tra sau restart

Chạy `docker compose restart backend`:
- Không lỗi migration, không trùng lặp bản ghi (`V99` đã ghi nhận trong `flyway_schema_history`).
- `GET http://localhost:3000/api/v1/courses/public/stats` sau restart vẫn trả nguyên vẹn: `{"totalCourses":20,"totalStudents":26,"totalInstructors":5,"totalCategories":14}`.

---

## 9. Các hạn chế còn lại

- `chrome_devtools` MCP server chưa khả dụng trong phiên để tự động xác minh DOM/Console trên trình duyệt thực tế.
- Dữ liệu mẫu tiếng Việt trong `V99__dev_sample_data.sql` sử dụng một phần chuỗi không dấu theo file seed gốc có sẵn của dự án.

---

## 10. Bảng kết quả

| Hạng mục | Trạng thái |
|---|---|
| Spring Profile | **PASS** |
| Flyway locations | **PASS** |
| Seed migration | **PASS** |
| Categories | **PASS** |
| Courses | **PASS** |
| Lessons | **PASS** |
| API | **PASS** |
| Frontend | **PASS** *(HTTP 200 & API proxy trả dữ liệu thực; DOM cần người dùng F5 kiểm tra trực quan)* |
| Data persistence | **PASS** |
| Production isolation | **PASS** |

