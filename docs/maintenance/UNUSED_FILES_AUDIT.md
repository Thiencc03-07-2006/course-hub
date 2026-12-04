# CourseHub — Báo Cáo Kiểm Toán File Dư Thừa & Làm Sạch Dự Án (Unused Files & Cleanup Audit)

> [!IMPORTANT]
> **Chế độ Read-Only Audit (Phase 0–6):** Báo cáo này được thực hiện hoàn toàn ở chế độ **chỉ đọc**. **Không có bất kỳ file hoặc thư mục nào bị xóa, sửa, đổi tên hay di chuyển** trong source code, cấu hình, SQL hay tài liệu hiện có. Mọi đánh giá dựa trên việc đối chiếu trực tiếp toàn bộ cây thư mục, import tĩnh/động, annotation Spring Boot, cấu hình Gradle/npm, Flyway, Docker Compose, CI/CD và tài liệu liên quan. Không gán nhãn `SAFE_TO_DELETE` khi chưa thực hiện xóa thử có kiểm soát.

---

## 1. Tổng Quan Khảo Sát (Phase 0 & Phase 1)

### 1.1. Thống kê tổng hợp toàn repository

Tổng số file hiện hữu trên ổ đĩa tại thời điểm khảo sát: **26,640 files**, gồm **372 files mã nguồn/cấu hình/tài liệu** và **26,268 files sinh tự động/cache**.

| Nhóm phân loại | Số lượng | Tỷ lệ (trên 372 file nguồn) | Ghi chú |
| --- | ---: | ---: | --- |
| **File cần giữ (`KEEP`)** | **350** | 94.1% | Bao gồm 254 BE, 77 FE, 7 root runtime/infra, 1 CI/CD, 11 docs active |
| **Có khả năng thừa (`POSSIBLE_DELETE`)** | **6** | 1.6% | 1 DTO Java + 5 assets/CSS mẫu `create-vite` không có bất kỳ tham chiếu nào |
| **Trùng lặp tiềm năng (`DUPLICATE_CANDIDATE`)** | **5** | 1.3% | 4 file SQL ở `database/` (đã chuyển sang Flyway) + `application.properties` |
| **Cần xem xét (`REVIEW`)** | **3** | 0.8% | `UI/Modal.tsx`, `coursehub-frontend/README.md`, `DEPLOYMENT_GUIDE.md` |
| **Nên lưu trữ (`ARCHIVE_CANDIDATE`)** | **4** | 1.1% | `CourseHub_Final_SRS.docx` + 3 báo cáo snapshot giai đoạn trước |
| **Cần xác minh thủ công (`NEEDS_MANUAL_VERIFICATION`)** | **3** | 0.8% | 3 file `.docx`/`.xlsx` mẫu ở root (có thể dùng nộp đồ án/môn học) |
| **File cấu hình IDE tại nguồn (`GENERATED`)** | **1** | 0.3% | `.vscode/settings.json` (70 bytes, đã được `.gitignore` loại trừ) |
| **Tổng file phi-build (Non-generated)** | **372** | **100%** | — |
| **Thư mục sinh tự động/Cache (`GENERATED`)** | **26,268** | — | `node_modules` (25,549), `coursehub/build` (699), `coursehub/.gradle` (15), `coursehub-frontend/dist` (5) |

### 1.2. Phân bổ theo khu vực repository (372 file non-generated)

- **Backend (`coursehub/` — 256 files):** 10 files cấu hình/Gradle wrapper, 210 Java main files, 10 main resources (`application*.yml`, `application.properties`, Flyway `V1`–`V5` + `seed-dev/V99`), 25 Java test files, 1 test resource (`src/test/resources/application.yml`).
- **Frontend (`coursehub-frontend/` — 84 files):** 12 files cấu hình/package tại root FE, 2 files trong `public/` (`favicon.svg`, `icons.svg`), 70 files trong `src/`.
- **Database rời (`database/` — 4 files):** `01_schema.sql`, `02_constraints.sql`, `03_indexes.sql`, `04_sample_data.sql`.
- **Tài liệu (`docs/` — 15 files):** `architecture/` (2), `deployment/` (11), `security/` (2).
- **Root, CI/CD & IDE (13 files):** 11 files ở thư mục gốc, 1 workflow `.github/workflows/ci-cd.yml`, 1 `.vscode/settings.json`.

### 1.3. Hiện trạng `.gitignore` và Git repository

