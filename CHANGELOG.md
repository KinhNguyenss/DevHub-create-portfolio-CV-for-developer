# Changelog

Định dạng theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/). Mỗi giai đoạn là một pull request vào `main`.

## [Chưa phát hành]

### Thêm
- `CODE_OF_CONDUCT.md` (Contributor Covenant 2.1, bản tiếng Việt).
- README: hướng dẫn dùng thử nhanh, cấu trúc thư mục đầy đủ, tóm tắt kết quả kiểm thử. Báo cáo kiểm thử thêm mục kiểm thử thủ công từng tính năng.
- Thông báo cũ hơn 7 ngày hiển thị theo tuần; huy hiệu chuông đếm tới 99+.
- `sitemap.xml` có `lastModified`; metadata Open Graph thêm `locale`, `siteName` và thẻ Twitter.
- Logo trên thanh điều hướng trang chủ dẫn về `/`. `PageHeader` cho phép bỏ trống mô tả.
- Workspace có liên kết "Bỏ qua tới nội dung chính" cho người dùng bàn phím; tên dài ở thanh bên hiện đầy đủ khi rê chuột.
- Test cho các slug dành riêng (gồm các trang xác thực).
- Trang 404 riêng (đường dẫn sai, portfolio chưa xuất bản, link đã thu hồi) có nút về trang chủ và Workspace; kèm test trình duyệt.
- Trang báo lỗi chung có nút "Thử lại" thay vì màn hình trắng; khung chờ (skeleton) khi tải trang Workspace.
- Tiêu đề tab "Workspace · DevHub"; màu thanh trình duyệt trên điện thoại khớp nền tối.

### Sửa
- Mục mới trong portfolio (dự án, kinh nghiệm…) không còn tự thu gọn khi đang gõ tên, trước đây chỉ lưu được ký tự đầu.
- Bấm "Tải PDF" khi CV đang tự lưu không còn làm giao diện quay về bản cũ (PDF thiếu nội dung, có thể ghi đè dữ liệu). Đồng bộ từ portfolio dừng lại nếu lưu thất bại.
- Nhật ký kiểm duyệt ghi email người dùng khi khóa/mở khóa, bỏ chữ lặp.
- Slug `forgot-password`, `reset-password`, `verify-email` được dành riêng, tránh portfolio bị trang hệ thống che mất. `robots.txt` chặn thêm `/forgot-password`.
- `timeAgo` trả về chuỗi rỗng khi ngày không hợp lệ thay vì "NaN"; `siteUrl` bỏ dấu `/` thừa ở domain Vercel.
- Nút đăng xuất có viền focus khi dùng bàn phím; breadcrumb trong workspace là landmark điều hướng.
- Nút "Sao chép" link rút gọn chỉ báo "Đã chép" khi chép thành công, ngược lại hiện lỗi.
- Trình đọc màn hình: gợi ý dưới ô nhập đăng nhập/đặt lại mật khẩu gắn với ô qua `aria-describedby`; danh sách thông báo, chấm "chưa đọc" và logo thanh bên có nhãn.
- Biểu tượng Cài đặt và Quản trị hiển thị dạng emoji trên mọi hệ điều hành.
- Khi API báo quá nhiều yêu cầu (429), hiện thông báo tiếng Việt dễ hiểu. Logo ở trang đăng nhập/đăng ký có nhãn cho trình đọc màn hình.

## [1.1.0] — 2026-12-12

Hoàn tất 35/35 yêu cầu chức năng trong SRS.

### Thêm
- Đăng nhập bằng Google (FR-AUTH-04), theo chuẩn OpenID Connect. Chỉ bật khi đặt đủ `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`; trang đăng nhập hỏi `GET /auth/providers` để biết có hiện nút hay không. Tài khoản khớp theo Google id rồi theo email đã xác thực; khi liên kết vào tài khoản chưa xác thực, mật khẩu cũ bị vô hiệu. Không lưu access token của Google. Thêm cột `users.google_id` (migration bổ sung).
- Quản lý mẫu giao diện cho admin (FR-TPL-02): tab "Mẫu giao diện" trong trang Quản trị để đổi tên, mô tả, nhóm lọc, thứ tự và ẩn/hiện mẫu, có ghi nhật ký. Mẫu bị ẩn không chọn được cho portfolio mới, portfolio đang dùng vẫn hiển thị. Thêm `GET /templates`, `GET/PATCH /admin/templates` và 2 migration chỉ bổ sung.
- Kiểm thử trình duyệt cho thư viện mẫu và bộ lọc (FR-TPL-01).
- Nhập dữ liệu từ CV cũ hoặc LinkedIn (FR-INT-02): dán chữ hoặc chọn tệp `.txt`/`.md`, hệ thống nhận diện các mục (tiếng Việt và tiếng Anh) bằng bộ phân tích tất định, không dùng AI. Người dùng chọn mục muốn áp dụng; chỉ ô trống được điền, mục trùng không thêm lại.
- `robots.txt` (chặn khu vực đăng nhập, onboarding, API) và `sitemap.xml` (chỉ các trang công khai cố định, không liệt kê portfolio của người dùng); `metadataBase` cho Open Graph; biến `SITE_URL` tùy chọn.
- Tiêu đề tab riêng cho trang Đăng ký và Quên mật khẩu.

