---
name: devhub-domain-rules
description: Quy tắc nghiệp vụ và mô hình dữ liệu của DevHub (nền tảng Portfolio & CV cho lập trình viên). Dùng khi viết, sửa, review hoặc test code liên quan đến User, Portfolio, CV, Template, slug, xuất bản, xuất PDF, đăng ký/đăng nhập, gói Free/Premium, thanh toán, lượt xem.
---

# DevHub Domain Rules

Nguồn gốc: SRS-DEVHUB-2026-001 v1.0. Mục có dấu (*) là giả định chưa được Product Owner/Architect xác nhận.

## Luật bắt buộc (không được vi phạm)

1. **Slug** của Portfolio duy nhất toàn hệ thống, KHÔNG phân biệt hoa/thường. Luôn chuẩn hóa về chữ thường trước khi lưu và so sánh.
2. **Premium chỉ được kích hoạt** sau khi có bản ghi Payment với trạng thái "thành công", xác nhận qua **webhook** của cổng thanh toán. Không bao giờ tin vào redirect/callback phía client.
3. **Xóa tài khoản là soft-delete.** Khi User bị xóa: chặn đăng nhập, mọi Portfolio của họ chuyển sang ẩn/riêng tư ngay.
4. **Mẫu Premium** (`is_premium = true`) phải kiểm tra quyền ở **backend** khi tạo Portfolio/CV. Không chỉ ẩn ở giao diện.
5. **Mật khẩu** chỉ lưu dạng hash (bcrypt/argon2). Không log, không trả về trong API.
6. **Portfolio công khai** phục vụ từ bản **snapshot** lúc xuất bản, không đọc trực tiếp từ bản nháp.
7. **Một User có nhiều Portfolio và nhiều CV** (1-nhiều). Mọi truy vấn dữ liệu của người dùng phải lọc theo `user_id` của người đang đăng nhập.
8. **Thao tác quan trọng phải ghi log:** đăng nhập, thanh toán, xuất bản, xóa tài khoản (NFR-11).

## Trạng thái chính (enum)

| Thực thể | Giá trị |
|---|---|
| User.status | unverified, active, locked, deleted |
| User.subscription_tier | free, premium |
| User.auth_provider | local, google, github |
| Portfolio.status | draft, published, hidden |
| Payment.payment_status | pending, success, failed, refunded |

(*) SRS viết bằng tiếng Việt ("chưa xác thực", "đã kích hoạt"...). Trong code nên dùng giá trị tiếng Anh như bảng trên, hiển thị tiếng Việt qua i18n.

## Chọn tài liệu chi tiết (chỉ đọc file đang cần)

| Đang làm việc với | Đọc |
|---|---|
| Trường dữ liệu, kiểu, khóa ngoại | `references/data-dictionary.md` |
| Ràng buộc toàn vẹn, quy tắc chéo giữa các thực thể | `references/invariants.md` |
| Đăng ký, đăng nhập, SSO, reset mật khẩu, xóa tài khoản, bảo mật | `references/auth-security.md` |
| Gói Free/Premium, thanh toán, khóa mẫu Premium, hóa đơn | `references/billing-premium.md` |
| Tạo/sửa Portfolio, CV, xuất bản, PDF, QR, lượt xem | `references/publish-export.md` |

## Cách dùng khi code

- Trước khi thêm/sửa trường hoặc bảng: đối chiếu `data-dictionary.md`. Nếu cần trường mới, nêu rõ đây là mở rộng so với SRS.
- Mỗi thay đổi nên ghi mã FR/UC liên quan (vd: `FR-PUB-01`) trong commit hoặc task.
- Khi gặp mục có dấu (*) mà phải quyết định: chọn phương án đơn giản nhất, ghi chú giả định rõ ràng trong code/PR, không tự ý chốt như yêu cầu chính thức.