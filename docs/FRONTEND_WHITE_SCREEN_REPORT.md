# BÁO CÁO DEBUG & FIX FRONTEND WHITE SCREEN — COURSEHUB DOCKER

**Ngày xử lý:** 2026-12-04  
**Tài liệu khảo sát:** `docs/FRONTEND_WHITE_SCREEN_AUDIT.md`  
**Trạng thái tổng thể:** **PARTIAL** *(Đã xác định chính xác nguyên nhân gốc, sửa `vite.config.ts`, rebuild không cache image & container `frontend` healthy, xác minh toàn bộ asset JS/CSS HTTP 200 và loại bỏ hoàn toàn vòng lặp chunk `utils-vendor` <-> `axiosInstance`; phần quan sát Console trình duyệt trực tiếp bị BLOCKED do `chrome_devtools` MCP chưa khả dụng trong phiên này và chưa cài Playwright).*

---

## 1. Nguyên nhân gốc (Root Cause)

**Circular ES Module Chunk Dependency giữa `utils-vendor` và `axiosInstance` do cấu hình `manualChunks` trong `coursehub-frontend/vite.config.ts`:**

- Cấu hình `manualChunks` trước đó tách riêng `axios` và `dompurify` vào `utils-vendor`, trong khi `src/api/axiosInstance.ts` nằm ở chunk app `axiosInstance-*.js`.
- Trên Vite 8 (Rolldown), bundler đặt runtime helper `__export` (`var c = (e, t) => ...`, export dưới tên `a`) vào `axiosInstance-DdbVXf83.js` và cho `utils-vendor-DJDreGB_.js` import `{ a as e } from "./axiosInstance-DdbVXf83.js"`, trong khi `axiosInstance-DdbVXf83.js` lại import `{ n as e } from "./utils-vendor-DJDreGB_.js"`.
- Do vòng lặp phụ thuộc giữa hai chunk ES module, `utils-vendor-DJDreGB_.js` thực thi `mt = e(...)` tại dòng `3:6746` trước khi `var c` trong `axiosInstance-DdbVXf83.js` được khởi tạo (`e === undefined`), gây `Uncaught TypeError: e is not a function` và làm React không thể mount vào `#root`.

---

## 2. Bằng chứng xác định nguyên nhân

1. `Invoke-WebRequest http://localhost:3000/assets/utils-vendor-DJDreGB_.js`:
   - Dòng 1: `import{a as e}from"./axiosInstance-DdbVXf83.js";`
   - Dòng `3:6746`: `mt=e({hasBrowserEnv:()=>ht,hasStandardBrowserEnv:()=>_t,...})`
2. `Invoke-WebRequest http://localhost:3000/assets/axiosInstance-DdbVXf83.js`:
   - Dòng 1: `import{n as e}from"./utils-vendor-DJDreGB_.js";`
   - Cuối file: `var c=(e,t)=>{...}; ... export{c as a,...};`
3. Sau khi sửa `vite.config.ts` và rebuild:
   - `axiosInstance-BJi4SshF.js` (`46.56 kB`) **không còn bất kỳ câu lệnh `import` nào** (leaf chunk).
   - `antd-vendor-DiaPphdv.js` chỉ import từ `axiosInstance-BJi4SshF.js`.
   - `react-vendor-BIvNmJ5B.js` chỉ import từ `axiosInstance-BJi4SshF.js` và `antd-vendor-DiaPphdv.js` (đồ thị DAG một chiều, không còn chu trình).

---

## 3. Các file đã sửa

- `coursehub-frontend/vite.config.ts`

*(Tài liệu mới: `docs/FRONTEND_WHITE_SCREEN_AUDIT.md`, `docs/FRONTEND_WHITE_SCREEN_REPORT.md`.)*

---

## 4. Nội dung sửa đổi