- Tại thời điểm quét, thư mục gốc **không có thư mục `.git`** (`HAS_DOT_GIT=False`), nên không kiểm tra được Git index (`git ls-files`) để khẳng định lịch sử commit cũ.
- Tuy nhiên [`.gitignore`](../../.gitignore) gốc đã bao phủ đúng toàn bộ thư mục/file nhạy cảm và file sinh tự động: `.env`, `.env.*` (ngoại trừ `!.env.example`), `node_modules/`, `coursehub-frontend/dist/`, `coursehub/.gradle/`, `coursehub/build/`, `*.log` (`backend.log` / `frontend.log` do `start.sh` tạo), `.idea/`, `.vscode/`. Lưu ý: [`coursehub-frontend/.gitignore`](../../coursehub-frontend/.gitignore) chưa liệt kê `.env`, nên luôn giữ [`.gitignore`](../../.gitignore) ở root để bảo vệ [`coursehub-frontend`](../../coursehub-frontend) nếu triển khai tách repo.

---

## 2. Danh Sách File Đề Xuất Xem Xét (Phase 1–3)

| STT | File/Folder | Module | Category | Evidence | Usage Status | Risk If Deleted | Recommendation |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 1 | `coursehub/src/main/java/com/coursehub/dto/request/CourseFilterRequestDTO.java` | Backend (DTO) | B. Khả năng thừa | 387 bytes; 0 tham chiếu trong `src/main` và `src/test`; `CourseController.searchCourses` dùng `@RequestParam` rời | Không sử dụng | Rất thấp (chỉ cần verify compile `gradlew test`) | `POSSIBLE_DELETE` |
| 2 | `coursehub-frontend/src/App.css` | Frontend (CSS) | B. Khả năng thừa | 3,075 bytes; CSS starter mẫu của Vite (`.counter`, `.hero`, `#center`, `#docs`); 0 import trong `src/` | Không sử dụng | Rất thấp | `POSSIBLE_DELETE` |
| 3 | `coursehub-frontend/src/assets/hero.png` | Frontend (Assets) | B. Khả năng thừa | 13,057 bytes; ảnh hero mẫu `create-vite`; 0 tham chiếu trong `src/`, CSS, HTML | Không sử dụng | Rất thấp | `POSSIBLE_DELETE` |
| 4 | `coursehub-frontend/src/assets/react.svg` | Frontend (Assets) | B. Khả năng thừa | 4,126 bytes; logo React starter mẫu Vite; 0 tham chiếu | Không sử dụng | Rất thấp | `POSSIBLE_DELETE` |
| 5 | `coursehub-frontend/src/assets/vite.svg` | Frontend (Assets) | B. Khả năng thừa | 8,710 bytes; logo Vite starter; 0 tham chiếu | Không sử dụng | Rất thấp | `POSSIBLE_DELETE` |
| 6 | `coursehub-frontend/public/icons.svg` | Frontend (Public) | B. Khả năng thừa | 5,055 bytes; sprite icon mẫu Vite; 0 tham chiếu (khác với `public/favicon.svg` đang dùng ở `index.html:5`) | Không sử dụng | Rất thấp | `POSSIBLE_DELETE` |
| 7 | `database/04_sample_data.sql` | Database rời | C. Trùng lặp | 150,223 bytes (1,274 dòng); **SHA-256 giống hệt 100%** với `coursehub/src/main/resources/db/seed-dev/V99__dev_sample_data.sql` | Trùng hoàn toàn với `V99` | Thấp (trừ khi dev/GV chạy script SQL tay) | `DUPLICATE_CANDIDATE` |
| 8 | `database/01_schema.sql` | Database rời | C. Trùng lặp | 18,963 bytes (421 dòng); bản gốc trước khi chuyển sang Flyway `V1__coursehub_schema.sql` (`V1` có comment `-- Source: database/01_schema.sql`); còn chứa `DROP TABLE IF EXISTS` & `USE coursehub;` | Thay thế bởi Flyway `V1` | Trung bình nếu có người dùng cài DB bằng tay không qua Flyway | `DUPLICATE_CANDIDATE` |
| 9 | `database/02_constraints.sql` | Database rời | C. Trùng lặp | 12,360 bytes (300 dòng); thay thế bởi Flyway `V2` + `V5`; **chưa cập nhật** `chk_cah_action` cho `'DELETE'`/`'UNBLOCK'` như `V5` | Lỗi thời & trùng `V2` | Trung bình nếu có hướng dẫn/GV chạy tay | `DUPLICATE_CANDIDATE` |
| 10 | `database/03_indexes.sql` | Database rời | C. Trùng lặp | 6,537 bytes (144 dòng); thay thế bởi Flyway `V3__coursehub_indexes.sql` | Thay thế bởi Flyway `V3` | Trung bình nếu có hướng dẫn/GV chạy tay | `DUPLICATE_CANDIDATE` |
| 11 | `coursehub/src/main/resources/application.properties` | Backend (Config) | C. Trùng lặp | 127 bytes; chỉ chứa `# comment` và `spring.application.name=coursehub` (đã khai báo tại `application.yml:1-3`) | Trùng lặp với `application.yml` | Thấp (nhưng cần kiểm tra lại thứ tự ưu tiên config Spring Boot) | `DUPLICATE_CANDIDATE` |
| 12 | `coursehub-frontend/src/components/common/UI/Modal.tsx` | Frontend (UI) | B/C. Wrapper chưa dùng | 354 bytes; wrap `AntdModal`; tất cả trang đang import trực tiếp `Modal` từ `antd` (`0` file import `UI/Modal`) | Chưa được sử dụng | Thấp (không vỡ build hiện tại) | `REVIEW` |
| 13 | `coursehub-frontend/README.md` | Frontend (Docs) | E/Docs. Template cũ | 1,310 bytes; nội dung mặc định `React + TypeScript + Vite` & hướng dẫn `oxlint-tsgolint` gốc | Không phản ánh dự án thật | Không ảnh hưởng code | `REVIEW` |
| 14 | `docs/deployment/DEPLOYMENT_GUIDE.md` | Docs (Deploy) | Docs cần cập nhật | 82 dòng; còn ghi `Flyway V1..V4` (dòng 9) và `VITE_ENABLE_MOCK_OAUTH2=false` nhưng thiếu `V5` & `APP_PAYMENT_MOCK_ENABLED=false` (dòng 43) | Đang sử dụng | Không xóa; cần cập nhật | `REVIEW` |
| 15 | `CourseHub_Final_SRS.docx` | Root (Spec) | E/Docs. File nhị phân lớn | 17,394,526 bytes (~16.6 MB); tài liệu đặc tả nghiệp vụ gốc (44 use cases), không tham gia build/runtime | Tham khảo nghiệp vụ | Mất tài liệu đặc tả gốc nếu xóa khỏi repo | `ARCHIVE_CANDIDATE` |
| 16 | `docs/deployment/PROJECT_AUDIT.md` | Docs (Audit) | C/Docs. Snapshot cũ | Audit Phase 0 ban đầu trước khi làm Phase 1 & Hardening (số liệu test cũ 123, ghi các bug đã sửa) | Đã được thay thế bởi audit mới | Mất lịch sử baseline Phase 0 | `ARCHIVE_CANDIDATE` |
| 17 | `docs/deployment/DEPLOYMENT_REPORT.md` | Docs (Deploy) | C/Docs. Snapshot cũ | Ghi 24 suites / 132 tests, 80 warnings, kết quả trước lần kiểm toán & vá bảo mật cuối | Đã bị thay thế bởi `PRE_DEPLOY_FIX_REPORT.md` | Mất lịch sử giai đoạn deploy prep | `ARCHIVE_CANDIDATE` |
| 18 | `docs/deployment/FINAL_PRE_DEPLOY_AUDIT.md` | Docs (Audit) | Docs snapshot | Báo cáo phát hiện `P0-01`–`P0-05` trước khi khắc phục ở `PRE_DEPLOY_FIX_REPORT.md` | Bằng chứng audit tiền sửa lỗi | Mất dấu vết audit trước sửa | `ARCHIVE_CANDIDATE` |
| 19 | `Example_Report_Final.docx` | Root (Academic) | E. Không rõ mục đích code | 2,775,773 bytes (~2.65 MB); 0 tham chiếu trong code/config/docs | Không dùng trong phần mềm | Có thể mất mẫu báo cáo môn học/đồ án nếu thành viên còn dùng | `NEEDS_MANUAL_VERIFICATION` |
| 20 | `Template-Technical_Final.xlsx` | Root (Academic) | E. Không rõ mục đích code | 329,196 bytes; 0 tham chiếu trong code/config/docs | Không dùng trong phần mềm | Có thể mất file biểu mẫu kỹ thuật nếu nộp bài | `NEEDS_MANUAL_VERIFICATION` |
| 21 | `Calendar_Final.xlsx` | Root (Academic) | E. Không rõ mục đích code | 6,449 bytes; 0 tham chiếu trong code/config/docs | Không dùng trong phần mềm | Có thể mất lịch trình kế hoạch nhóm | `NEEDS_MANUAL_VERIFICATION` |
| 22 | `.vscode/settings.json` | Root (IDE) | D. Sinh tự động / IDE | 70 bytes (`java.configuration.updateBuildConfiguration`); đã nằm trong `.gitignore` | Tùy chọn IDE cục bộ | Không ảnh hưởng code; chỉ là thiết lập editor cục bộ | `GENERATED` |
| 23 | `coursehub-frontend/node_modules/` (25,549), `coursehub/build/` (699), `coursehub/.gradle/` (15), `coursehub-frontend/dist/` (5) | Build/Cache | D. Sinh tự động | Tổng **26,268 files** sinh bởi Gradle & npm/Vite; toàn bộ đã khai báo trong `.gitignore` | Cache & artifact build | Tự sinh lại khi chạy build/install; **không xóa tay `build/`/`dist/` trước bước kiểm chứng artifact nếu chưa build lại** | `GENERATED` |

