---
name: devhub-domain-rules
description: Quy tắc nghiệp vụ và mô hình dữ liệu của DevHub (nền tảng Portfolio & CV cho lập trình viên). Dùng khi viết, sửa, review hoặc test code liên quan đến User, Portfolio, CV, Template, slug, xuất bản, xuất PDF, đăng ký/đăng nhập, lượt xem, AI sinh nội dung.
---

# DevHub Domain Rules

Nguồn gốc: SRS-DEVHUB-2026-001 v1.0. Mục có dấu (*) là giả định chưa được Product Owner/Architect xác nhận.

## Phạm vi đã loại bỏ (chốt ngày 05/12/2026)

DevHub **miễn phí hoàn toàn, không có gói Premium**. Các yêu cầu sau của SRS không làm:
- FR-BIL-01, FR-BIL-02, FR-BIL-03 (bảng giá, thanh toán, hóa đơn) và UC-07 (nâng cấp Premium).
- FR-TPL-03 (khóa mẫu Premium): mọi mẫu đều dùng được.
- FR-PUB-02 (tên miền riêng, vốn chỉ dành cho Premium).
- Thực thể `Subscription`, `Payment`, trường `User.subscription_tier`, `Template.is_premium`.

Không thêm lại các thành phần trên, không hiển thị nhãn "PRO"/"Premium" hay bảng giá trên giao diện. Nếu có yêu cầu mới liên quan đến thu phí, hỏi người dùng trước.

## Luật bắt buộc (không được vi phạm)

1. **Slug** của Portfolio duy nhất toàn hệ thống, KHÔNG phân biệt hoa/thường. Luôn chuẩn hóa về chữ thường trước khi lưu và so sánh.
2. **Xóa tài khoản là soft-delete.** Khi User bị xóa: chặn đăng nhập, mọi Portfolio của họ chuyển sang ẩn/riêng tư ngay.
3. **Mật khẩu** chỉ lưu dạng hash (bcrypt/argon2). Không log, không trả về trong API.
4. **Portfolio công khai** phục vụ từ bản **snapshot** lúc xuất bản, không đọc trực tiếp từ bản nháp.
5. **Một User có nhiều Portfolio và nhiều CV** (1-nhiều). Mọi truy vấn dữ liệu của người dùng phải lọc theo `user_id` của người đang đăng nhập.
6. **Thao tác quan trọng phải ghi log:** đăng nhập, xuất bản, xóa tài khoản, kiểm duyệt nội dung, lệnh gọi AI (NFR-11). Không ghi mật khẩu, token, API key.
7. **Nội dung AI là bản nháp:** chỉ đưa vào Portfolio/CV khi người dùng chấp nhận. Kỹ năng và con số do AI sinh phải có căn cứ trong dữ liệu GitHub.

## Trạng thái chính (enum)

| Thực thể | Giá trị |
|---|---|
| User.status | unverified, active, locked, deleted |
| User.auth_provider | local, google, github |
| Portfolio.status | draft, published, hidden |

(*) SRS viết bằng tiếng Việt ("chưa xác thực", "đã kích hoạt"...). Trong code nên dùng giá trị tiếng Anh như bảng trên, hiển thị tiếng Việt qua i18n.

## Chọn tài liệu chi tiết (chỉ đọc file đang cần)

| Đang làm việc với | Đọc |
|---|---|
| Trường dữ liệu, kiểu, khóa ngoại | `references/data-dictionary.md` |
| Ràng buộc toàn vẹn, quy tắc chéo giữa các thực thể | `references/invariants.md` |
| Đăng ký, đăng nhập, SSO, reset mật khẩu, xóa tài khoản, bảo mật | `references/auth-security.md` |
| Tạo/sửa Portfolio, CV, xuất bản, PDF, QR, lượt xem | `references/publish-export.md` |

## Cách dùng khi code

- Trước khi thêm/sửa trường hoặc bảng: đối chiếu `data-dictionary.md`. Nếu cần trường mới, nêu rõ đây là mở rộng so với SRS.
- Mỗi thay đổi nên ghi mã FR/UC liên quan (vd: `FR-PUB-01`) trong commit hoặc task.
- Khi gặp mục có dấu (*) mà phải quyết định: chọn phương án đơn giản nhất, ghi chú giả định rõ ràng trong code/PR, không tự ý chốt như yêu cầu chính thức.