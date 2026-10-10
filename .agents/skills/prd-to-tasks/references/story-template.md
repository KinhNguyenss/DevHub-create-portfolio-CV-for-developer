# Mẫu story

Chọn **một** dạng, đặt cho thống nhất. Nếu `ralph` đọc file có định dạng riêng (ví dụ `prd.json`), dùng Dạng B và chỉnh tên trường cho khớp định dạng của ralph.

## Dạng A: Markdown (mỗi story một file `devhub/tasks/US-AUTH-03-a.md`)

```markdown
# US-AUTH-03-a: API đăng nhập bằng email/mật khẩu

- **Module:** AUTH
- **Truy vết:** FR-AUTH-03 | UC: (không) | BR-AUTH-01
- **Phase:** P0
- **Phụ thuộc:** US-AUTH-02-b
- **Trạng thái:** todo

## Mô tả
Với vai trò Guest đã có tài khoản active, tôi đăng nhập bằng email và mật khẩu để nhận token phiên làm việc.

## Tiêu chí nghiệm thu
- [ ] Email và mật khẩu đúng: trả access token và refresh token (JWT).
- [ ] Sai thông tin: trả một thông báo lỗi chung, không tiết lộ email có tồn tại hay không.
- [ ] Sai quá 5 lần liên tiếp: khóa đăng nhập 15 phút.
- [ ] Tài khoản chưa xác thực, bị khóa hoặc đã xóa: không đăng nhập được.
- [ ] Mật khẩu không xuất hiện trong response hoặc log.
- [ ] Có test cho: thành công, sai mật khẩu, bị khóa tạm thời.

## Phạm vi
- Làm: endpoint đăng nhập, sinh token, đếm lần sai.
- Không làm: giao diện đăng nhập (story US-AUTH-03-b), SSO (FR-AUTH-04).

## Giả định cần xác nhận (*)
- Thời hạn access token và refresh token chưa được SRS quy định.

## Ghi chú kỹ thuật
Tham chiếu: `devhub-domain-rules/references/auth-security.md`.
```

## Dạng B: JSON (một mục trong danh sách story)

```json
{
  "id": "US-AUTH-03-a",
  "title": "API đăng nhập bằng email/mật khẩu",
  "module": "AUTH",
  "traceability": { "fr": ["FR-AUTH-03"], "uc": [], "br": ["BR-AUTH-01"] },
  "phase": "P0",
  "dependsOn": ["US-AUTH-02-b"],
  "description": "Với vai trò Guest đã có tài khoản active, tôi đăng nhập bằng email và mật khẩu để nhận token phiên làm việc.",
  "acceptanceCriteria": [
    "Đúng thông tin: trả access token và refresh token (JWT)",
    "Sai thông tin: thông báo lỗi chung, không tiết lộ email tồn tại",
    "Sai quá 5 lần liên tiếp: khóa đăng nhập 15 phút",
    "Tài khoản chưa xác thực, bị khóa hoặc đã xóa không đăng nhập được",
    "Mật khẩu không xuất hiện trong response hoặc log",
    "Có test: thành công, sai mật khẩu, bị khóa tạm thời"
  ],
  "assumptions": ["Thời hạn token chưa được SRS quy định (*)"],
  "status": "todo"
}
```

## Cách viết tiêu chí nghiệm thu tốt

- Mỗi tiêu chí kiểm tra được bằng test hoặc thao tác cụ thể, có số liệu nếu SRS có (24 giờ, 1 giờ, 5 lần, 15 phút, 30 giây, 5MB...).
- Viết theo hành vi quan sát được, không viết theo cách cài đặt ("dùng thư viện X").
- Bao phủ: luồng chính, ít nhất một luồng ngoại lệ, phân quyền, và test.

## Ví dụ cách tách một FR thành story (FR-PUB-01)

| Story | Nội dung |
|---|---|
| US-PUB-01-a | Logic slug: chuẩn hóa, kiểm tra duy nhất không phân biệt hoa/thường, sinh slug mặc định, gợi ý slug khi trùng |
| US-PUB-01-b | API xuất bản: kiểm tra điều kiện tối thiểu, đổi trạng thái, tạo snapshot công khai |
| US-PUB-01-c | Trang công khai `devhub.io/{slug}` đọc từ snapshot |
| US-PUB-01-d | Giao diện nút "Xuất bản" + hiển thị link, copy link |