---

## 3. Phân Tích Chi Tiết Từng File Đề Xuất Xử Lý (Phase 2 & Phase 5)

### 3.1. `coursehub/src/main/java/com/coursehub/dto/request/CourseFilterRequestDTO.java`
- **Mục đích ban đầu:** DTO đóng gói tiêu chí lọc tìm kiếm khóa học (`keyword`, `categoryId`, `minPrice`, `maxPrice`, `level`, `rating`).
- **Vì sao nghi ngờ thừa:** Qua kiểm tra toàn bộ `coursehub/src/main` và `coursehub/src/test`, cả `CourseController.searchCourses` lẫn `CourseServiceImpl` đều nhận trực tiếp từng `@RequestParam` riêng lẻ và truyền sang `Specification`, không sử dụng DTO này.
- **Phạm vi kiểm tra reference:** Toàn bộ `.java`, `.yml`, `.xml` trong `coursehub/src/` (0 match ngoài chính class này).
- **Dynamic reference / gián tiếp:** Không có reflection, MapStruct hay Spring bean nào tham chiếu.
- **Module ảnh hưởng:** Không có.
- **Mức độ tin cậy:** Cao.
- **Đề xuất:** Xóa (`POSSIBLE_DELETE`) hoặc refactor `CourseController.searchCourses` để dùng nó sau này.
- **Test cần chạy nếu duyệt xóa:** `cd coursehub && .\gradlew.bat test --no-daemon`.

