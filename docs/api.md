# API DevHub

- **Base URL:** trên trình duyệt là `/api` (Next.js rewrite tới Render); khi gọi trực tiếp là địa chỉ Render.
- **Định dạng:** JSON. Schema request và response nằm trong `devhub/packages/shared-types/src/` (zod + TypeScript), dùng chung cho API và web.

**Quyền truy cập:**

- **Công khai:** không cần đăng nhập.
- **Người dùng:** cần header `Authorization: Bearer <accessToken>`. Chỉ thấy dữ liệu của chính mình; tài nguyên của người khác trả **404** để không lộ sự tồn tại.
- **Admin:** như người dùng, và role `admin` được kiểm tra lại trong database ở mỗi request.

**Lỗi** luôn có dạng `{ statusCode, error, message }`. `message` bằng tiếng Việt và hiển thị thẳng được cho người dùng. Lỗi 5xx không lộ chi tiết nội bộ.

**Rate limit:** mặc định 120 request/phút/IP. Route auth 20/phút. AI 10/phút. Upload 20/phút. Beacon lượt xem 30/phút. Admin 60/phút.

## Hệ thống

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/health` | Công khai | `{ status: 'ok' }`, không truy vấn DB |
| GET | `/templates` | Công khai | Các mẫu giao diện đang hiển thị, theo thứ tự admin đặt (FR-TPL-01) |

## Xác thực (`auth`)

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | `/auth/register` | Công khai | Đăng ký, gửi email xác thực (24 giờ) |
| POST | `/auth/verify-email` | Công khai | Xác thực email bằng token; kích hoạt tài khoản, gửi email chào mừng |
| POST | `/auth/resend-verification` | Công khai | Gửi lại email xác thực (luôn trả cùng một câu) |
| POST | `/auth/login` | Công khai | Đăng nhập. Sai 5 lần thì khóa 15 phút; tài khoản bị admin khóa nhận 403 |
| POST | `/auth/refresh` | Cookie | Xoay vòng refresh token, trả access token mới |
| POST | `/auth/logout` | Cookie | Thu hồi refresh token, xóa cookie |
| POST | `/auth/forgot-password` | Công khai | Gửi link đặt lại mật khẩu (1 giờ, dùng một lần) |
| POST | `/auth/reset-password` | Công khai | Đặt mật khẩu mới, thu hồi mọi phiên |
| GET | `/auth/me` | Người dùng | Thông tin tài khoản hiện tại |
| POST | `/auth/github/link-ticket` | Người dùng | Vé ngắn hạn để liên kết GitHub vào tài khoản đang đăng nhập |
| GET | `/auth/github` | Công khai | Chuyển hướng sang GitHub OAuth (có `state`) |
| GET | `/auth/github/callback` | Công khai | Callback OAuth; đăng nhập, tạo tài khoản hoặc liên kết |
| GET | `/auth/providers` | Công khai | `{ github, google }`: các cách đăng nhập đang bật |
| GET | `/auth/google` | Công khai | Chuyển hướng sang Google (OpenID Connect, có `state`). Chưa cấu hình thì về `/login?error=google_disabled` |
| GET | `/auth/google/callback` | Công khai | Callback Google; đăng nhập, tạo tài khoản hoặc liên kết theo email đã xác thực |

## GitHub

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/github` | Người dùng | Hồ sơ GitHub và danh sách repo đã đồng bộ |
| POST | `/github/sync` | Người dùng | Đồng bộ lại hồ sơ, repo và README (tối đa một lần mỗi 10 phút) |
| PATCH | `/github/repos/:id` | Người dùng | Đánh dấu nổi bật, ẩn hoặc hiện repo |

## AI

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| POST | `/ai/generate` | Người dùng | Sinh bản nháp (`summary`, `projects`, `skills`). Có `fresh` để bỏ qua cache. Luôn trả kết quả: hết hạn mức hoặc provider lỗi thì dùng bộ quy tắc |
| GET | `/ai/quota` | Người dùng | Số lượt đã dùng hôm nay và giới hạn |

