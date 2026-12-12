# Hướng dẫn đóng góp

Tài liệu này dành cho thành viên nhóm và người muốn gửi thay đổi vào DevHub. Cách chạy dự án trên máy xem [README](README.md#chạy-trên-máy).

## Quy trình làm việc

1. Tạo nhánh từ `main` mới nhất, đặt tên theo loại thay đổi:
   - `feat/<mô-tả>`: tính năng mới
   - `fix/<mô-tả>`: sửa lỗi
   - `docs/<mô-tả>`, `chore/<mô-tả>`, `test/<mô-tả>`, `refactor/<mô-tả>`
2. Commit theo [Conventional Commits](https://www.conventionalcommits.org/): `feat: ...`, `fix(auth): ...`, `docs: ...`, `chore(deps): ...`.
3. Mở Pull Request vào `main` và điền đủ mẫu PR (mục tiêu, thay đổi, kiểm thử, checklist).
4. Nhánh `main` được bảo vệ:
   - cần 1 review đồng ý từ người khác tác giả (người duyệt mặc định ở [`.github/CODEOWNERS`](.github/CODEOWNERS));
   - các job CI `secrets`, `build`, `browser-e2e` phải xanh;
   - nhánh phải cập nhật với `main` trước khi merge.
5. Không force-push lên `main` và không viết lại lịch sử đã push.
6. Deploy production (Vercel, Render) chạy sau khi merge và cần người trong environment `production` duyệt.

## Trước khi mở PR

Trong thư mục `devhub/`:

```bash
npx turbo run typecheck lint test build
npm run test:e2e -w @devhub/api       # nếu đổi API hoặc schema Prisma (cần TEST_DATABASE_URL riêng)
npm run test:browser -w @devhub/e2e   # nếu đổi luồng chính (cần E2E_DATABASE_URL riêng)
```

Hai bộ e2e xóa và seed lại dữ liệu. Chỉ trỏ chúng vào database dành riêng cho test.

## Bảo mật và bí mật

- Bật hook chặn commit có key (làm một lần cho mỗi bản clone):

  ```bash
  git config core.hooksPath .githooks
  ```

  Hook chạy `node devhub/scripts/scan-secrets.mjs`, nên máy cần cài Node (phiên bản theo `.nvmrc`). Nếu cài thêm [gitleaks](https://github.com/gitleaks/gitleaks), hook sẽ quét bằng gitleaks trước.

- Key chỉ nằm trong `devhub/.env` (đã gitignore) và trong biến môi trường của Render/Vercel/GitHub Actions. Không đưa key vào code, log, issue, ảnh chụp hay mô tả PR.
- Không đặt key server sau tiền tố `NEXT_PUBLIC_`: biến có tiền tố này bị đóng gói vào bundle trình duyệt.
- Biến môi trường mới: thêm tên (không có giá trị thật) vào `devhub/.env.example`, `render.yaml` và README.
- Lỗ hổng bảo mật: báo riêng theo [SECURITY.md](SECURITY.md), không mở issue công khai.

## Quy ước code

- TypeScript strict ở cả API và web. Input từ người dùng được kiểm tra bằng schema zod trong `@devhub/shared-types`; sửa schema xong thì chạy `npm run build -w @devhub/shared-types`.
- Định dạng bằng Prettier (`npm run format`), lint bằng oxlint (API) và ESLint (web). Cài đặt editor theo [`.editorconfig`](.editorconfig); phiên bản Node theo [`.nvmrc`](.nvmrc).
- Migration Prisma không được xóa dữ liệu. Nếu buộc phải đổi cấu trúc, ghi rõ cách chuyển dữ liệu trong PR.
- Mỗi hành vi mới cần có test: unit test cạnh file nguồn (`*.spec.ts`), API e2e trong `apps/api/test/`, luồng trình duyệt trong `e2e/`.
- Cập nhật `docs/api.md`, `docs/test-report.md` và `CHANGELOG.md` khi thay đổi API, yêu cầu chức năng hoặc phát hành.

## Báo lỗi và đề xuất

Dùng mẫu issue có sẵn: **Báo lỗi** hoặc **Đề xuất tính năng**. Ghi mã yêu cầu (ví dụ `FR-PF-07`) nếu có.
