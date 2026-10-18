# Ràng buộc toàn vẹn & quy tắc chéo (SRS mục 6.3 + các FR)

## Ràng buộc dữ liệu
| # | Quy tắc | Nguồn |
|---|---|---|
| I-01 | 1 User có nhiều Portfolio và nhiều CV | 6.3 |
| I-02 | `Portfolio.slug` duy nhất toàn hệ thống, không phân biệt hoa/thường | 6.3 |
| I-03 | User soft-delete => mọi Portfolio liên quan chuyển riêng tư/ẩn khỏi công khai | 6.3, FR-AUTH-07 |
| I-04 | Gói `premium_*` chỉ kích hoạt khi có Payment `success` | 6.3, FR-BIL-02 |
| I-05 | `User.email` duy nhất | 6.2 |
| I-06 | Slug sinh mặc định nếu người dùng không nhập; nếu trùng thì báo lỗi và gợi ý slug khác | FR-PUB-01, UC-03 |

## Quy tắc trạng thái
- **Portfolio:** draft -> published -> hidden. Đặt `is_public = false` thì URL công khai trả 404/403 (FR-PUB-03). `hidden` do Admin kiểm duyệt (FR-ADM-02) và chủ sở hữu phải nhận thông báo.
- **User:** unverified -> active (sau xác thực email hoặc SSO). `locked` do Admin hoặc do đăng nhập sai quá 5 lần (khóa 15 phút). `deleted` là soft-delete, không đăng nhập lại được.
- **Subscription/Payment:** chỉ chuyển user sang premium khi webhook báo thành công. Hết hạn `end_date` thì quay về free (*).

## Quy tắc chéo giữa các module
1. **Chọn mẫu Premium khi là Free** => từ chối ở backend, trả mã lỗi để UI chuyển sang trang nâng cấp (FR-TPL-03, UC-02 luồng 2a).
2. **Tên miền riêng** chỉ dành cho Premium và phải xác minh quyền sở hữu qua DNS TXT (*) (FR-PUB-02).
3. **Xuất bản** yêu cầu nội dung tối thiểu: thông tin cá nhân + ít nhất 1 dự án (*) (UC-03).
4. **Nhân bản Portfolio** tạo bản ghi mới ở trạng thái draft với slug mới, độc lập hoàn toàn với bản gốc (FR-PF-08).
5. **Đồng bộ Portfolio -> CV** chỉ điền sẵn dữ liệu (kỹ năng, kinh nghiệm, dự án); sau đó CV độc lập, người dùng sửa tự do (FR-CV-03).
6. **Xem trước (preview)** không được ảnh hưởng dữ liệu đã xuất bản (FR-PF-07).
7. **Giới hạn gói Free** (số Portfolio/CV tối đa, dung lượng): SRS chưa chốt (mục 9.1). Đặt thành cấu hình, không hard-code.

## Việc phải ghi log (NFR-11)
Đăng nhập, thanh toán, xuất bản, xóa tài khoản, kiểm duyệt nội dung (kèm lý do).