## Portfolio

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/portfolios` | Người dùng | Danh sách portfolio |
| POST | `/portfolios` | Người dùng | Tạo mới, điền sẵn từ GitHub (tối đa `MAX_PORTFOLIOS_PER_USER`) |
| GET | `/portfolios/slug-check?slug=` | Người dùng | Kiểm tra slug còn trống, gợi ý slug khác |
| POST | `/portfolios/import/preview` | Người dùng | Phân tích nội dung CV cũ / LinkedIn (`{ text }`, 20–20.000 ký tự) thành bản nháp theo mục. Không lưu gì, không dùng AI |
| GET | `/portfolios/:id` | Người dùng | Chi tiết, gồm 7 mục nội dung và `hiddenReason` |
| PATCH | `/portfolios/:id` | Người dùng | Đổi tên, slug, giao diện (kèm `updatedAt`, lệch thì 409) |
| DELETE | `/portfolios/:id` | Người dùng | Xóa portfolio |
| POST | `/portfolios/:id/duplicate` | Người dùng | Nhân bản |
| PUT | `/portfolios/:id/sections/:type` | Người dùng | Lưu một mục (khóa lạc quan theo `updatedAt`) |
| POST | `/portfolios/:id/import` | Người dùng | Áp dụng các mục đã chọn (`{ text, sections }`): chỉ điền ô trống, thêm mục mới, không ghi đè |
| PUT | `/portfolios/:id/order` | Người dùng | Sắp xếp lại các mục |
| POST | `/portfolios/:id/publish` | Người dùng | Tạo snapshot, công khai, revalidate. Bị ẩn thì 409 |
| PATCH | `/portfolios/:id/visibility` | Người dùng | Bật hoặc tắt công khai |
| GET | `/portfolios/:id/views?days=7\|30\|90` | Người dùng | Lượt xem theo ngày (giờ Việt Nam) và nguồn truy cập |
| GET | `/public/portfolios/:slug` | Công khai | Snapshot công khai; 404 nếu riêng tư, bị ẩn hoặc chủ bị khóa/xóa |
| POST | `/public/portfolios/:slug/views` | Công khai (token tùy chọn) | Beacon lượt xem, luôn trả 204. Không tính chính chủ và bot |

## CV

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/cvs` | Người dùng | Danh sách CV |
| POST | `/cvs` | Người dùng | Tạo CV trống hoặc lấy dữ liệu từ một portfolio |
| GET | `/cvs/:id` | Người dùng | Chi tiết |
| PUT | `/cvs/:id` | Người dùng | Lưu nội dung (khóa lạc quan) |
| DELETE | `/cvs/:id` | Người dùng | Xóa |
| POST | `/cvs/:id/duplicate` | Người dùng | Nhân bản phiên bản |
| POST | `/cvs/:id/sync` | Người dùng | Đồng bộ các phần được chọn từ portfolio |
| POST | `/cvs/:id/exported` | Người dùng | Ghi lại thời điểm xuất PDF |

## Chia sẻ và upload

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/share-links?portfolioId=\|cvId=` | Người dùng | `{ link }` hiện tại hoặc `null` |
| POST | `/share-links` | Người dùng | Tạo link rút gọn (mỗi đích một link) |
| DELETE | `/share-links/:code` | Người dùng | Thu hồi link |
| GET | `/public/s/:code` | Công khai | Phân giải link, tăng lượt mở; CV trả bản chỉ đọc |
| POST | `/uploads/image?kind=avatar\|project` | Người dùng | Multipart, tối đa 5 MB, PNG/JPEG/WebP (kiểm tra magic bytes). 503 nếu chưa cấu hình Cloudinary |

## Tài khoản và dữ liệu cá nhân

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| PATCH | `/account/profile` | Người dùng | Body `{ fullName }` (1–100 ký tự). Đổi họ tên, trả về người dùng đã cập nhật (FR-AUTH-06) |
| GET | `/account/export` | Người dùng | File JSON chứa toàn bộ dữ liệu cá nhân, không có secret (NFR-05) |
| DELETE | `/account` | Người dùng | Body `{ confirmEmail, password? }`. Xóa mềm, gỡ trang công khai, thu hồi phiên; xóa vĩnh viễn sau `ACCOUNT_RETENTION_DAYS` |
| GET | `/notifications` | Người dùng | 20 thông báo mới nhất và số chưa đọc |
| POST | `/notifications/read` | Người dùng | Body `{ ids? }`; không gửi `ids` thì đánh dấu đã đọc tất cả |

## Quản trị

| Method | Đường dẫn | Quyền | Mô tả |
|---|---|---|---|
| GET | `/admin/stats` | Admin | Người dùng, portfolio, CV, lượt xem, lượt gọi AI |
| GET | `/admin/users?q=&page=` | Admin | Tìm theo email, tên hoặc GitHub |
| PATCH | `/admin/users/:id/lock` | Admin | Body `{ locked, reason }`; khóa thì bắt buộc có lý do. Không khóa được chính mình hay admin khác |
| GET | `/admin/portfolios?q=&hidden=1&page=` | Admin | Portfolio đã xuất bản hoặc đang bị ẩn |
| POST | `/admin/portfolios/:id/hide` | Admin | Body `{ reason }` (5–500 ký tự); thông báo cho chủ sở hữu |
| POST | `/admin/portfolios/:id/restore` | Admin | Bỏ ẩn; portfolio về trạng thái riêng tư cho tới khi chủ bật lại |
| GET | `/admin/log?page=` | Admin | Nhật ký kiểm duyệt |
| GET | `/admin/templates` | Admin | Toàn bộ mẫu giao diện, gồm cả mẫu đang ẩn (FR-TPL-02) |
| PATCH | `/admin/templates/:key` | Admin | Sửa tên, mô tả, nhóm, thứ tự; ẩn hoặc hiện mẫu. Không ẩn được mẫu mặc định. Ghi nhật ký `update_template` |
