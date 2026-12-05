# Chỉ mục yêu cầu chức năng (FR) của DevHub

Nguồn: SRS-DEVHUB-2026-001 v1.0, mục 3. Cột **Phase** và **Phụ thuộc** là đề xuất của skill (không có trong SRS) để sắp thứ tự làm việc, người dùng có thể đổi.

Gợi ý các phase:
- **P0** Nền tảng: tài khoản, dữ liệu cơ bản
- **P1** Lõi sản phẩm: tạo và chỉnh sửa Portfolio/CV
- **P2** Xuất bản, xuất PDF
- ~~**P3** Thu phí~~ (đã loại bỏ cùng gói Premium ngày 05/12/2026)
- **P4** Mở rộng: tích hợp, thống kê, thông báo
- **P5** Quản trị

## AUTH - Tài khoản & xác thực
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-AUTH-01 | Đăng ký tài khoản | Email service | P0 |
| FR-AUTH-02 | Xác thực email | AUTH-01 | P0 |
| FR-AUTH-03 | Đăng nhập email/mật khẩu (JWT, khóa 15 phút sau 5 lần sai) | AUTH-02 | P0 |
| FR-AUTH-04 | Đăng nhập/đăng ký SSO Google/GitHub | AUTH-03 | P0 |
| FR-AUTH-05 | Quên/đặt lại mật khẩu | AUTH-03, Email | P0 |
| FR-AUTH-06 | Cập nhật hồ sơ | AUTH-03 | P0 |
| FR-AUTH-07 | Xóa tài khoản (soft-delete) | AUTH-03, PUB-03 | P0 (hoàn thiện ở P2) |

## TPL - Thư viện mẫu
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-TPL-01 | Hiển thị và lọc thư viện mẫu | Entity Template | P1 |
| FR-TPL-02 | Quản lý mẫu (Admin) | ADM, TPL-01 | P5 (có thể seed dữ liệu ở P1) |
| ~~FR-TPL-03~~ | ~~Đánh dấu và khóa mẫu Premium~~ | — | **Loại bỏ** |

## PF - Portfolio
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-PF-01 | Chọn mẫu, tạo Portfolio nháp | AUTH-03, TPL-01 | P1 |
| FR-PF-02 | Nhập/chỉnh sửa nội dung theo khối | PF-01 | P1 |
| FR-PF-03 | Tải lên hình ảnh | PF-02, Object storage | P1 |
| FR-PF-04 | Sắp xếp lại thứ tự khối/dự án | PF-02 | P1 |
| FR-PF-05 | Tùy biến giao diện (theme) | PF-01 | P1 |
| FR-PF-06 | Tự động lưu nháp | PF-02 | P1 |
| FR-PF-07 | Xem trước (desktop/mobile) | PF-02, TPL | P1 |
| FR-PF-08 | Nhân bản Portfolio | PF-01 | P1 (cuối) |

## CV - CV/Resume
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-CV-01 | Chọn mẫu CV | TPL-01 | P1 |
| FR-CV-02 | Nhập nội dung CV theo mục | CV-01 | P1 |
| FR-CV-03 | Đồng bộ dữ liệu Portfolio -> CV | PF-02, CV-02 | P1 (cuối) |
| FR-CV-04 | Xuất CV ra PDF | CV-02, Object storage | P2 |
| FR-CV-05 | Gợi ý tối ưu ATS | CV-02 | P4 |
| FR-CV-06 | Quản lý nhiều phiên bản CV | CV-01 | P1 |

## PUB - Xuất bản & chia sẻ
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-PUB-01 | Xuất bản Portfolio (slug, snapshot) | PF-02 | P2 |
| ~~FR-PUB-02~~ | ~~Gắn tên miền riêng (Premium)~~ | — | **Loại bỏ** |
| FR-PUB-03 | Bật/tắt trạng thái công khai | PUB-01 | P2 |
| FR-PUB-04 | Link rút gọn / QR code | PUB-01 | P2 |
| FR-PUB-05 | Thống kê lượt xem | PUB-01 | P4 |

## INT - Tích hợp bên thứ ba
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-INT-01 | Liên kết GitHub, gợi ý dự án/kỹ năng | AUTH-04, PF-02 | P4 |
| FR-INT-02 | Nhập dữ liệu từ LinkedIn/file CV cũ | CV-02, PF-02 | P4 |
| FR-INT-03 | Nhúng liên kết mạng xã hội nghề nghiệp | PF-02 | P1 (đơn giản) |

## BIL - Gói dịch vụ & thanh toán — ĐÃ LOẠI BỎ
DevHub miễn phí hoàn toàn. FR-BIL-01 (bảng giá), FR-BIL-02 (thanh toán), FR-BIL-03 (hóa đơn) không làm. Không tạo story cho các mã này.

## NOTI - Thông báo
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-NOTI-01 | Email chào mừng | AUTH-02, Email | P4 |
| FR-NOTI-02 | Thông báo trong ứng dụng | PUB-01 | P4 |

## ADM - Quản trị
| Mã | Tên | Phụ thuộc | Phase |
|---|---|---|---|
| FR-ADM-01 | Quản lý người dùng (tìm, khóa/mở khóa) | AUTH-03 | P5 |
| FR-ADM-02 | Kiểm duyệt nội dung (ẩn/gỡ Portfolio) | PUB-01, NOTI-02 | P5 |
| FR-ADM-03 | Báo cáo tổng quan hệ thống | Dữ liệu các module | P5 |

## Hạ tầng chung (không có FR riêng, cần làm sớm)
- Khởi tạo monorepo, kết nối database, migration (P0)
- Dịch vụ email, object storage, ghi log thao tác quan trọng NFR-11 (P0)
- i18n tiếng Việt/Anh (NFR-08) và responsive từ 360px (P1)

Tổng SRS: 40 FR. Sau khi bỏ Premium còn **35 FR** (AUTH 7, TPL 2, PF 8, CV 6, PUB 4, INT 3, NOTI 2, ADM 3). Loại bỏ: FR-TPL-03, FR-PUB-02, FR-BIL-01..03.