### 3.2. `coursehub-frontend/src/App.css`, `src/assets/hero.png`, `src/assets/react.svg`, `src/assets/vite.svg`, `public/icons.svg`
- **Mục đích ban đầu:** Bộ template mặc định do `npm create vite@latest` sinh ra lúc khởi tạo dự án.
- **Vì sao nghi ngờ thừa:** Ứng dụng dùng `src/index.css` (`main.tsx`) và Ant Design 6 + `@ant-design/icons`; favicon dùng `/favicon.svg` (`index.html:5`). Năm file trên hoàn toàn không có lệnh `import`, `url(...)`, hay `<img src>` nào tham chiếu.
- **Phạm vi kiểm tra reference:** Toàn bộ `.ts`, `.tsx`, `.css`, `.html`, `.json` trong `coursehub-frontend/` (0 match).
- **Dynamic reference / gián tiếp:** Không có dynamic asset loading bằng biến string cho `assets/*` hay `icons.svg` (`LearningPage` chỉ dùng link ngoại vi/Cloudinary).
- **Module ảnh hưởng:** Không có (giúp giữ `public/` và `src/assets/` sạch sẽ, giảm copy file tĩnh thừa vào `dist/`).
- **Mức độ tin cậy:** Cao.
- **Đề xuất:** Xóa (`POSSIBLE_DELETE`). Lưu ý giữ nguyên `public/favicon.svg`.
- **Test cần chạy nếu duyệt xóa:** `cd coursehub-frontend && npm run lint && npm run build`.

