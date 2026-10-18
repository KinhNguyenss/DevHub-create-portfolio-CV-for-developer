# Xác thực & bảo mật (FR-AUTH-01..07, UC-01, NFR-04, NFR-05)

## Chức năng
| Mã | Chức năng | Quy tắc chính |
|---|---|---|
| FR-AUTH-01 | Đăng ký | Kiểm tra email chưa tồn tại, hash mật khẩu, tạo User `unverified`, gửi email xác thực trong <= 2 phút |
| FR-AUTH-02 | Xác thực email | Token hợp lệ và còn hạn <= 24 giờ, chuyển `active`. Hết hạn thì cho "Gửi lại email xác thực" |
| FR-AUTH-03 | Đăng nhập | Sinh JWT access token + refresh token. **Sai quá 5 lần liên tiếp => khóa 15 phút** |
| FR-AUTH-04 | SSO Google/GitHub | Xác thực OAuth, tạo hoặc liên kết tài khoản. **Bỏ qua bước xác thực email** (UC-01 luồng 3a) |
| FR-AUTH-05 | Quên/đặt lại mật khẩu | Token reset hạn **1 giờ**, dùng một lần (vô hiệu sau khi dùng) |
| FR-AUTH-06 | Cập nhật hồ sơ | Họ tên, ảnh đại diện, mật khẩu mới (tùy chọn) |
| FR-AUTH-07 | Xóa tài khoản | Yêu cầu nhập lại mật khẩu; soft-delete; lên lịch xóa vĩnh viễn sau thời gian giữ lại (*); hủy xuất bản mọi Portfolio |

## Luồng UC-01 (Đăng ký)
Chính: nhập thông tin -> kiểm tra email/độ mạnh mật khẩu -> tạo tài khoản + gửi mail -> bấm link -> kích hoạt -> chuyển vào trang tạo Portfolio đầu tiên.
Ngoại lệ: email đã tồn tại (gợi ý đăng nhập/khôi phục mật khẩu); token hết hạn (nút gửi lại).

## Yêu cầu bảo mật (NFR-04)
- Hash mật khẩu bằng bcrypt hoặc argon2. Không lưu plaintext.
- HTTPS/TLS 1.2 trở lên cho mọi giao tiếp.
- Chống OWASP Top 10: SQL Injection, XSS, CSRF.
- Rate limiting cho đăng nhập (và nên cho cả đăng ký, quên mật khẩu, gửi lại email xác thực).
- JWT: access token ngắn hạn + refresh token dài hạn (*). Phân quyền theo vai trò: Developer, Admin; Viewer không cần tài khoản.

## Quy tắc triển khai nên tuân theo
- Thông báo lỗi đăng nhập dùng chung một câu, không tiết lộ "email không tồn tại" hay "sai mật khẩu".
- Token xác thực/reset: sinh ngẫu nhiên đủ dài, lưu dạng hash nếu có thể, kiểm tra hạn và trạng thái đã dùng.
- Không bao giờ trả `password_hash` hoặc token nội bộ trong response.
- Trang Admin dùng API riêng, kiểm tra vai trò Admin ở backend.
- Mọi endpoint dữ liệu người dùng phải kiểm tra quyền sở hữu (`user_id` khớp).

## Bảo vệ dữ liệu cá nhân (NFR-05)
Tuân thủ Nghị định 13/2023/NĐ-CP: có chức năng **xuất** và **xóa** dữ liệu cá nhân theo yêu cầu người dùng. Chỉ thu thập dữ liệu thực sự cần thiết.

## Ghi log (NFR-11)
Ghi log đăng nhập (thành công/thất bại), xóa tài khoản. Không ghi mật khẩu, token vào log.