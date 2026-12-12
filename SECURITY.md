# Chính sách bảo mật

## Phiên bản được hỗ trợ

Chỉ bản đang chạy trên production (nhánh `main`) được vá lỗi bảo mật.

## Báo cáo lỗ hổng

- **Không** mở issue công khai cho lỗ hổng bảo mật.
- Gửi báo cáo riêng qua [GitHub Security Advisories](https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/security/advisories/new) của repo này.
- Nội dung nên có: mô tả, bước tái hiện, ảnh hưởng, phiên bản/commit, đề xuất khắc phục nếu có.
- Không gửi kèm dữ liệu cá nhân của người dùng thật hay key/bí mật lấy được.

## Cam kết xử lý

| Bước | Thời hạn |
|---|---|
| Xác nhận đã nhận báo cáo | 3 ngày làm việc |
| Đánh giá mức độ (CVSS) | 7 ngày |
| Vá lỗi mức Cao/Nghiêm trọng | 14 ngày |
| Công bố advisory sau khi vá | khi bản vá đã lên production |

## Phạm vi

Trong phạm vi: API (`devhub/apps/api`), web (`devhub/apps/web`), cấu hình CI/CD và deploy trong repo này.

Ngoài phạm vi: tấn công từ chối dịch vụ, social engineering, lỗ hổng của dịch vụ bên thứ ba (Render, Vercel, Neon, Cloudinary, Resend, Gemini, Groq) trừ khi do cách DevHub cấu hình.

## Biện pháp đang áp dụng

- Quét bí mật bằng gitleaks ở mọi PR, quét bundle web tìm key sau khi build.
- CodeQL phân tích mã, Dependabot cập nhật thư viện, `npm audit` chặn lỗ hổng mức cao.
- Rà soát theo OWASP Top 10 và OWASP LLM Top 10, quy trình đổi key: [docs/security-review.md](docs/security-review.md).
