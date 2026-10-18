# Definition of Done

Một task/story chỉ được coi là xong khi đạt **tất cả** mục áp dụng. Với ralph: chỉ đặt `"passes": true` trong `tasks/prd.json` khi đã qua checklist này.

## 1. Bắt buộc cho mọi thay đổi code

Chạy ở thư mục `devhub/`:

- [ ] `npm run typecheck` không lỗi
- [ ] `npm run lint` không lỗi mới
- [ ] `npm run test` đạt (nếu thay đổi có test hoặc đụng logic đã có test)
- [ ] `npm run build` thành công (bắt buộc với thay đổi lớn hoặc đụng cấu hình)
- [ ] `npm run format` đã chạy, không còn khác biệt định dạng
- [ ] Mọi tiêu chí nghiệm thu của story đều đã được kiểm chứng, không chỉ "code đã viết"
- [ ] Không còn `console.log` gỡ lỗi, code chết, hay `TODO` không kèm ghi chú
- [ ] Không có secret trong code, log hay commit

Lưu ý: hiện `apps/web` chưa có script `test`. Nếu story cần test giao diện, nêu rõ và thống nhất cách làm trước khi tự thêm công cụ.

## 2. Nếu thay đổi API (`apps/api`)

- [ ] Input được validate (DTO/pipe), lỗi trả mã HTTP và thông điệp phù hợp
- [ ] Endpoint có kiểm tra xác thực và quyền sở hữu
- [ ] Kiểu request/response dùng chung đã cập nhật trong `packages/shared-types`
- [ ] Việc chậm/bên ngoài chạy qua BullMQ, có trạng thái và xử lý lỗi
- [ ] Có test cho luồng chính và ít nhất một luồng lỗi

## 3. Nếu thay đổi database

- [ ] Có migration Prisma, chạy được trên database trống
- [ ] Tên bảng/cột theo `snake_case`, khớp `devhub-domain-rules`
- [ ] Đã xét dữ liệu hiện có (giá trị mặc định, không phá dữ liệu cũ)

## 4. Nếu thay đổi giao diện (`apps/web`)

- [ ] Hiển thị đúng ở mobile 360px và desktop >= 1280px
- [ ] Có đủ trạng thái: đang tải, lỗi, rỗng, thành công
- [ ] Đạt các mục trong `references/i18n-a11y.md`
- [ ] Đã so khớp với thiết kế tham khảo trong `AI-Design/` (nếu có trang tương ứng)

## 5. Nếu thay đổi biến môi trường hoặc phụ thuộc

- [ ] `.env.example` đã cập nhật
- [ ] Thư viện mới có lý do rõ ràng, đã nêu trong mô tả thay đổi

## 6. Ghi nhận

- [ ] Commit có mã story (`US-xxx`)
- [ ] Nếu có giả định chưa chắc, ghi rõ trong mô tả hoặc `notes` của story
- [ ] Cập nhật `passes` và ghi chú ngắn về điều đã học vào nơi ralph dùng (xem `ralph/SKILL.md`)