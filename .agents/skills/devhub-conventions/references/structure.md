# Cấu trúc & quy ước

Phần "đã có" lấy từ repo. Bên trong `src/` của từng app chưa được xác minh, hãy xem thực tế trước khi thêm file và theo mẫu đang có.

## Sơ đồ monorepo (đã có)

```
devhub/
├── apps/
│   ├── web/            @devhub/web        Next.js (port 3000)
│   └── api/            @devhub/api        NestJS (port 4000)
├── packages/
│   └── shared-types/   @devhub/shared-types
├── tasks/
│   ├── prd-devhub.md   PRD
│   └── prd.json        danh sách story cho ralph
├── .env.example
├── .prettierrc  .prettierignore  .gitignore
├── package.json  package-lock.json  turbo.json
```

Ngoài `devhub/`: `.agents/skills/`, `AI-Design/` (thiết kế giao diện tham khảo, có `DESIGN.md`), `AI-SDLC/`, các tài liệu PRD/SRS.

## Nên đặt gì ở đâu

| Loại code | Vị trí |
|---|---|
| Giao diện, trang, route Next.js, hook, store zustand | `apps/web` |
| Logic nghiệp vụ, truy cập database, job nền, gọi GitHub/AI/R2 | `apps/api` |
| Kiểu TypeScript dùng ở cả web và api (DTO, enum trạng thái, hình dạng response) | `packages/shared-types` |
| Hàm tiện ích chỉ dùng trong một app | Ngay trong app đó, không đưa lên `packages/` |
| Package mới | `packages/<tên>`, tên `@devhub/<tên>`, có script `typecheck` |

Chỉ tạo package dùng chung khi **ít nhất hai nơi** cùng dùng.

## Đặt tên

| Đối tượng | Quy ước |
|---|---|
| File, thư mục | `kebab-case` (vd: `portfolio-card.tsx`, `github-sync.processor.ts`) |
| Component React, class NestJS | `PascalCase` |
| Hàm, biến | `camelCase` |
| Hằng số, biến môi trường | `UPPER_SNAKE_CASE` |
| Bảng/cột database | `snake_case` (khớp tên trường trong SRS: `user_id`, `created_at`) |
| Enum | Giá trị tiếng Anh, thống nhất với `devhub-domain-rules` |
| Package | `@devhub/<tên>` |
| Mã story | `US-xxx` theo `tasks/prd.json` |

## Web (`apps/web`)

- Mặc định dùng Server Component; chỉ thêm `'use client'` khi cần state, sự kiện, hook trình duyệt.
- Form: `react-hook-form` + `zod`; schema zod nên dựa trên kiểu từ `shared-types` khi có thể.
- State phía client: `zustand`, chỉ cho state thực sự dùng chung nhiều component.
- UI: Radix + Tailwind + CVA, hàm `cn()` (clsx + tailwind-merge) để gộp class. Icon từ `lucide-react`.
- Giao diện tham khảo nằm trong `AI-Design/`; dùng kèm `taste-skill`.
- Gọi API qua `NEXT_PUBLIC_API_URL`; không hard-code URL.
- Auth: NextAuth v5 giữ phiên người dùng; mọi request cần quyền gửi token tới api, không dựng cơ chế đăng nhập thứ hai.

## API (`apps/api`)

- Chia theo **module NestJS theo tính năng** (auth, github, ai, cv, portfolio, export...), mỗi module có controller, service, DTO.
- Validate input ở biên (DTO/pipe). Không tin dữ liệu từ client.
- Truy cập database chỉ qua Prisma. Đổi schema phải có migration (`db:migrate`), không sửa tay database.
- Việc chậm hoặc gọi bên ngoài (đồng bộ GitHub, gọi AI, render PDF) chạy **bất đồng bộ qua BullMQ**, request trả về nhanh kèm trạng thái job.
- Xử lý rate limit của GitHub và lỗi AI một cách nhẹ nhàng: thử lại có giới hạn, fallback Gemini khi OpenAI lỗi, không làm sập request.
- Kiểu ESM (`"type": "module"`): import nội bộ cần đúng quy tắc ESM của dự án (xem file hiện có).
- Test bằng Vitest (`npm run test`), file test đặt theo mẫu đang có trong `apps/api`.
- Mọi endpoint dữ liệu người dùng kiểm tra quyền sở hữu theo `user_id` của người đăng nhập.
- Không log token, mật khẩu, nội dung CV nguyên văn.

## Biến môi trường

Danh sách hiện có trong `.env.example` theo nhóm: DATABASE, AUTH (NextAuth + GitHub OAuth), BACKEND API và JWT (`JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`), REDIS, AI (OpenAI, Gemini), R2, GITHUB API, APP CONFIG (`FRONTEND_URL`, `NEXT_PUBLIC_API_URL`).

Quy tắc: thêm biến mới => cập nhật `.env.example` cùng lúc; biến cho trình duyệt phải có tiền tố `NEXT_PUBLIC_` và không chứa bí mật.

## Git

Nhánh: `feature/<tên>`, `fix/<tên>`; riêng ralph dùng nhánh trong `prd.json` (hiện là `ralph/devhub-mvp`) (*).
Commit: Conventional Commits, kèm mã story, ví dụ `feat(auth): github oauth login (US-001)`.
Mỗi commit nên nhỏ, đi cùng một story.