### Bảo mật
- Ghim `minimatch` 11.0.12 bên trong `@nestjs/cli` (Dependabot alert #1).

## [1.0.0] — 2026-12-12

Bản phát hành đầu tiên: đủ luồng chính (đăng ký → GitHub → portfolio → xuất bản → CV), chạy production trên Vercel + Render + Neon.

### Bảo mật
- Sửa các cảnh báo CodeQL: làm sạch README triệt để trước khi gửi AI, bỏ regex có thể gây ReDoS khi tạo slug, cookie OAuth luôn `HttpOnly; Secure; SameSite=Lax` (PR #31). Cảnh báo báo nhầm được đóng kèm lý do, ghi trong `docs/security-review.md`.
- Job `secrets` dùng gitleaks CLI ghim phiên bản và SHA-256 (repo đã chuyển vào organization).
- Bật Dependabot alerts và security updates, secret scanning kèm push protection, private vulnerability reporting.

### Hạ tầng và quy trình
- Repo chuyển sang organization `devhub-team-cd4`.
- Thêm `LICENSE` (MIT), `CONTRIBUTING.md`, `CODEOWNERS`, mẫu issue, `.editorconfig`, `.nvmrc`; badge CI/CodeQL trong README.
- Nâng phụ thuộc: GitHub Actions v7, gitleaks v3, Turborepo 2.11, React 19.3, Vitest 5, ESLint 10 (PR #25, #26). Prisma 7 và TypeScript 7 hoãn lại, Dependabot bỏ qua bản major của hai gói này.
- Nhánh tự xóa sau khi merge; PR luôn được gợi ý cập nhật theo `main`.

### Gói nộp bài

#### Thêm
- Xem trước bản nháp portfolio trên máy tính và điện thoại (FR-PF-07); trang công khai co giãn theo container nên khung hẹp hiển thị đúng bố cục mobile.
- Đổi họ tên tài khoản lưu trên server: `PATCH /account/profile` (FR-AUTH-06).
- Trang Tổng quan dùng dữ liệu thật (GitHub, portfolio, xuất bản, CV); trang Cài đặt hiện trạng thái GitHub thật.
- Tài liệu: `docs/architecture.md`, `docs/api.md`, `docs/test-report.md` (ma trận truy vết FR → test), `SECURITY.md`, mẫu PR, README cho API.
- Ngưỡng coverage 90% cho module AI; test cho `AiQuotaService`.
- Workflow `ai-eval.yml` chạy tay đánh giá AI và red team bằng key riêng.

#### Bỏ
- Nhãn "Sắp có" và dữ liệu cố định trên trang Tổng quan và Cài đặt.

## Giai đoạn 7 — kiểm thử E2E và bàn giao (PR #14)
- Test trình duyệt Playwright cho luồng chính, AI chạy mock; job `browser-e2e` trong CI.
- Rà soát bảo mật OWASP Top 10 / OWASP LLM Top 10, Dependabot, CodeQL.
- README bàn giao.

## Giai đoạn 6c — quản trị và thông báo (PR #13)
- Trang admin: quản lý người dùng (khóa/mở khóa), ẩn/khôi phục portfolio kèm lý do, thống kê, nhật ký kiểm duyệt.
- Email chào mừng, thông báo trong ứng dụng.
- Sửa: đặt lại mật khẩu không còn mở khóa tài khoản bị admin khóa.

## Giai đoạn 6b — thống kê và quyền riêng tư (PR #12)
- Đếm lượt xem trang công khai theo ngày và nguồn, bỏ bot và chủ sở hữu.
- Xuất dữ liệu cá nhân, xóa tài khoản (soft delete, xóa hẳn sau thời hạn lưu).

## Giai đoạn 6a — ảnh, link rút gọn, QR
- Upload ảnh lên Cloudinary có kiểm tra magic bytes.
- Link rút gọn và mã QR cho portfolio và CV.

## Giai đoạn 5 — CV
- CV nhiều phiên bản, đồng bộ từ portfolio, gợi ý ATS, xuất PDF khổ A4.

## Giai đoạn 4e — trình chỉnh sửa portfolio
- Sửa theo khối, tự lưu, phát hiện xung đột, AI gợi ý nội dung, trang công khai ISR.

## Giai đoạn 4d — API portfolio
- CRUD, sắp xếp, nhân bản, xuất bản snapshot, bật/tắt công khai.

## Giai đoạn 4c — module AI
- Gemini kèm fallback Groq, cache, quota, chống prompt injection, kiểm tra bịa đặt; bộ eval và red team.

## Giai đoạn 4b — đồng bộ GitHub
- Kết nối GitHub OAuth, đồng bộ repo và README, token mã hóa AES-256-GCM.

## Giai đoạn 4a — cơ sở dữ liệu và xác thực
- Schema Prisma, đăng ký, xác thực email, đăng nhập JWT + refresh cookie, khóa sau 5 lần sai, quên mật khẩu.

## Giai đoạn 3 — giao diện
- Font tiếng Việt, route thật, onboarding tương tác.

## Giai đoạn 1–2 — nền tảng
- Monorepo Turborepo, kiểm tra biến môi trường, baseline bảo mật, CI, deploy Vercel/Render có duyệt.
- Bỏ gói Premium và thanh toán: DevHub miễn phí hoàn toàn (05/12/2026).

[1.1.0]: https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/releases/tag/v1.1.0
[1.0.0]: https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/releases/tag/v1.0.0
