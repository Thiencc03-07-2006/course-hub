# DOCKER BUILD AUDIT — COURSEHUB

**Ngày cập nhật:** 2026-12-04  
**Phạm vi:** `docker-compose.yml`, `docker-compose.prod.yml`, `coursehub/Dockerfile`, `coursehub-frontend/Dockerfile`, `.dockerignore`, `coursehub-frontend/nginx.conf`, `.env.example`

---

## 1. Kết quả khảo sát Phase 0 (Default Compose trước & sau khi hợp nhất)

- **Trước khi sửa:** `docker-compose.yml` mặc định chỉ khai báo `mysql` và `redis` (2 service), còn `backend` và `frontend` từng tách ở `docker-compose.local.yml`. Vì vậy chạy `docker compose up --build -d` tại thư mục gốc không build/start Backend và Frontend.
- **Sau khi hợp nhất (Phương án A):**
  - `docker-compose.yml` là entrypoint mặc định duy nhất cho local full-stack, khai báo đủ 4 service: `mysql`, `redis`, `backend`, `frontend` trên network `coursehub-net`.
  - Giữ nguyên volume `mysql_data` và `redis_data`, giữ nguyên host port `3307` (không chiếm cổng MySQL local `3306`), `6379`, `8080`, `3000`.
  - Đã xóa `docker-compose.local.yml` trùng lặp sau khi xác nhận không có file nào tham chiếu tới nó.
  - Giữ nguyên `docker-compose.prod.yml` riêng cho triển khai VPS production (không đưa cấu hình dev/mock vào production).

---

## 2. Cấu hình kết nối & Biến môi trường

- **Backend (`coursehub-backend:local`):**
  - Build từ `./coursehub/Dockerfile` (multi-stage `eclipse-temurin:21-jdk-alpine` -> `eclipse-temurin:21-jre-alpine`, non-root `coursehub`).
  - Kết nối MySQL qua hostname service `mysql:3306` (`DB_URL=jdbc:mysql://mysql:3306/coursehub?...`) và Redis qua hostname service `redis:6379` (`REDIS_HOST=redis`) — không dùng `localhost`.
  - Healthcheck `/actuator/health`, `depends_on` `mysql` & `redis` với `condition: service_healthy`.
- **Frontend (`coursehub-frontend:local`):**
  - Build từ `./coursehub-frontend/Dockerfile` (`node:22-alpine` với `ARG VITE_API_URL=/api/v1` -> `nginx:1.27-alpine`).
  - `nginx.conf` phục vụ SPA (`try_files $uri $uri/ /index.html;`), `/healthz` cho healthcheck, và proxy `/api/` -> `http://backend:8080/api/`.
- **Biến môi trường:**
  - `.env` không được copy vào image (đã chặn bởi `.dockerignore`), không chứa secret trong frontend bundle hoặc báo cáo.
  - `MYSQL_ROOT_PASSWORD` lấy từ `.env`; các biến `JWT_SECRET`, `CLOUDINARY_*`, `MAIL_*` đọc từ `.env` kèm fallback cục bộ an toàn cho mục đích chạy thử local (production vẫn yêu cầu biến thật trong `.env` với `docker-compose.prod.yml`).
