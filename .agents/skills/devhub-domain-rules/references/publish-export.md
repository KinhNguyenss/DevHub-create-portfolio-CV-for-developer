# Portfolio, CV, xuất bản & xuất PDF (FR-PF, FR-CV, FR-PUB, UC-02/03/04)

## Portfolio (FR-PF-01..08)
| Mã | Chức năng | Quy tắc chính |
|---|---|---|
| FR-PF-01 | Chọn mẫu | Tạo Portfolio draft từ `template_id`, khởi tạo cấu trúc mặc định |
| FR-PF-02 | Nhập nội dung theo khối | Validate độ dài, kiểu dữ liệu; khối: giới thiệu, kỹ năng, kinh nghiệm, học vấn, dự án, chứng chỉ, liên hệ |
| FR-PF-03 | Tải ảnh | jpg/png/webp, tối đa 5MB (*); nén/resize, lưu object storage, trả URL |
| FR-PF-04 | Sắp xếp kéo-thả | Cập nhật `order_index`, preview đổi ngay |
| FR-PF-05 | Tùy biến giao diện | Lưu vào `theme_config` (màu, phông, sáng/tối) |
| FR-PF-06 | Auto-save | Debounce ~3-5 giây (*) hoặc khi rời ô nhập |
| FR-PF-07 | Xem trước | Desktop/mobile, không ảnh hưởng bản đã xuất bản |
| FR-PF-08 | Nhân bản | Sao chép nội dung, slug mới, trạng thái draft |

UC-02: nếu chọn mẫu Premium khi là Free => chuyển UC-07. Mất mạng khi nhập => lưu tạm ở trình duyệt, đồng bộ lại khi có mạng.

## CV (FR-CV-01..06)
| Mã | Chức năng | Quy tắc chính |
|---|---|---|
| FR-CV-01 | Chọn mẫu CV | Tạo CV draft theo cấu trúc mẫu |
| FR-CV-02 | Nhập theo mục | Cá nhân, mục tiêu, kỹ năng, kinh nghiệm, học vấn, dự án, chứng chỉ, giải thưởng |
| FR-CV-03 | Đồng bộ từ Portfolio | Mapping kỹ năng/kinh nghiệm/dự án; sau đó người dùng sửa tự do |
| FR-CV-04 | Xuất PDF | Render **phía server** (*); trả link tải; cập nhật `last_exported_at` |
| FR-CV-05 | Gợi ý ATS | Đối chiếu từ khóa phổ biến theo lĩnh vực (*), trả danh sách mục thiếu |
| FR-CV-06 | Nhiều phiên bản | Mỗi phiên bản là một bản ghi CV riêng, hiển thị trong dashboard |

UC-04 ngoại lệ: lỗi render PDF => báo lỗi và cho thử lại. Kết quả PDF phải đúng nội dung và bố cục theo mẫu.

## Xuất bản & chia sẻ (FR-PUB-01..05)
| Mã | Chức năng | Quy tắc chính |
|---|---|---|
| FR-PUB-01 | Xuất bản | Kiểm tra slug duy nhất (không phân biệt hoa/thường); sinh slug mặc định nếu trống; status -> published; **tạo snapshot công khai**; URL `devhub.io/{slug}` hoạt động trong **<= 30 giây** |
| FR-PUB-02 | Tên miền riêng (Premium) | Xác minh DNS TXT (*), cấu hình trỏ về Portfolio |
| FR-PUB-03 | Bật/tắt công khai | `is_public = false` => URL trả 404/403 ngay lập tức |
| FR-PUB-04 | Link rút gọn + QR | Mã rút gọn duy nhất, sinh ảnh QR; dùng được cho Portfolio hoặc CV |
| FR-PUB-05 | Thống kê lượt xem | Ghi ViewLog kèm nguồn cơ bản, tổng hợp theo ngày, hiển thị biểu đồ trong dashboard |

UC-03: điều kiện tiên quyết là có thông tin cá nhân và >= 1 dự án (*). Slug trùng => thông báo và gợi ý slug khác.

## Quy tắc triển khai
1. **Snapshot:** trang công khai đọc từ snapshot, sửa bản nháp không làm lộ nội dung chưa xuất bản. Xuất bản lại thì tạo snapshot mới.
2. **Chuẩn hóa slug:** chữ thường, ký tự an toàn cho URL, độ dài tối đa 100. Có danh sách slug dành riêng (vd: admin, api, login...) (*).
3. **Upload ảnh:** kiểm tra loại file thật (không chỉ phần mở rộng), giới hạn dung lượng, đặt tên file ngẫu nhiên.
4. **Auto-save** không được ghi đè dữ liệu mới hơn bằng dữ liệu cũ khi mạng chập chờn (dùng `updated_at`/phiên bản).
5. **ViewLog:** không ghi lượt xem của chính chủ sở hữu (*), tránh lưu thông tin cá nhân của Viewer không cần thiết (NFR-05).
6. **Hiệu năng trang công khai:** tải xong <= 3 giây (NFR-01), nên phục vụ qua CDN. Trang công khai phải đạt WCAG 2.1 AA cơ bản (NFR-09) và responsive từ 360px.
7. **Cấm công khai** khi Portfolio bị `hidden` (Admin) hoặc chủ sở hữu bị xóa/khóa.