- Trong `coursehub-frontend/vite.config.ts`, loại bỏ nhánh `manualChunks` tách `axios` và `dompurify` thành `utils-vendor` riêng biệt; giữ `react-vendor` (`react`, `react-dom`, `react-router-dom`, `react-router`) và `antd-vendor` (`antd`, `@ant-design`, `@rc-component`, `rc-`).
- Kết quả: `axios` được gộp an toàn cùng `axiosInstance` (`axiosInstance-BJi4SshF.js`), triệt tiêu hoàn toàn circular chunk dependency.

---

## 5. Kết quả lint

Chạy `npm run lint` (`oxlint`) trong `coursehub-frontend/`:

```text
Found 10 warnings and 0 errors.
Finished in 99ms on 102 files with 103 rules using 12 threads.
```

- **Exit code:** `0`.

---

## 6. Kết quả TypeScript

Chạy `.\node_modules\.bin\tsc -b` trong `coursehub-frontend/`:

- **Exit code:** `0` (`0` lỗi).

---

## 7. Kết quả frontend build

Chạy `npm run build` (`tsc -b && vite build`):

- **Exit code:** `0` (`✓ 3208 modules transformed`, `✓ built in 1.81s`).
- Chunks chính: `index-BzTlPXMc.js` (`26.50 kB`), `react-vendor-BIvNmJ5B.js` (`43.16 kB`), `axiosInstance-BJi4SshF.js` (`46.56 kB`), `antd-vendor-DiaPphdv.js` (`1,208.68 kB`).

---

## 8. Kết quả Docker build

Chạy `docker compose build --no-cache frontend` và `docker compose up -d --no-deps frontend`:

- **Exit code:** `0` (`✓ built in 4.11s` trong container `node:22-alpine`, container `coursehub-frontend` recreate và `Up (healthy)`).
- MySQL, Redis, Backend không bị recreate và vẫn giữ nguyên trạng thái `healthy` cùng dữ liệu/volume hiện tại.

---

## 9. Kết quả kiểm thử runtime

- `docker compose ps`: Cả 4 container (`coursehub-mysql`, `coursehub-redis`, `coursehub-backend`, `coursehub-frontend`) đều `healthy`.
- `http://localhost:3000/`: HTTP `200`.
- Toàn bộ 8 asset JS/CSS tham chiếu trong `index.html` trả HTTP `200`:
  - `/assets/index-BzTlPXMc.js` (`26509` bytes)
  - `/assets/axiosInstance-BJi4SshF.js` (`46562` bytes)
  - `/assets/antd-vendor-DiaPphdv.js` (`1208688` bytes)
  - `/assets/authService-CdYm09UT.js` (`752` bytes)
  - `/assets/react-vendor-BIvNmJ5B.js` (`43169` bytes)
  - `/assets/AuthContext-Ye0K6LCD.js` (`2531` bytes)
  - `/assets/Avatar-DNRkO5D5.js` (`309` bytes)
  - `/assets/index-RSAllw3-.css` (`3766` bytes)
- `http://localhost:3000/api/v1/categories` (qua Nginx proxy): `{"success":true,"data":[],"timestamp":"2026-12-04T16:09:04.155819815"}` -> HTTP `200`.
- **Kiểm tra trình duyệt thực tế (`browser` subagent):** **BLOCKED** — `chrome_devtools` MCP server không khả dụng trong phiên này nên agent không thể trực tiếp mở tab Chrome để đọc Console log hay DOM sau khi sửa.

---

## 10. Những vấn đề còn tồn tại

- Cần người dùng mở (hoặc hard-refresh `Ctrl+Shift+R`) `http://localhost:3000/` trên trình duyệt để xác nhận trực quan giao diện CourseHub hiển thị bình thường và Console không còn lỗi.
- Trong `coursehub-frontend/` vẫn còn `10` cảnh báo `oxlint` có sẵn từ trước (0 errors) và chunk `antd-vendor` (`1,208.68 kB`).

