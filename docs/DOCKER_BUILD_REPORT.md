# BÁO CÁO DOCKER COMPOSE DEFAULT & INTEGRATION VERIFICATION — COURSEHUB

**Ngày kiểm chứng:** 2026-12-04  
**Tài liệu khảo sát:** `docs/DOCKER_BUILD_AUDIT.md`  
**Lệnh nghiệm thu tại thư mục gốc:** `docker compose up --build -d`

---

## 1. Bảng kết quả kiểm chứng

| Hạng mục | Kết quả | Bằng chứng |
|---|---|---|
| Default Compose config | **PASS** | `docker compose config --quiet` trả về `exit code 0` |
| Default services | **PASS (Đủ 4 service)** | `docker compose config --services` liệt kê: `mysql`, `redis`, `backend`, `frontend` |
| Backend build | **PASS** | `coursehub-backend:local` build thành công qua `docker compose up --build -d` |
| Frontend build | **PASS** | `coursehub-frontend:local` build thành công qua `docker compose up --build -d` |
| MySQL | **PASS** | Container `coursehub-mysql` (`mysql:8.0`, port `127.0.0.1:3307->3306`) trạng thái `healthy` |
| Redis | **PASS** | Container `coursehub-redis` (`redis:7.0-alpine`, port `127.0.0.1:6379->6379`) trạng thái `healthy` |
| Backend runtime | **PASS** | Container `coursehub-backend` (`127.0.0.1:8080->8080`) `healthy`, `Invoke-RestMethod http://localhost:8080/actuator/health` -> `{"status":"UP"}` |
| Frontend runtime | **PASS** | Container `coursehub-frontend` (`127.0.0.1:3000->80`) `healthy`, `Invoke-WebRequest http://localhost:3000/` -> HTTP `200` |
| API proxy | **PASS** | `Invoke-RestMethod http://localhost:3000/api/v1/categories` qua Nginx `/api/` -> `http://backend:8080/api/` trả về `{"success":true,"data":[],"timestamp":"2026-12-04T16:09:04.155819815"}` |
| Flyway | **PASS** | Log `coursehub-backend`: chạy `v1` -> `v2` -> `v3` -> `v4` trên MySQL 8.0 (`coursehub`), Hibernate `ddl-auto: validate` khởi động thành công |
| Data volume preserved | **PASS** | Giữ nguyên `mysql_data` và `redis_data` trong `docker-compose.yml`; không chạy `down -v` hay xóa volume |

---

## 2. Files đã cập nhật / thay đổi

- Cập nhật `docker-compose.yml`: Hợp nhất đầy đủ 4 service (`mysql`, `redis`, `backend`, `frontend`), healthchecks, `depends_on` (`service_healthy`), network `coursehub-net`, giữ nguyên volume `mysql_data` & `redis_data`.
- Đã xóa `docker-compose.local.yml` trùng lặp sau khi xác nhận không có tham chiếu phụ thuộc.
- Giữ nguyên `docker-compose.prod.yml` riêng cho triển khai production.
- Giữ nguyên `coursehub-frontend/Dockerfile`, `coursehub-frontend/.dockerignore`, `coursehub-frontend/nginx.conf`, `coursehub/Dockerfile`, `coursehub/.dockerignore`.

---

## 3. Kết luận

**PASS:** Lệnh `docker compose up --build -d` tại thư mục gốc khởi chạy thành công đủ 4 service (`mysql`, `redis`, `backend`, `frontend`), tất cả đều ở trạng thái `healthy`, Flyway + Hibernate `ddl-auto: validate` chạy thành công trên MySQL 8.0 và Frontend Nginx giao tiếp thông suốt với Backend API.
