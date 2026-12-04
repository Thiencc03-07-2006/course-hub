# FRONTEND WHITE SCREEN AUDIT (PHASE 0 & PHASE 1)

**Ngày khảo sát:** 2026-12-04  
**URL lỗi:** `http://localhost:3000/`  
**Lỗi Console:** `utils-vendor-DJDreGB_.js:3 Uncaught TypeError: e is not a function at utils-vendor-DJDreGB_.js:3:6746`

---

## 1. Bằng chứng thu thập trực tiếp từ Docker Runtime & Bundle

- **Trạng thái container (`docker compose ps`):** Cả 4 container (`coursehub-mysql`, `coursehub-redis`, `coursehub-backend`, `coursehub-frontend`) đều đang `healthy`.
- **`http://localhost:3000/` (`index.html`):** Trả HTTP `200`, tải `<script type="module" crossorigin src="/assets/index-hEQPueCm.js">` và modulepreload `utils-vendor-DJDreGB_.js`, `axiosInstance-DdbVXf83.js`, `antd-vendor-Ct5_4xsW.js`, `react-vendor-DnihWKrs.js`, ...
- **Phân tích chính xác vị trí `utils-vendor-DJDreGB_.js:3:6746`:**
  - Dòng 1 của `utils-vendor-DJDreGB_.js`:
    ```js
    import{a as e}from"./axiosInstance-DdbVXf83.js";
    ```
  - Dòng 3 tại vị trí `6746`:
    ```js
    mt=e({hasBrowserEnv:()=>ht,hasStandardBrowserEnv:()=>_t,hasStandardBrowserWebWorkerEnv:()=>vt,navigator:()=>gt,origin:()=>yt})
    ```
  - Dòng 1 và cuối file của `axiosInstance-DdbVXf83.js`:
    ```js
    import{n as e}from"./utils-vendor-DJDreGB_.js";
    ...
    var c=(e,t)=>{...}; ... export{c as a,...};
    ```

---

## 2. Nguyên nhân gốc (Root Cause)

**Circular ES Module Chunk Dependency do `manualChunks` trong `vite.config.ts` trên Vite 8 (Rolldown):**

1. `vite.config.ts` ép `axios` và `dompurify` vào chunk `utils-vendor`, trong khi `src/api/axiosInstance.ts` (nằm ngoài `node_modules`) được Rolldown tách thành chunk `axiosInstance-*.js`.
2. Rolldown đặt runtime helper `__export` (`var c = (e, t) => ...`) vào `axiosInstance-DdbVXf83.js` và export dưới tên `a`, đồng thời `utils-vendor-DJDreGB_.js` import `{ a as e }` từ `./axiosInstance-DdbVXf83.js`, trong khi `axiosInstance-DdbVXf83.js` lại import `axios` (`{ n as e }`) từ `./utils-vendor-DJDreGB_.js`.
3. Khi trình duyệt thực thi vòng lặp phụ thuộc `axiosInstance` <-> `utils-vendor`, `utils-vendor-DJDreGB_.js` chạy trước khi `var c = ...` trong `axiosInstance-DdbVXf83.js` được gán giá trị. Biến `e` lúc này đang là `undefined` (TDZ/hoisted `var`), dẫn đến `Uncaught TypeError: e is not a function` và làm crash toàn bộ quá trình mount React (`#root` trống).

---

## 3. Phương án sửa (Phase 3)

- Điều chỉnh `manualChunks` trong `coursehub-frontend/vite.config.ts`:
  - Loại bỏ việc tách riêng `utils-vendor` (`axios`/`dompurify`) — để Rolldown tự gộp `axios` và `dompurify` cùng đồ thị phụ thuộc của chúng một cách an toàn, hoặc chỉ tách `react-vendor` (`react`, `react-dom`, `react-router-dom`, `react-router`) và `antd-vendor` (`antd`, `@ant-design`, `@rc-component`, `rc-`) sau khi kiểm tra không có circular import giữa các chunk.
  - Sau khi `npm run build`, kiểm tra trực tiếp đầu mỗi file chunk `dist/assets/*.js` để xác nhận **không còn** bất kỳ circular chunk import nào (đặc biệt là vendor chunk import ngược lại app chunk).

