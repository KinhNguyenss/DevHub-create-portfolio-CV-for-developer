## Mục tiêu

<!-- Thay đổi gì, vì sao. Ghi mã yêu cầu nếu có, ví dụ FR-PF-07. -->

## Thay đổi chính

-

## Kiểm thử

- [ ] `npx turbo run typecheck lint test build` đạt
- [ ] API e2e (`npm run test:e2e -w @devhub/api`) đạt nếu đổi API hoặc schema
- [ ] Test trình duyệt (`npm run test:browser -w @devhub/e2e`) đạt nếu đổi luồng chính
- [ ] Đã thêm/cập nhật test cho hành vi mới

## Checklist

- [ ] Không có key, mật khẩu, URL database trong code, log hay ảnh chụp
- [ ] Biến môi trường mới đã thêm vào `.env.example`, `render.yaml` và README (không có giá trị thật)
- [ ] Migration Prisma không xóa dữ liệu, hoặc đã ghi rõ cách chuyển dữ liệu
- [ ] Input mới được kiểm tra bằng schema zod trong `@devhub/shared-types`
- [ ] Cập nhật `docs/api.md`, `docs/test-report.md`, `CHANGELOG.md` nếu cần
