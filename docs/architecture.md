# Kiến trúc DevHub

Tài liệu mô tả cách hệ thống được ghép lại: các thành phần, dữ liệu, các luồng chính và lý do của từng quyết định. Chi tiết endpoint nằm ở [`api.md`](api.md), cách kiểm thử ở [`test-report.md`](test-report.md), bảo mật ở [`security-review.md`](security-review.md).

## 1. Tổng quan hệ thống

```mermaid
flowchart LR
  subgraph Browser["Trình duyệt"]
    UI["Next.js UI<br/>(workspace, editor)"]
  end
  subgraph Vercel
    WEB["Next.js 16<br/>SSR + ISR /{slug}"]
    RW["Rewrite /api/* → API"]
    REV["/api/revalidate<br/>(secret)"]
  end
  subgraph Render
    API["NestJS 11 API<br/>(1 instance, 512 MB)"]
  end
  DB[("Neon PostgreSQL<br/>Prisma 6")]
  GH["GitHub API / OAuth"]
  AI["Gemini → Groq → quy tắc"]
  MAIL["Resend"]
  IMG["Cloudinary"]

  UI -->|same-origin| WEB
  WEB --> RW --> API
  API -->|revalidatePath| REV
  API --> DB
  API --> GH
  API --> AI
  API --> MAIL
  API --> IMG
```

| Quyết định | Lý do |
|---|---|
| **Trình duyệt chỉ gọi domain của web.** Next.js rewrite `/api/*` sang Render. | Cookie refresh token là first-party (`SameSite=Strict`), không phải xử lý CORS có credentials từ trình duyệt. Key AI không bao giờ ra tới client. |
| **Trang công khai `/{slug}` dùng ISR.** Vercel cache 60 giây; khi xuất bản, API gọi `/api/revalidate`. | Trang vẫn tải nhanh khi Render free đang ngủ. Thay đổi hiện ra ngay sau khi xuất bản (FR-PUB-01). |
| **Một backend, trạng thái trong bộ nhớ** (rate limit, cache). | Render free chỉ có 1 instance, nên không cần Redis. Giữ chi phí 0đ. |
| **Trang công khai đọc snapshot lúc xuất bản**, không đọc bản nháp. | Sửa bản nháp không ảnh hưởng trang đang công khai (FR-PF-07). |
| **Schema zod dùng chung** (`packages/shared-types`). | API và web dùng cùng một luật kiểm tra dữ liệu, không lệch nhau. |
| **`/health` không truy vấn DB.** | Ping giữ thức Render không làm tốn giờ compute của Neon. |

## 2. Các module của API

| Module | Trách nhiệm |
|---|---|
| `auth` | Đăng ký, xác thực email, đăng nhập, GitHub OAuth, Google (OpenID Connect, tùy chọn), JWT access 15 phút, refresh token xoay vòng 30 ngày, khóa tài khoản |
| `github` | Đồng bộ hồ sơ và repo công khai, trích README, chọn dự án nổi bật |
| `ai` | Chuỗi provider dự phòng, prompt có phiên bản, lọc đầu vào, kiểm tra đầu ra, chống bịa, hạn mức, cache |
| `portfolio` | Thêm/sửa/xóa theo từng mục, khóa lạc quan theo `updatedAt`, slug, snapshot, xuất bản, revalidate |
| `cv` | Nhiều phiên bản CV, đồng bộ từ portfolio, đánh dấu đã xuất PDF |
| `share` | Link rút gọn `/s/{mã}` cho portfolio hoặc CV, đếm lượt mở |
| `upload` | Upload ảnh lên Cloudinary, kiểm tra magic bytes, tối đa 5 MB |
| `analytics` | Nhận beacon lượt xem, thống kê theo ngày, dọn dữ liệu cũ |
| `account` | Xuất dữ liệu cá nhân, xóa tài khoản (xóa mềm, xóa vĩnh viễn sau thời gian lưu giữ) |
| `admin` | Số liệu tổng quan, khóa người dùng, ẩn portfolio, nhật ký kiểm duyệt |
| `notification` | Thông báo trong ứng dụng (module global) |
| `mail` | Gửi email qua Resend; ở dev in email ra log |
| `common`, `config` | Bộ lọc lỗi, logger che dữ liệu nhạy cảm, kiểm tra biến môi trường bằng zod, crypto |

## 3. Mô hình dữ liệu

```mermaid
erDiagram
  User ||--o| GithubProfile : has
  GithubProfile ||--o{ GithubRepo : syncs
  User ||--o{ Portfolio : owns
  Portfolio ||--o{ PortfolioSection : "7 sections"
  Portfolio ||--o{ PortfolioSnapshot : "publish copies"
  Portfolio ||--o{ ViewLog : "views"
  User ||--o{ Cv : owns
  User ||--o{ ShortLink : owns
  Portfolio ||--o| ShortLink : "link"
  Cv ||--o| ShortLink : "link"
  User ||--o{ AiGeneration : "AI calls"
  User ||--o{ Notification : receives
  User ||--o{ ModerationLog : "admin actions"
  User ||--o{ RefreshToken : sessions
  User ||--o{ AuthToken : "verify/reset"
  Template ||--o{ Portfolio : styles
  Template ||--o{ Cv : styles
```