### 3.3. `database/01_schema.sql`, `02_constraints.sql`, `03_indexes.sql`, `04_sample_data.sql`
- **Mục đích ban đầu:** Bộ SQL khởi tạo schema, constraint, index và dữ liệu mẫu chạy tay trong MySQL Workbench.
- **Vì sao nghi ngờ thừa / trùng lặp:**
  - `V1__coursehub_schema.sql`, `V2__coursehub_constraints.sql`, `V3__coursehub_indexes.sql` trong `coursehub/src/main/resources/db/migration/` đã ghi chú rõ `-- Source: database/0x_*.sql` (nhưng đã lược bỏ `DROP DATABASE/DROP TABLE` nguy hiểm ở `V1`).
  - `database/04_sample_data.sql` có **SHA-256 giống hệt 100%** với `coursehub/src/main/resources/db/seed-dev/V99__dev_sample_data.sql` (`1,274 dòng`).
  - Đặc biệt: `database/02_constraints.sql` **đã lỗi thời** so với `V5__update_approval_history_action_check.sql` (chưa cho phép `DELETE`/`UNBLOCK`).
- **Phạm vi kiểm tra reference:** Toàn bộ code Java, `docker-compose*.yml`, `start.bat`, `start.sh`, `docs/`. Không có bất kỳ Dockerfile, compose volume mount (`/docker-entrypoint-initdb.d`) hay ứng dụng nào gọi thư mục `database/`. Chỉ được nhắc đến trong comment đầu file `V1`–`V3` và `PROJECT_AUDIT.md`.
- **Dynamic reference / gián tiếp:** Không có ở runtime; **có thể tồn tại quy trình thủ công** của thành viên nhóm hoặc giảng viên hướng dẫn dùng SQL trong `database/` để import DB ngoài Docker/Flyway.
- **Mức độ tin cậy:** Trung bình-Cao (về mặt kỹ thuật trùng hoàn toàn với Flyway, nhưng cần hỏi nhóm trước khi xóa).
- **Đề xuất:** `DUPLICATE_CANDIDATE` (ưu tiên archive hoặc cập nhật chú thích "DEPRECATED — dùng Flyway tại `coursehub/src/main/resources/db/migration`" thay vì xóa ngay nếu team còn dùng SQL rời).
- **Test cần chạy nếu duyệt xóa/archive:** `docker compose config --quiet` + kiểm tra boot `dev` với MySQL + Flyway.

### 3.4. `coursehub/src/main/resources/application.properties`
- **Mục đích ban đầu:** File config mặc định khi tạo project từ Spring Initializr.
- **Vì sao nghi ngờ thừa:** Toàn bộ cấu hình hệ thống nằm ở `application.yml`, `application-dev.yml`, `application-prod.yml`. File `.properties` chỉ chứa 1 dòng `spring.application.name=coursehub` (đã có ở `application.yml:1-3`) và 1 dòng comment.
- **Phạm vi kiểm tra reference:** Khảo sát toàn bộ repo; được Spring Boot nạp ngầm mặc định bên cạnh `application.yml`, ngoài ra chỉ được nhắc trong comment cũ ở `V99__dev_sample_data.sql` và `PROJECT_AUDIT.md`.
- **Mức độ tin cậy:** Cao.
- **Đề xuất:** `DUPLICATE_CANDIDATE` (có thể bỏ sau khi xác nhận mọi script/IDE của nhóm đều dùng `.yml`).
- **Test cần chạy nếu duyệt xóa:** `cd coursehub && .\gradlew.bat test --no-daemon`.

### 3.5. `coursehub-frontend/src/components/common/UI/Modal.tsx`
- **Mục đích ban đầu:** Wrapper UI dùng chung bọc `AntdModal` với `borderRadius: '8px'`.
- **Vì sao nghi ngờ thừa:** Trong 10 component dưới `components/common/UI/`, 9 file (`Avatar`, `Button`, `Card`, `EmptyState`, `Input`, `Loading`, `Pagination`, `Select`, `Table`) đều đang được import bởi các trang; **riêng `Modal.tsx` có 0 file import** (`CourseDetail`, `AdminCourses`, `LearningPage`, v.v. đều import thẳng `Modal` từ `'antd'`).
- **Đề xuất:** `REVIEW` — giữ nếu sắp chuẩn hóa UI wrapper hoặc xóa nếu thống nhất dùng `Modal` từ `antd`.
- **Test cần chạy nếu duyệt xóa:** `cd coursehub-frontend && npm run lint && npm run build`.

