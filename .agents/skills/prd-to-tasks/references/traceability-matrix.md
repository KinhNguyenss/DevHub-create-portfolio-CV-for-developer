# Ma trận truy vết yêu cầu

Nguồn: SRS mục 8 và các bảng FR ở mục 3, use case ở mục 4. Dùng để kiểm tra **không sót yêu cầu** khi tách story.

Lưu ý: SRS hiện chỉ đặc tả UC-01, UC-02, UC-03, UC-04, UC-07 (không có UC-05, UC-06). Các module khác chưa có use case chi tiết, story của chúng dựa trực tiếp vào bảng FR.

**Đã loại bỏ (05/12/2026, bỏ gói Premium):** UC-07, FR-TPL-03, FR-PUB-02, FR-BIL-01..03. Các dòng này được gạch trong bảng dưới để giữ truy vết với SRS gốc, không cần story.

## FR -> BR -> UC

| FR | BR (BRD) | UC liên quan |
|---|---|---|
| FR-AUTH-01 | BR-AUTH-01 | UC-01 |
| FR-AUTH-02 | BR-AUTH-01 | UC-01 |
| FR-AUTH-03 | BR-AUTH-01 | - |
| FR-AUTH-04 | BR-AUTH-02 | UC-01 (luồng 3a) |
| FR-AUTH-05 | BR-AUTH-03 | - |
| FR-AUTH-06 | BR-AUTH-04 | - |
| FR-AUTH-07 | BR-AUTH-05 | - |
| FR-PF-01 | BR-PF-01 | UC-02 |
| FR-PF-02 | BR-PF-02 | UC-02 |
| FR-PF-03 | BR-PF-03 | UC-02 |
| FR-PF-04 | BR-PF-04 | UC-02 |
| FR-PF-05 | BR-PF-05 | UC-02 |
| FR-PF-06 | BR-PF-06 | UC-02 (ngoại lệ 5a) |
| FR-PF-07 | BR-PF-07 | UC-02 |
| FR-PF-08 | BR-PF-08 | - |
| FR-CV-01 | BR-CV-01 | UC-04 |
| FR-CV-02 | BR-CV-02 | UC-04 |
| FR-CV-03 | BR-CV-03 | UC-04 |
| FR-CV-04 | BR-CV-04 | UC-04 |
| FR-CV-05 | BR-CV-05 | - |
| FR-CV-06 | BR-CV-06 | - |
| FR-TPL-01 | BR-TPL-01 | UC-02 |
| FR-TPL-02 | BR-TPL-02 | - |
| ~~FR-TPL-03~~ | ~~BR-TPL-03~~ | Loại bỏ |
| FR-PUB-01 | BR-PUB-01 | UC-03 |
| ~~FR-PUB-02~~ | ~~BR-PUB-02~~ | Loại bỏ |
| FR-PUB-03 | BR-PUB-03 | - |
| FR-PUB-04 | BR-PUB-04 | UC-03 |
| FR-PUB-05 | BR-PUB-05 | - |
| FR-INT-01 | BR-INT-01 | - |
| FR-INT-02 | BR-INT-02 | - |
| FR-INT-03 | BR-INT-03 | - |
| FR-ADM-01 | BR-ADM-01 | - |
| FR-ADM-02 | BR-ADM-02 | - |
| FR-ADM-03 | BR-ADM-03 | - |
| ~~FR-BIL-01~~ | ~~BR-BIL-01~~ | Loại bỏ (UC-07) |
| ~~FR-BIL-02~~ | ~~BR-BIL-02~~ | Loại bỏ (UC-07) |
| ~~FR-BIL-03~~ | ~~BR-BIL-03~~ | Loại bỏ (UC-07) |
| FR-NOTI-01 | BR-NOTI-01 | - |
| FR-NOTI-02 | BR-NOTI-02 | - |

## Yêu cầu phi chức năng (NFR) áp vào story nào

| NFR | Nội dung | Áp dụng cho |
|---|---|---|
| NFR-01 | Trang công khai <= 3 giây, API P95 <= 500ms (*) | PUB-01, trang công khai |
| NFR-02 | Mở rộng ngang, 10.000 người dùng đồng thời (*) | Hạ tầng, backend |
| NFR-03 | Uptime >= 99,5%/tháng | Hạ tầng |
| NFR-04 | Bảo mật: hash mật khẩu, TLS, OWASP, rate limit | Mọi story AUTH, API |
| NFR-05 | Nghị định 13/2023: xuất/xóa dữ liệu cá nhân | AUTH-07, ViewLog, INT |
| NFR-06 | Trình duyệt phổ biến, responsive từ 360px | Mọi story giao diện |
| NFR-07 | Module hóa, tài liệu OpenAPI (*) | Mọi API |
| NFR-08 | Tiếng Việt/Anh, tách văn bản khỏi code (i18n) | Mọi story giao diện |
| NFR-09 | WCAG 2.1 AA cơ bản cho trang công khai (*) | PUB-01, trang công khai |
| NFR-10 | Sao lưu hằng ngày, RPO/RTO <= 24 giờ (*) | Hạ tầng |
| NFR-11 | Ghi log đăng nhập, xuất bản, xóa tài khoản, kiểm duyệt, lệnh gọi AI | AUTH-03, AUTH-07, PUB-01, ADM-02, INT-01 |

## Cách dùng khi kiểm tra độ phủ

1. Với module đang làm, liệt kê tất cả FR trong bảng trên.
2. Mỗi FR phải có ít nhất một story ghi mã FR đó.
3. Mỗi UC liên quan phải được phủ bằng các tiêu chí nghiệm thu (luồng chính, thay thế, ngoại lệ).
4. NFR áp dụng phải xuất hiện thành tiêu chí trong story tương ứng.
5. Báo cáo FR nào chưa có story, thay vì bỏ qua.