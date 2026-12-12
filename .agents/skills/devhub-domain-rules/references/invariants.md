# Ràng buộc toàn vẹn & quy tắc chéo (SRS mục 6.3 + các FR)

## Ràng buộc dữ liệu
| # | Quy tắc | Nguồn |
|---|---|---|
| I-01 | 1 User có nhiều Portfolio và nhiều CV | 6.3 |
| I-02 | `Portfolio.slug` duy nhất toàn hệ thống, không phân biệt hoa/thường | 6.3 |
| I-03 | User soft-delete => mọi Portfolio liên quan chuyển riêng tư/ẩn khỏi công khai | 6.3, FR-AUTH-07 |
| I-04 | ~~Gói `premium_*` chỉ kích hoạt khi có Payment `success`~~ — đã loại bỏ cùng Premium | 6.3, FR-BIL-02 |
| I-05 | `User.email` duy nhất | 6.2 |
| I-06 | Slug sinh mặc định nếu người dùng không nhập; nếu trùng thì báo lỗi và gợi ý slug khác | FR-PUB-01, UC-03 |

## Quy tắc trạng thái
- **Portfolio:** draft -> published -> hidden. Đặt `is_public = false` thì URL công khai trả 404/403 (FR-PUB-03). `hidden` do Admin kiểm duyệt (FR-ADM-02) và chủ sở hữu phải nhận thông báo.
- **User:** unverified -> active (sau xác thực email hoặc SSO). `locked` do Admin hoặc do đăng nhập sai quá 5 lần (khóa 15 phút). `deleted` là soft-delete, không đăng nhập lại được.

## Quy tắc chéo giữa các module
1. **Mọi mẫu đều dùng được** cho mọi người dùng. Không có kiểm tra gói (FR-TPL-03 và UC-02 luồng 2a đã loại bỏ).
2. **Không có tên miền riêng.** Portfolio chỉ phục vụ qua URL dạng `{domain-của-app}/{slug}` (FR-PUB-02 đã loại bỏ).
3. **Xuất bản** yêu cầu nội dung tối thiểu: thông tin cá nhân + ít nhất 1 dự án (*) (UC-03).
4. **Nhân bản Portfolio** tạo bản ghi mới ở trạng thái draft với slug mới, độc lập hoàn toàn với bản gốc (FR-PF-08).
5. **Đồng bộ Portfolio -> CV** chỉ điền sẵn dữ liệu (kỹ năng, kinh nghiệm, dự án); sau đó CV độc lập, người dùng sửa tự do (FR-CV-03).
6. **Xem trước (preview)** không được ảnh hưởng dữ liệu đã xuất bản (FR-PF-07).
7. **Giới hạn chống lạm dụng** (số Portfolio/CV tối đa mỗi người, số lần gọi AI mỗi ngày): áp dụng như nhau cho mọi người dùng, đặt thành cấu hình, không hard-code.

## Việc phải ghi log (NFR-11)
Đăng nhập, xuất bản, xóa tài khoản, kiểm duyệt nội dung (kèm lý do), lệnh gọi AI.