**Các ràng buộc quan trọng** (định nghĩa trong `apps/api/prisma/schema.prisma` và các migration):

- Email lưu chữ thường và là duy nhất. Slug là duy nhất và có CHECK constraint bắt buộc chữ thường.
- `short_links` có CHECK `num_nonnulls(portfolio_id, cv_id) = 1`: mỗi link trỏ tới đúng một đích.
- Chỉ lưu hash (SHA-256) của refresh token và token một lần. Token GitHub mã hóa AES-256-GCM.
- `view_logs` không lưu IP, user agent hay danh tính người xem, chỉ lưu tên miền nguồn truy cập.
- `moderation_logs` lưu id mục tiêu ở dạng cột thường (không khóa ngoại), để nhật ký còn lại sau khi đối tượng bị xóa.

## 4. Các luồng chính

### 4.1. Đăng nhập và giữ phiên

```mermaid
sequenceDiagram
  participant B as Trình duyệt
  participant W as Next.js (Vercel)
  participant A as API (Render)
  B->>W: POST /api/auth/login
  W->>A: proxy
  A-->>B: accessToken (JSON, giữ trong bộ nhớ) + cookie devhub_rt (httpOnly, Strict, path=/api/auth)
  Note over B: Tải lại trang thì mất access token trong bộ nhớ
  B->>W: POST /api/auth/refresh (kèm cookie)
  W->>A: proxy
  A-->>B: access token mới + refresh token mới (token cũ bị đánh dấu đã xoay)
  Note over A: Dùng lại token đã xoay → thu hồi cả họ token (phát hiện token bị đánh cắp)
```

### 4.2. AI sinh nội dung

```mermaid
flowchart TD
  R[POST /ai/generate] --> C{Có trong cache<br/>theo inputHash?<br/>bỏ qua nếu fresh}
  C -- có, miễn phí --> OUT
  C -- không --> Q{Còn hạn mức<br/>người dùng và ngày?}
  Q -- không --> RULES[Bộ quy tắc]
  Q -- có --> S[Lọc đầu vào: bỏ key, email, chỉ dẫn lạ]
  S --> G[Gemini]
  G -- lỗi / timeout / đầu ra sai --> GR[Groq]
  GR -- lỗi --> RULES
  G --> V[Kiểm tra schema, canary, chống bịa]
  GR --> V
  V -- không đạt --> RULES
  V -- đạt --> OUT[Bản nháp chờ người dùng duyệt]
  RULES --> OUT
  OUT --> LOG[(ai_generations)]
```

### 4.3. Xuất bản và trang công khai

1. Editor tự lưu từng mục (`PUT /portfolios/:id/sections/:type` kèm `updatedAt`). Nếu hai tab cùng sửa, tab sau nhận 409 và được giữ bản tạm.
2. `POST /portfolios/:id/publish` kiểm tra điều kiện (có tên, có ít nhất một dự án), tạo snapshot, đặt `published + isPublic`, rồi gọi revalidate.
3. `/{slug}` (ISR) đọc `GET /public/portfolios/:slug`. API chỉ trả dữ liệu khi portfolio đã xuất bản, đang công khai, không bị ẩn và chủ sở hữu đang hoạt động.
4. Trình duyệt người xem gửi beacon `POST /public/portfolios/:slug/views`, mỗi trình duyệt một lần mỗi ngày. Lượt xem của chủ sở hữu bị bỏ qua.

### 4.4. Kiểm duyệt

Admin ẩn portfolio kèm lý do → trang công khai trả 404 → chủ sở hữu nhận thông báo có lý do và không công khai lại được cho tới khi admin bỏ ẩn. Khóa người dùng thì thu hồi phiên và gỡ mọi trang công khai của họ. Mọi thao tác được ghi vào `moderation_logs`.

## 5. Môi trường và deploy

| Môi trường | Web | API | Database |
|---|---|---|---|
| Dev | `next dev` :3000 | `nest start --watch` :4000 | Neon branch dev |
| CI | build | build + test | Postgres 17 container (dữ liệu bỏ đi sau khi chạy) |
| Production | Vercel | Render (Singapore, free) | Neon branch `main` |

Quy trình: PR → CI (gitleaks, audit, typecheck, lint, unit, API e2e, test trình duyệt, build, quét bundle) → merge `main` → duyệt trong environment `production` → deploy Vercel và gọi deploy hook của Render. Migration chạy trong bước build của Render (`prisma migrate deploy`), chỉ dùng migration bổ sung, không phá dữ liệu cũ.
