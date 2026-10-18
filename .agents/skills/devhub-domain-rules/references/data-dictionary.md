# Từ điển dữ liệu (SRS mục 6)

Kiểu dữ liệu theo SRS. Dòng có (*) là bổ sung/suy luận, SRS chưa định nghĩa chính thức.

## User
| Trường | Kiểu | Ràng buộc |
|---|---|---|
| user_id | UUID | PK |
| full_name | String(100) | Họ tên hiển thị |
| email | String(150) | Duy nhất, bắt buộc, dùng để đăng nhập |
| password_hash | String | bcrypt/argon2 (*). Null nếu đăng ký qua SSO (*) |
| auth_provider | Enum | local / google / github |
| status | Enum | unverified / active / locked / deleted |
| subscription_tier | Enum | free / premium |
| avatar_url (*) | String | Ảnh đại diện (FR-AUTH-06) |
| created_at, updated_at | Datetime | |

## Portfolio
| Trường | Kiểu | Ràng buộc |
|---|---|---|
| portfolio_id | UUID | PK |
| user_id | UUID | FK -> User |
| template_id | UUID | FK -> Template |
| slug | String(100) | Duy nhất toàn hệ thống, không phân biệt hoa/thường |
| title | String(150) | |
| theme_config | JSON | Màu chủ đạo, phông chữ, chế độ sáng/tối |
| status | Enum | draft / published / hidden |
| is_public | Boolean | Công khai/riêng tư |
| view_count | Integer | Tổng hợp từ ViewLog |
| created_at, updated_at, published_at | Datetime | |

## PortfolioSection
SRS chỉ nêu tên và mục đích: các khối nội dung (giới thiệu, kỹ năng, kinh nghiệm, học vấn, dự án, chứng chỉ, liên hệ). Trường gợi ý (*):

| Trường | Kiểu | Ghi chú |
|---|---|---|
| section_id | UUID | PK |
| portfolio_id | UUID | FK -> Portfolio |
| type | Enum | about / skills / experience / education / projects / certificates / contact |
| content_json | JSON | Nội dung khối |
| order_index | Integer | Thứ tự hiển thị, cập nhật khi kéo-thả (FR-PF-04) |

## CV
| Trường | Kiểu | Ràng buộc |
|---|---|---|
| cv_id | UUID | PK |
| user_id | UUID | FK -> User |
| template_id | UUID | FK -> Template (loại CV) |
| title | String(150) | Tên phiên bản, vd "CV ứng tuyển Backend" |
| content_json | JSON | Toàn bộ nội dung theo cấu trúc chuẩn |
| last_exported_at | Datetime | Lần xuất PDF gần nhất |
| created_at, updated_at | Datetime | |

Mỗi phiên bản CV là một bản ghi riêng (FR-CV-06).

## Template
SRS chưa có data dictionary riêng. Dựa trên FR-TPL-01/02/03 (*):

| Trường | Kiểu | Ghi chú |
|---|---|---|
| template_id | UUID | PK |
| name | String | Tên mẫu |
| type | Enum | portfolio / cv |
| style | String | Phong cách, dùng để lọc |
| preview_image_url | String | Ảnh xem trước |
| layout_config | JSON | Cấu hình bố cục |
| is_premium | Boolean | Chỉ Premium được dùng |

## Subscription
| Trường | Kiểu | Ràng buộc |
|---|---|---|
| subscription_id | UUID | PK |
| user_id | UUID | FK -> User |
| plan | Enum | free / premium_monthly / premium_yearly (*) |
| start_date, end_date | Date | Thời gian hiệu lực |
| payment_id | UUID | FK -> Payment (nếu có) |

## Payment
| Trường | Kiểu | Ràng buộc |
|---|---|---|
| payment_id | UUID | PK |
| user_id | UUID | FK -> User (*) |
| amount | Decimal | Số tiền |
| payment_status | Enum | pending / success / failed / refunded |
| payment_method | String | Thẻ, ví điện tử... (*) |

## Notification (SRS chỉ nêu tên; trường gợi ý (*))
notification_id, user_id, type, message, is_read, created_at.

## ViewLog (SRS chỉ nêu tên; trường gợi ý (*))
view_id, portfolio_id, viewed_at, referrer (nguồn truy cập cơ bản). Tổng hợp theo ngày để hiển thị thống kê (FR-PUB-05).