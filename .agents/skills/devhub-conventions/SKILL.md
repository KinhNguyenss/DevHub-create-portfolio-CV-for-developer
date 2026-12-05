---
name: devhub-conventions
description: Quy ước code của DevHub (monorepo Turborepo, Next.js web, NestJS api, Prisma, BullMQ). Gồm cấu trúc thư mục, đặt tên, lệnh chạy, biến môi trường, checklist hoàn thành, i18n và accessibility. Dùng khi viết, sửa, review hoặc refactor code trong repo, hoặc khi cần biết chạy lệnh build/lint/test/typecheck thế nào.
---

# DevHub Conventions

Thông tin dưới đây lấy từ cấu hình thực tế trong repo (package.json, turbo.json, .env.example, .prettierrc). Mục có dấu (*) là đề xuất, chưa phải quy ước đã chốt.

## Stack

| Lớp | Công nghệ |
|---|---|
| Monorepo | Turborepo 2, npm workspaces (`apps/*`, `packages/*`), Node >= 20, npm >= 10 |
| Web (`apps/web`) | Next.js 16, React 19, TypeScript, Tailwind CSS 4, Radix UI, CVA, zustand, react-hook-form + zod, lucide-react |
| Auth phía web | NextAuth.js v5 (GitHub OAuth) |
| API (`apps/api`) | NestJS 12 (ESM), Passport JWT, Prisma 6 (PostgreSQL/Supabase), BullMQ + Redis (Upstash) |
| AI | LangChain: OpenAI GPT-4o (chính), Gemini (dự phòng) |
| Xuất PDF | Puppeteer (phía server) |
| Lưu file | Cloudflare R2 (tương thích S3) |
| Dùng chung | `packages/shared-types` (`@devhub/shared-types`) |

## Luật bắt buộc

1. **Chạy lệnh từ thư mục `devhub/`** (gốc monorepo), dùng `npm run <script>` qua Turbo. Chỉ vào từng app khi cần chạy lệnh riêng.
2. **Kiểu dữ liệu dùng chung** giữa web và api đặt trong `packages/shared-types`, không copy kiểu giữa hai app.
3. **Không commit secret.** Mọi biến môi trường mới phải thêm vào `.env.example` kèm chú thích. Không đọc `process.env` rải rác, tập trung qua lớp config.
4. **Không tự thêm thư viện lớn** (UI kit, state manager, ORM, HTTP client khác) khi stack đã có công cụ tương đương. Cần thêm thì nêu lý do.
5. **Token GitHub và khóa AI chỉ ở server.** Không đưa vào code chạy trên trình duyệt hay biến `NEXT_PUBLIC_*`.
6. **Prettier là chuẩn định dạng:** không dấu chấm phẩy, nháy đơn, indent 2, trailing comma, rộng 100 cột, có plugin Tailwind. Chạy `npm run format`.
7. Xong việc phải qua checklist trong `references/definition-of-done.md`.

## Lệnh thường dùng (chạy ở `devhub/`)

| Việc | Lệnh |
|---|---|
| Chạy dev (web :3000, api :4000) | `npm run dev` |
| Kiểm tra kiểu | `npm run typecheck` |
| Lint | `npm run lint` |
| Test | `npm run test` |
| Build | `npm run build` |
| Định dạng | `npm run format` |
| Prisma (chạy trong `apps/api`) | `npm run db:generate`, `db:migrate`, `db:push`, `db:studio` |

## Chọn tài liệu chi tiết (chỉ đọc file đang cần)

| Đang làm việc với | Đọc |
|---|---|
| Đặt file ở đâu, đặt tên, env, quy tắc web/api/shared-types, git | `references/structure.md` |
| Kiểm tra trước khi coi một task là xong | `references/definition-of-done.md` |
| Giao diện: đa ngôn ngữ, responsive, truy cập | `references/i18n-a11y.md` |

## Khi SRS và PRD khác nhau

Repo hiện có `devhub/tasks/prd.json` (MVP: đăng nhập GitHub, lấy dữ liệu GitHub, AI sinh nội dung, builder CV/Portfolio, xuất PDF, URL công khai). SRS mô tả phạm vi rộng hơn (email/mật khẩu, Google SSO, quản trị...). Gói Premium và thanh toán trong SRS **đã bị loại bỏ**, không làm (xem `devhub-domain-rules`). **Phạm vi đang làm là `prd.json`.** Phần SRS chưa nằm trong `prd.json` chỉ là định hướng sau này. Khi có mâu thuẫn, hỏi người dùng thay vì tự chọn.