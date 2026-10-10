# Gói dịch vụ & thanh toán (FR-BIL-01..03, FR-TPL-03, UC-07)

## Chức năng
| Mã | Chức năng | Quy tắc chính |
|---|---|---|
| FR-BIL-01 | Bảng so sánh gói Free/Premium | Đọc từ cấu hình gói, không hard-code trong UI |
| FR-BIL-02 | Thanh toán nâng cấp | Gọi API cổng thanh toán; **kích hoạt Premium chỉ khi nhận webhook thành công** |
| FR-BIL-03 | Gửi hóa đơn | Email hóa đơn trong <= 5 phút sau giao dịch thành công |
| FR-TPL-03 | Khóa mẫu Premium | Cờ `is_premium`; nếu chưa nâng cấp thì chuyển hướng trang nâng cấp |

## Luồng UC-07 (Nâng cấp Premium)
Điều kiện: tài khoản đang Free.
1. Người dùng chọn "Nâng cấp".
2. Hệ thống hiển thị bảng so sánh + giá.
3. Người dùng chọn gói, nhập thanh toán qua cổng thanh toán.
4. Cổng gửi **webhook** xác nhận giao dịch.
5. Hệ thống kích hoạt Premium ngay và gửi email hóa đơn.

Ngoại lệ 3a: giao dịch thất bại => hiển thị lý do, cho thử lại hoặc đổi phương thức.

## Quy tắc triển khai
1. **Nguồn sự thật là webhook**, không phải redirect về từ trang thanh toán.
2. **Xác minh chữ ký webhook** theo tài liệu của cổng thanh toán, từ chối request không hợp lệ.
3. **Idempotent:** webhook có thể gửi lặp. Xử lý theo `payment_id`/mã giao dịch, tránh kích hoạt hoặc gửi hóa đơn hai lần.
4. Luồng cập nhật khi thành công trong **một transaction**: Payment -> `success`, tạo/cập nhật Subscription (`start_date`, `end_date`), `User.subscription_tier = premium`.
5. Giao dịch thất bại: Payment -> `failed`, không đổi tier.
6. Hoàn tiền: Payment -> `refunded`; hạ gói về free (*) theo chính sách do Product Owner chốt.
7. Hết hạn `end_date`: hạ về free bằng job định kỳ (*). Hành vi với nội dung đang dùng tính năng Premium (tên miền riêng, mẫu Premium) cần Product Owner quyết định, chưa có trong SRS.
8. Kiểm tra quyền Premium luôn ở **backend**. UI chỉ phản ánh.

## Phần chưa chốt trong SRS (mục 9.1)
- Nhà cung cấp cổng thanh toán và email cụ thể.
- Giới hạn gói Free (số Portfolio/CV, dung lượng). Hãy đặt thành config.
- Giá và chu kỳ: `premium_monthly` / `premium_yearly` (*).

## Quyền lợi theo gói (suy từ SRS)
- **Free:** dùng mẫu miễn phí, xuất bản qua `devhub.io/{slug}`.
- **Premium:** mẫu Premium, tên miền riêng (FR-PUB-02). Các quyền lợi khác chờ xác nhận.