### 3.6. `Calendar_Final.xlsx`, `Example_Report_Final.docx`, `Template-Technical_Final.xlsx`, `CourseHub_Final_SRS.docx`
- **Mục đích ban đầu:** Bộ tài liệu quản lý dự án/đồ án (`SRS`, `Calendar`, `Template Technical`, `Example Report`).
- **Vì sao nghi ngờ thừa trong code repo:** Không có bất kỳ đoạn code, script build hay cấu hình cloud nào đọc các file này (`0` reference tới 3 file `.xlsx`/`.docx` mẫu; `CourseHub_Final_SRS.docx` chỉ được tham chiếu trong 2 báo cáo audit). Tổng dung lượng chiếm **~20.5 MB** nhị phân ở root.
- **Rủi ro lớn nếu tự ý xóa:** Nếu đây là file thuộc hồ sơ nộp đồ án/môn học của nhóm, việc xóa khỏi thư mục gốc có thể làm mất tài liệu nộp bài.
- **Đề xuất:**
  - `CourseHub_Final_SRS.docx`: `ARCHIVE_CANDIDATE` (giữ hoặc dời vào `docs/` nếu muốn gọn root).
  - `Calendar_Final.xlsx`, `Example_Report_Final.docx`, `Template-Technical_Final.xlsx`: **`NEEDS_MANUAL_VERIFICATION`** — chỉ xóa hoặc dời ra ngoài thư mục lưu trữ cá nhân khi xác nhận không còn dùng nộp môn/lưu kho.

---

## 4. Dependencies, Scripts & Config Blocks Dư Thừa (Bên Trong File `KEEP`)

> [!NOTE]
> Các file chứa khai báo dưới đây (`build.gradle`, `package.json`, `application*.yml`) đều là file **`KEEP` bắt buộc**. Chỉ phần dependency hoặc block config bên trong chúng là ứng viên dọn dẹp để giảm dung lượng JAR/bundle và bề mặt bảo mật (OWASP A03:2025).

| Vị trí | Thành phần | Bằng chứng quét toàn source | Đề xuất | Lý do thận trọng |
| --- | --- | --- | --- | --- |
| `coursehub/build.gradle:32, 65-67, 105-110` | `awsSdkVersion = '2.25.60'`, `mapstruct`, `mapstruct-processor` | `0` `@Mapper` trong Java; `awsSdkVersion` không dùng ở đâu | `REVIEW` | `ARCHITECTURE_REVIEW.md` đề xuất dùng lại MapStruct để hợp nhất 6 hàm `mapToCourseResponse` |
| `coursehub/build.gradle:33-34, 75-82` | `itext-core`, `html2pdf`, `poi`, `poi-ooxml` | `0` import `com.itextpdf` hay `org.apache.poi` | `REVIEW` | Dự phòng tính năng xuất chứng chỉ PDF / báo cáo Excel theo SRS mở rộng; hiện làm `bootJar` nặng `112.2 MB` |
| `coursehub/build.gradle:45` + `application.yml:101-105` | `spring-boot-starter-thymeleaf` + `spring.thymeleaf` | `0` template trong `classpath:/templates/` (tạo WARN lúc chạy test); `EmailServiceImpl` dùng HTML string Java | `REVIEW` | Cần giữ nếu định nâng cấp email/certificate sang Thymeleaf template |
| `coursehub/build.gradle:49` + `application.yml:77-92` + `test/application.yml:55-69` | `spring-boot-starter-oauth2-client` + `spring.security.oauth2.client.*` | `SecurityConfig` không dùng `.oauth2Login()`; `AuthServiceImpl` gọi Google `tokeninfo` qua `java.net.http.HttpClient` | `REVIEW` | Chỉ cần nếu định chuyển sang server-side Authorization Code flow sau này |
| `coursehub/build.gradle:88-89` | `commons-lang3:3.14.0`, `commons-io:2.15.1` | `0` import trực tiếp trong `coursehub/src/` | `REVIEW` | Kiểm tra transitive deps trước khi gỡ |
| `coursehub-frontend/package.json:14,19,22,23,25` | `react-hook-form`, `@hookform/resolvers`, `zod`, `lucide-react`, `react-hot-toast` | `0` import trong `coursehub-frontend/src/` (app dùng `antd` Form, `@ant-design/icons`, `antd` `message`) | `POSSIBLE_DELETE` *(gỡ package)* | Vite không bundle nếu không import, nhưng làm `npm install` và `package-lock.json` dư thừa |
| `coursehub/src/test/resources/application.yml:105-107` | `app.certificate.template-path` & `s3-prefix` | `0` class đọc `@Value("${app.certificate...}")` | `REVIEW` | Cũ từ thiết kế chứng chỉ ban đầu |

---

## 5. Rà Soát Hệ Thống Tài Liệu (Phase 4 — Documentation Audit)

Hiện có **15 tài liệu** trong `docs/` và **1 README** trong `coursehub-frontend/`:

