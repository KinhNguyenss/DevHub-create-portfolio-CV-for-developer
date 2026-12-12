# @devhub/api

Backend REST của DevHub: NestJS 12 (ESM), Prisma 6, PostgreSQL. Danh sách endpoint ở [docs/api.md](../../../docs/api.md), kiến trúc ở [docs/architecture.md](../../../docs/architecture.md).

## Module

| Thư mục | Trách nhiệm |
|---|---|
| `auth/` | Đăng ký, xác thực email, đăng nhập (JWT access 15 phút + refresh cookie xoay vòng), khóa sau 5 lần sai, quên mật khẩu, GitHub OAuth, đăng nhập Google (tùy chọn) |
| `account/` | Đổi họ tên, xuất dữ liệu cá nhân, xóa tài khoản (soft delete, xóa hẳn sau `ACCOUNT_RETENTION_DAYS`) |
| `portfolio/` | CRUD portfolio theo khối, khóa lạc quan (`updatedAt` → 409), sắp xếp, nhân bản, nhập dữ liệu từ CV cũ/LinkedIn, xuất bản snapshot, bật/tắt công khai, gọi revalidate ISR của web |
| `template/` | Danh mục mẫu giao diện: seed khi khởi động, danh sách công khai, admin sửa và ẩn/hiện (FR-TPL-02) |
| `cv/` | CV nhiều phiên bản, đồng bộ từ portfolio, gợi ý ATS, ghi nhận xuất PDF |
| `github/` | Kết nối GitHub, đồng bộ repo + README, chọn dự án; token lưu mã hóa AES-256-GCM |
| `ai/` | Sinh nội dung bằng Gemini, fallback Groq, cache, quota theo người dùng, chống prompt injection và kiểm tra bịa đặt |
| `share/` | Link rút gọn và QR cho portfolio/CV |
| `upload/` | Upload ảnh lên Cloudinary, kiểm tra magic bytes |
| `analytics/` | Đếm lượt xem trang công khai (bỏ bot, bỏ chủ sở hữu), thống kê theo ngày và nguồn |
| `notification/`, `mail/` | Thông báo trong ứng dụng, email qua Resend |
| `admin/` | Quản lý người dùng, kiểm duyệt portfolio, quản lý mẫu, thống kê hệ thống, nhật ký kiểm duyệt |
| `common/`, `config/` | Filter lỗi thống nhất, ẩn bí mật trong log, mã hóa, kiểm tra biến môi trường bằng zod khi khởi động |

## Lệnh

Chạy trong `devhub/` (biến môi trường đọc từ `devhub/.env`, xem `.env.example`).

```bash
npm run dev -w @devhub/api          # chạy dev, cổng 4000
npm run db:migrate -w @devhub/api   # tạo/áp migration trên DB dev
npm test -w @devhub/api             # unit test + coverage (ngưỡng 90% cho src/ai)
TEST_DATABASE_URL=... npm run test:e2e -w @devhub/api   # tích hợp với DB test riêng
npm run ai:eval -w @devhub/api      # đánh giá chất lượng AI (cần key AI)
npm run ai:redteam -w @devhub/api   # bộ tấn công prompt injection
npm run admin:grant -w @devhub/api -- <email>   # cấp quyền admin
```

## Quy ước

- Constructor inject bằng `@Inject(Class)` tường minh (ESM không có metadata kiểu).
- Mọi input kiểm tra bằng schema zod dùng chung trong `@devhub/shared-types`.
- Không log bí mật: logger đi qua `common/redact.ts`.
- Kiểm thử: unit cho logic thuần, tích hợp với DB thật cho controller/service (xem [docs/test-report.md](../../../docs/test-report.md)).