| Tài liệu | Trạng thái hiện tại | Khuyến nghị | Lý do |
| --- | --- | --- | --- |
| `docs/security/ARCHITECTURE_SECURITY_AUDIT.md` | Khớp code (Phase 0 audit) | `KEEP` | Ma trận 17 phát hiện chuẩn & đối chiếu OWASP 2025 |
| `docs/security/SECURITY_REMEDIATION_REPORT.md` | Mới nhất, khớp số liệu 150 tests | `KEEP` | Bằng chứng vá lỗi P0/P1/P2 & security regression tests |
| `docs/architecture/ARCHITECTURE_REVIEW.md` | Mới nhất, khớp cấu trúc | `KEEP` | Đánh giá tầng & technical debt kiến trúc |
| `docs/architecture/DESIGN_PRINCIPLES_REVIEW.md` | Mới nhất | `KEEP` | Đánh giá SOLID, DRY, Fail Fast, Secure by Default |
| `docs/deployment/PRE_DEPLOY_FIX_REPORT.md` | Mới nhất, đồng bộ | `KEEP` | Báo cáo trạng thái `READY FOR CLOUD VALIDATION` mới nhất |
| `docs/deployment/VERCEL_SETUP.md`, `BACKEND_CLOUD_SETUP.md`, `DATABASE_SETUP.md`, `DOMAIN_SETUP.md`, `PRODUCTION_ENV.md`, `PRODUCTION_CHECKLIST.md` | Đã đồng bộ (6 files) | `KEEP` | Hướng dẫn vận hành cloud chuẩn với code hiện tại |
| `docs/deployment/DEPLOYMENT_GUIDE.md` | Lệch nhỏ (ghi `V1..V4`, thiếu cờ mock payment) | `KEEP` *(cần cập nhật)* | Runbook tổng hợp hữu ích; chỉ cần đồng bộ dòng 9 & 43 |
| `docs/deployment/PROJECT_AUDIT.md` | Số liệu cũ trước Phase 1 | `ARCHIVE_CANDIDATE` | Có thể giữ tham khảo lịch sử hoặc dời vào `docs/archive/` |
| `docs/deployment/DEPLOYMENT_REPORT.md` | Trùng & lỗi thời so với `PRE_DEPLOY_FIX_REPORT.md` | `ARCHIVE_CANDIDATE` | Ghi số liệu cũ (`24 suites / 132 tests`) đã bị vượt bởi lần build sau |
| `docs/deployment/FINAL_PRE_DEPLOY_AUDIT.md` | Audit tiền khắc phục | `ARCHIVE_CANDIDATE` | Nên giữ làm dấu vết audit trước sửa lỗi hoặc archive sau khi deploy live |
| `coursehub-frontend/README.md` | Template Vite gốc | `REVIEW` | Đang rỗng nội dung nghiệp vụ; nên viết hướng dẫn chạy FE hoặc gộp vào `README.md` gốc (hiện repo chưa có `README.md` ở root) |

---

## 6. Danh Sách File Cần Giữ Dễ Bị Xóa Nhầm (`KEEP` — Critical Guardrails)

Rất nhiều file dưới đây cho **0 kết quả khi tìm import tĩnh**, nhưng **BẮT BUỘC PHẢI GIỮ (`KEEP`)**:

1. **Spring Boot Auto-Wiring / Component Scan & Reflection:**
   - `@SpringBootApplication`: `CoursehubApplication.java`
   - `@Configuration` / `@Component` (0 direct imports nhưng Spring nạp runtime): `AdminBootstrapInitializer.java` (khởi tạo admin prod từ env), `AsyncConfig.java` (`@EnableAsync` + `@EnableScheduling`), `CloudinaryConfig.java`, `JpaConfig.java`, `OpenAPIConfig.java`, `RedisConfig.java`, `SecurityConfig.java`, `TokenCleanupScheduler.java` (`@Scheduled` dọn refresh/reset tokens), `GlobalExceptionHandler.java`.
   - Toàn bộ **21 `@RestController`s** (`AdminController`, `AdminCourseController`, `AdminModerationController`, `AuthController`, `CategoryController`, `CommentController`, `CommentReportController`, `CourseController`, `CourseReportController`, `CurriculumController`, `EnrollmentController`, `FavoriteController`, `InstructorController`, `NoteController`, `NotificationController`, `OrderController`, `ProgressController`, `QuizController`, `ReviewController`, `UserController`, `WishlistController`) và **20 `*ServiceImpl`**. *(Lưu ý: `AdminController` đã được dọn route trùng ở phase trước, phần còn lại đang phục vụ quản trị user & duyệt khóa học.)*
   - `OAuth2MockRequest.java`: Dù khóa trên production, vẫn đang dùng cho profile `dev` và test tự động (`AuthServiceTest`, `ProductionSecurityAndBusinessTest`).
2. **Gradle Wrapper & Spring Boot Docker Compose Integration:**
   - `coursehub/gradlew`, `gradlew.bat`, `settings.gradle`, `gradle/wrapper/gradle-wrapper.jar` (1 file binary cần cho CI/Docker), `gradle-wrapper.properties`.
   - Dependency `spring-boot-docker-compose` trong `coursehub/build.gradle:93`: Không có import Java, nhưng được kích hoạt trực tiếp qua `application-dev.yml:21-25` (`spring.docker.compose.file: ../docker-compose.yml`).
3. **React / Vite / TypeScript / Oxlint:**
   - `coursehub-frontend/public/favicon.svg` (dùng bởi `index.html:5`), `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.oxlintrc.json`, `vite.config.ts`, `package-lock.json` (bắt buộc cho `npm ci` trong CI & Vercel).
   - Các `devDependencies` & `@types/*` (`@types/dompurify`, `@types/node`, `@types/react`, `@types/react-dom`, `oxlint`, `typescript`) không có lệnh `import` nhưng bắt buộc cho `tsc -b` và `npm run lint`.
   - `utils/formatters.ts` và tất cả 33 files trong `src/pages/` (31 pages + `AdminLayout.tsx`, `StudentLayout.tsx` — đều import qua `AppRouter.tsx`).
4. **Docker, Scripts & CI/CD:**
   - `coursehub/Dockerfile`, `coursehub/.dockerignore`, `coursehub/.gitattributes` (giữ LF cho `gradlew` trên Windows/Linux!), `docker-compose.yml`, `docker-compose.prod.yml`, `start.bat`, `start.sh`, `.github/workflows/ci-cd.yml`.
5. **Flyway Migrations & Dev Seed (Tuyệt đối không sửa/xóa):**
   - `V1__coursehub_schema.sql`, `V2__coursehub_constraints.sql`, `V3__coursehub_indexes.sql`, `V4__seed_roles.sql`, `V5__update_approval_history_action_check.sql`, `seed-dev/V99__dev_sample_data.sql` (`flyway.validate-on-migrate: true` sẽ fail boot nếu thay đổi checksum file cũ).
6. **Tests (`25 files` Java test + `src/test/resources/application.yml`):**
   - Bao gồm `TestDataFactory.java`, `CoursehubApplicationTests.java`, và các suite bảo mật mới `SecurityFilterChainTest.java`, `SecurityRemediationRegressionTest.java`, `ProductionSecurityAndBusinessTest.java`.
7. **Deployment & Runtime Configuration:**
   - `.env` (chứa biến chạy local, nằm trong `.gitignore` — **tuyệt đối không xóa nhầm hoặc commit**), `.env.example`, `coursehub-frontend/.env.example`, `coursehub-frontend/vercel.json`, `application.yml`, `application-dev.yml`, `application-prod.yml`, `.gitignore`, `coursehub/.gitignore`, `coursehub-frontend/.gitignore`.

---

## 7. Bước Tiếp Theo (Phase 6 — Chờ Phê Duyệt)

Audit đã hoàn tất **100% Read-Only**. Chưa có bất kỳ file nào bị xóa, sửa hay di chuyển. Khi bạn duyệt theo từng nhóm, có thể thực hiện dọn dẹp theo thứ tự an toàn tăng dần:
1. **Nhóm 1 (An toàn cao — file mẫu Vite & DTO không tham chiếu):** `CourseFilterRequestDTO.java`, `App.css`, `hero.png`, `react.svg`, `vite.svg`, `public/icons.svg` (6 files).
2. **Nhóm 2 (Trùng lặp & Wrapper):** Xác nhận xem team còn dùng `database/*.sql` và `application.properties` không; quyết định giữ hay bỏ `UI/Modal.tsx`.
3. **Nhóm 3 (Dependencies & Tài liệu):** Quyết định gỡ `react-hook-form`/`zod`/`lucide-react`/`react-hot-toast` ở FE, xử lý `build.gradle` (iText/POI/Thymeleaf/MapStruct/OAuth2-client), archive 3 report cũ vào `docs/archive/`, đồng bộ `DEPLOYMENT_GUIDE.md`, và xác nhận số phận 3 file Office `.docx`/`.xlsx` mẫu ở thư mục gốc.
