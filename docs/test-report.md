# Báo cáo kiểm thử DevHub

Ngày chạy: 12/12/2026 · Nhánh: `main` (v1.0.0) + PR #34 đến #40 · Môi trường: Windows 10, Node 24, PostgreSQL (Neon, schema `e2e_test` riêng cho kiểm thử)

## 1. Tóm tắt

| Tầng | Công cụ | Số ca | Kết quả | Lệnh chạy |
|---|---|---|---|---|
| Unit (API) | Vitest 5 | 266 (25 file) | 266 đạt | `npm test -w @devhub/api` |
| Tích hợp API (HTTP thật + DB thật) | Vitest + Supertest | 34 | 34 đạt | `npm run test:e2e -w @devhub/api` |
| E2E trình duyệt | Playwright | 10 (5 bước luồng chính + 2 SEO + 2 mẫu giao diện + 1 tùy chọn đăng nhập) | 10 đạt | `npm run test:browser -w @devhub/e2e` |
| Đánh giá chất lượng AI | Vitest harness | bộ eval + red-team | xem [ai-eval-report.md](ai-eval-report.md), [ai-redteam-report.md](ai-redteam-report.md) | `npm run ai:eval`, `npm run ai:redteam` |
| Tĩnh | `tsc`, oxlint, ESLint | toàn bộ workspace | 0 lỗi, 0 cảnh báo | `npx turbo run typecheck lint` |
| Bảo mật | gitleaks, CodeQL, Dependabot, `npm audit` | mỗi push/PR | 0 cảnh báo CodeQL mở, `npm audit` 0 lỗ hổng | GitHub Actions |

Không có ca nào bị bỏ qua (`skip`) hoặc đánh dấu "flaky".

## 2. Chiến lược kiểm thử

- **Unit**: logic thuần, không mạng, không DB. Ưu tiên phần rủi ro cao: AI (bảo vệ prompt injection, kiểm tra bịa đặt, quota, fallback nhà cung cấp), mã hóa token, ẩn bí mật trong log, kiểm tra biến môi trường, chuẩn hóa lỗi.
- **Tích hợp API**: khởi động NestJS thật, gọi HTTP qua Supertest, ghi vào PostgreSQL thật trên một schema dùng riêng. Email, GitHub, Cloudinary, Gemini/Groq được thay bằng bản giả ở biên (không gọi dịch vụ ngoài, không dùng key thật).
- **E2E trình duyệt**: build production của web + API, một người dùng đi hết luồng chính bằng Chromium: đăng nhập → tạo portfolio (dữ liệu GitHub có sẵn) → AI gợi ý (chế độ mock) → xem trước desktop/mobile → nhập dữ liệu từ CV cũ → xuất bản → khách xem trang công khai và được đếm lượt → tạo CV + gợi ý ATS → xuất dữ liệu cá nhân → xóa tài khoản.
- **Đánh giá AI**: bộ câu hỏi chuẩn đo độ bám dữ liệu (không bịa công nghệ/số liệu) và bộ red-team đo khả năng chống prompt injection.
- **CI**: mọi PR phải qua `secrets` (gitleaks), `build` (typecheck, lint, unit, tích hợp, build), `browser-e2e`, CodeQL. Nhánh `main` được bảo vệ.

## 3. Độ phủ mã (coverage)

Đo bằng `@vitest/coverage-v8`, lệnh `npm test -w @devhub/api` (báo cáo HTML ở `apps/api/coverage/`).

| Phạm vi | Statements | Branches | Functions | Lines | Ngưỡng bắt buộc |
|---|---|---|---|---|---|
| Module AI (`src/ai/**`) | 98,0% | 92,1% | 94,9% | 98,2% | 90% cả 4 chỉ số, CI fail nếu thấp hơn |
| Toàn API, chỉ unit | 41,3% | 41,7% | 40,5% | 41,6% | không đặt |
| Toàn API, unit + tích hợp | ~85,6% lines | | | | không đặt |

Phần còn lại của API (controller, service gọi DB) được phủ bằng kiểm thử tích hợp thay vì mock DB, vì mock Prisma dễ cho kết quả đúng giả.

## 4. Danh mục ca kiểm thử

### 4.1 Tích hợp API (`devhub/apps/api/test/`)

| Mã | File | Ca kiểm thử |
|---|---|---|
| IT-APP-01..04 | app.e2e-spec.ts | `/health`; header bảo mật, ẩn framework; định dạng lỗi thống nhất; CORS chỉ cho frontend cấu hình |
| IT-AUTH-01 | auth.e2e-spec.ts | đăng ký → xác thực email → đăng nhập → `/me` → refresh → đăng xuất |
| IT-AUTH-02 | auth.e2e-spec.ts | không tiết lộ email đã đăng ký hay chưa |
| IT-AUTH-03 | auth.e2e-spec.ts | khóa 15 phút sau 5 lần sai mật khẩu |
| IT-AUTH-04 | auth.e2e-spec.ts | đặt lại mật khẩu dùng 1 lần, đăng xuất các phiên khác |
| IT-AUTH-05 | auth.e2e-spec.ts | dữ liệu sai trả 400 |
| IT-AUTH-06..08 | auth.e2e-spec.ts | GitHub OAuth: chuyển hướng kèm state cookie; từ chối state sai; tạo tài khoản, lưu token đã mã hóa |
| IT-AUTH-09..13 | auth.e2e-spec.ts | Google: `/auth/providers` và chuyển hướng kèm state cookie; từ chối state sai hoặc người dùng hủy; tạo tài khoản từ email đã xác thực rồi dùng lại; từ chối email chưa xác thực; liên kết tài khoản cùng email, mật khẩu chưa từng được xác thực bị vô hiệu |
| IT-PF-01 | portfolio.e2e-spec.ts | tạo → sửa → xung đột 409 → sắp xếp → bật/tắt công khai → xuất bản → trang công khai → nhân bản |
| IT-PF-02 | portfolio.e2e-spec.ts | xuất bản bắt buộc có họ tên và ít nhất 1 dự án |
| IT-PF-03 | portfolio.e2e-spec.ts | nhập CV cũ: xem trước không lưu gì, áp dụng chỉ điền ô trống, người khác bị 404, nhập lại không nhân đôi |
| IT-CV-01 | cv.e2e-spec.ts | tạo CV từ portfolio → sửa → đồng bộ → ghi nhận xuất PDF → nhân bản (phiên bản) |
| IT-SH-01 | share.e2e-spec.ts | link rút gọn portfolio/CV: tạo 1 lần, phân giải, đếm, thu hồi |
| IT-SH-02 | share.e2e-spec.ts | upload kiểm tra loại, dung lượng và magic bytes thật của file |
| IT-GH-01..03 | github.e2e-spec.ts | kết nối → đồng bộ → chọn dự án → cooldown → token bị thu hồi; không liên kết GitHub của người khác; ticket sai |
| IT-AI-01 | ai.e2e-spec.ts | sinh nội dung → cache → quota → fallback nhà cung cấp |
| IT-PRV-01 | privacy.e2e-spec.ts | đếm lượt xem theo ngày/nguồn, không đếm chủ sở hữu, bot, bản nháp |
| IT-PRV-02 | privacy.e2e-spec.ts | cập nhật họ tên tài khoản |
| IT-PRV-03 | privacy.e2e-spec.ts | xuất dữ liệu cá nhân không chứa bí mật |
| IT-PRV-04 | privacy.e2e-spec.ts | xóa tài khoản: xác nhận, gỡ xuất bản, thu hồi phiên, xóa hẳn sau thời hạn lưu |
| IT-ADM-01 | admin.e2e-spec.ts | email chào mừng + thông báo sau khi xác thực email |
| IT-ADM-02 | admin.e2e-spec.ts | guard admin, thống kê, ẩn/khôi phục portfolio kèm lý do, khóa/mở khóa user, nhật ký kiểm duyệt |
| IT-ADM-03 | admin.e2e-spec.ts | quản lý mẫu: quyền, validate, sửa và ẩn mẫu, mẫu ẩn biến khỏi danh sách công khai và không chọn được, không ẩn được mẫu mặc định, ghi nhật ký |

### 4.2 E2E trình duyệt (`devhub/e2e/tests/`)

| Mã | Ca kiểm thử |
|---|---|
| E2E-01 | sai mật khẩu bị từ chối, đúng mật khẩu vào workspace |
| E2E-02 | portfolio điền sẵn từ GitHub, AI gợi ý (mock), tự lưu, thêm dự án mới (ô không tự thu gọn khi đang gõ), xem trước desktop/mobile, nhập dữ liệu từ CV cũ, xuất bản |
| E2E-03 | khách ẩn danh xem trang công khai, được đếm đúng 1 lượt; slug không tồn tại trả 404 |
| E2E-04 | tạo CV từ portfolio, có gợi ý ATS; thêm từ khóa ATS rồi bấm Tải PDF ngay khi đang tự lưu, nội dung mới vẫn được giữ |
| E2E-05 | xuất dữ liệu cá nhân, xóa tài khoản |
| E2E-06, 07 | `seo.spec.ts`: `robots.txt` chặn khu vực riêng tư; `sitemap.xml` chỉ liệt kê trang công khai |
| E2E-08 | `templates.spec.ts`: thư viện liệt kê đủ mẫu, lọc theo nhóm |
| E2E-09 | `templates.spec.ts`: admin ẩn một mẫu, thư viện không còn mẫu đó, rồi hiện lại |
| E2E-10 | `sign-in-options.spec.ts`: trang đăng nhập chỉ hiện nhà cung cấp đã cấu hình; lỗi Google hiển thị đúng thông báo |
| E2E-11 | `not-found.spec.ts`: đường dẫn không tồn tại trả về 404 và trang báo lỗi có nút về trang chủ |

### 4.3 Unit (`devhub/apps/api/src/**/*.spec.ts`, 25 file, 266 ca)

| Nhóm | File |
|---|---|
| AI | ai.service, ai-quota.service, contract, guards (sanitize, grounding, output), injection, providers |
| Bảo mật/chung | crypto (AES-GCM token), redact (ẩn bí mật trong log), cookies, validate, all-exceptions.filter, config/env |
| Nghiệp vụ | auth/token.service, auth/google-oauth.service, portfolio, resume-import (nhập CV cũ/LinkedIn), revalidate.service, template.service, cv (ATS, đồng bộ), share, analytics, github.service, github/readme, upload/cloudinary |

## 5. Ma trận truy vết yêu cầu (FR → kiểm thử)

Nguồn yêu cầu: SRS-DEVHUB-2026-001 v1.0, 40 FR. Ngày 05/12/2026 nhóm quyết định DevHub **miễn phí hoàn toàn**, nên 5 FR gắn với gói Premium bị loại khỏi phạm vi (FR-BIL-01..03, FR-TPL-03, FR-PUB-02). Còn 35 FR trong phạm vi.

Trạng thái: **Xong** = có code và có kiểm thử tự động. **Một phần** = làm một phần, ghi rõ phần thiếu. **Chưa làm** = chưa có trong bản nộp.

| FR | Tên | Trạng thái | Bằng chứng kiểm thử |
|---|---|---|---|
| FR-AUTH-01 | Đăng ký | Xong | IT-AUTH-01, IT-AUTH-05 |
| FR-AUTH-02 | Xác thực email | Xong | IT-AUTH-01 |
| FR-AUTH-03 | Đăng nhập, khóa 15 phút sau 5 lần sai | Xong | IT-AUTH-01, IT-AUTH-03, E2E-01, unit token.service |
| FR-AUTH-04 | SSO Google/GitHub | Xong (Google bật khi cấu hình `GOOGLE_CLIENT_ID`/`SECRET`) | IT-AUTH-06..13; `google-oauth.service.spec.ts`; E2E-10 |
| FR-AUTH-05 | Quên/đặt lại mật khẩu | Xong | IT-AUTH-02, IT-AUTH-04 |
| FR-AUTH-06 | Cập nhật hồ sơ | Xong | IT-PRV-02 |
| FR-AUTH-07 | Xóa tài khoản (soft delete) | Xong | IT-PRV-04, E2E-05 |
| FR-TPL-01 | Thư viện mẫu, lọc | Xong | E2E-08; mẫu được dùng trong IT-PF-01 |
| FR-TPL-02 | Quản lý mẫu (Admin) | Xong | `template.service.spec.ts`; IT-ADM-03; E2E-09. Bố cục mẫu mới vẫn cần phát hành mã |
| FR-TPL-03 | Mẫu Premium | Loại bỏ (miễn phí) | — |
| FR-PF-01 | Tạo portfolio nháp | Xong | IT-PF-01, E2E-02 |
| FR-PF-02 | Sửa nội dung theo khối | Xong | IT-PF-01, unit portfolio |
| FR-PF-03 | Tải ảnh lên | Xong | IT-SH-02, unit cloudinary |
| FR-PF-04 | Sắp xếp khối | Xong | IT-PF-01 (`PUT /order`) |
| FR-PF-05 | Tùy biến giao diện | Xong | unit portfolio (theme), IT-PF-01 |
| FR-PF-06 | Tự lưu nháp, phát hiện xung đột | Xong | IT-PF-01 (409), E2E-02 |
| FR-PF-07 | Xem trước desktop/mobile | Xong | E2E-02 |
| FR-PF-08 | Nhân bản portfolio | Xong | IT-PF-01 (`/duplicate`) |
| FR-CV-01 | Chọn mẫu CV | Xong | IT-CV-01 |
| FR-CV-02 | Nhập nội dung CV | Xong | IT-CV-01 |
| FR-CV-03 | Đồng bộ portfolio → CV | Xong | IT-CV-01 (`/sync`), unit cv |
| FR-CV-04 | Xuất PDF | Xong (in PDF ở trình duyệt, API ghi nhận) | IT-CV-01 (`/exported`) |
| FR-CV-05 | Gợi ý ATS | Xong | unit cv, E2E-04 |
| FR-CV-06 | Nhiều phiên bản CV | Xong | IT-CV-01 (`/duplicate`) |
| FR-PUB-01 | Xuất bản (slug, snapshot) | Xong | IT-PF-01, IT-PF-02, E2E-02, unit revalidate |
| FR-PUB-02 | Tên miền riêng | Loại bỏ (miễn phí) | — |
| FR-PUB-03 | Bật/tắt công khai | Xong | IT-PF-01 (`/visibility`) |
| FR-PUB-04 | Link rút gọn / QR | Xong | IT-SH-01, unit share |
| FR-PUB-05 | Thống kê lượt xem | Xong | IT-PRV-01, E2E-03, unit analytics |
| FR-INT-01 | Liên kết GitHub, gợi ý dự án/kỹ năng | Xong | IT-GH-01..03, unit github.service, readme |
| FR-INT-02 | Nhập từ LinkedIn/CV cũ | Xong | `resume-import.spec.ts` (CV tiếng Việt, bản xuất PDF của LinkedIn, gộp không ghi đè); IT-PF-03; E2E-02 |
| FR-INT-03 | Liên kết mạng xã hội | Xong | unit portfolio, cv (khối liên hệ) |
| FR-BIL-01..03 | Bảng giá, thanh toán, hóa đơn | Loại bỏ (miễn phí) | — |
| FR-NOTI-01 | Email chào mừng | Xong | IT-ADM-01 |
| FR-NOTI-02 | Thông báo trong ứng dụng | Xong | IT-ADM-01, IT-ADM-02 |
| FR-ADM-01 | Quản lý người dùng | Xong | IT-ADM-02 |
| FR-ADM-02 | Kiểm duyệt nội dung | Xong | IT-ADM-02 |
| FR-ADM-03 | Báo cáo tổng quan | Xong | IT-ADM-02 |

**Tổng hợp (35 FR trong phạm vi):** 35 Xong.

## 6. Yêu cầu phi chức năng được kiểm thử

| Yêu cầu | Kiểm thử |
|---|---|
| Bảo mật header, CORS, định dạng lỗi | IT-APP-02..04 |
| Không lộ bí mật trong log và dữ liệu xuất | unit redact, IT-PRV-03 |
| Token bên thứ ba mã hóa khi lưu | unit crypto, IT-AUTH-08 |
| Chống prompt injection, chống bịa nội dung AI | unit guards/injection, ai-redteam-report |
| Giới hạn chi phí AI (quota, cache) | unit ai-quota.service, IT-AI-01 |
| Quyền riêng tư: không đếm chủ sở hữu/bot, xóa dữ liệu sau thời hạn | IT-PRV-01, IT-PRV-04 |
| Kiểm tra file upload bằng magic bytes | IT-SH-02 |

Đánh giá bảo mật chi tiết theo OWASP Top 10 và OWASP LLM Top 10: [security-review.md](security-review.md).

## 7. Kiểm thử thủ công từng tính năng

Ngày 12/12/2026, chạy bản build production trên máy (database test riêng, AI mock, không có Resend nên email in ra log), thao tác trực tiếp trên trình duyệt bằng một tài khoản đăng ký mới và tài khoản admin.

| Nhóm | Thao tác đã thử | Kết quả |
|---|---|---|
| Tài khoản | Đăng ký (mật khẩu ngắn bị chặn), đăng nhập khi chưa xác thực bị từ chối, xác thực qua link email, đăng nhập, đổi họ tên, đăng xuất | Đạt |
| Mật khẩu | Quên mật khẩu → link đặt lại → mật khẩu cũ không dùng được; sai 5 lần → khóa 15 phút, kể cả khi nhập đúng | Đạt |
| Thông báo | Chuông hiện 1 thông báo chào mừng sau khi xác thực | Đạt |
| Portfolio (không có GitHub) | Tạo portfolio, slug tiếng Việt không dấu, kỹ năng, kinh nghiệm, dự án, đổi mẫu Bento Grid; AI báo cần kết nối GitHub; xuất bản bị chặn khi chưa có dự án, có thông báo rõ | Đạt sau khi sửa lỗi 1 |
| Chia sẻ | Tạo link rút gọn, mã QR, link chuyển đúng tới trang công khai, Open Graph đúng tên | Đạt |
| CV | Tạo CV từ portfolio, gợi ý ATS, thêm từ khóa, Tải PDF (`window.print`), ghi thời điểm xuất | Đạt sau khi sửa lỗi 2 |
| Dự án GitHub | Danh sách repo, nổi bật, lọc ngôn ngữ, sắp xếp; báo cần kết nối lại khi token GitHub không còn hiệu lực | Đạt |
| Quản trị | Số liệu tổng quan, khóa tài khoản (bắt buộc lý do, đăng nhập bị chặn 403), mở khóa, ẩn portfolio (trang công khai và link rút gọn trả 404), bỏ ẩn, nhật ký | Đạt sau khi sửa lỗi 3 |

Lỗi tìm thấy và đã sửa (PR #40):

1. **Mục mới trong portfolio tự thu gọn khi đang gõ tên.** Gõ "Shop Online" chỉ lưu được "S" vì ô nhập bị ẩn sau ký tự đầu. Nguyên nhân: `<details open>` bị điều khiển theo việc tiêu đề còn trống. Sửa: mục mới chỉ mở lúc đầu, sau đó người dùng tự đóng/mở.
2. **Bấm "Tải PDF" đúng lúc đang tự lưu làm CV quay về bản cũ.** PDF thiếu nội dung vừa sửa, và lần sửa tiếp theo có thể ghi đè dữ liệu đã lưu. Nguyên nhân: `flush()` trả về ngay khi đang có lần lưu chạy, rồi giao diện bị thay bằng bản đọc từ server. Sửa: `flush()` chờ lần lưu đang chạy; xuất PDF chỉ cập nhật thời điểm xuất, không thay nội dung. Đồng bộ từ portfolio cũng dừng nếu lưu thất bại.
3. **Nhật ký kiểm duyệt hiển thị lặp chữ** ("Khóa tài khoản tài khoản 6d28…", "Cập nhật mẫu mẫu bento"). Sửa: nhật ký khóa/mở khóa lưu email người dùng và hiển thị email.

## 8. Kiểm tra trên production (smoke test)

Ngày 12/12/2026, sau khi deploy v1.0.0 (web trên Vercel, API trên Render, commit `43d1a11`). Chỉ gọi các trang và endpoint công khai, không tạo tài khoản trên production.

| Kiểm tra | Kết quả |
|---|---|
| Trang `/`, `/login`, `/register`, `/forgot-password` | 200 |
| Slug không tồn tại, mã rút gọn không tồn tại | 404 |
| API `/health` (trực tiếp và qua proxy `/api/health` của web) | 200 |
| API cần đăng nhập (`/cvs`, `/portfolios`, `/auth/me`) khi chưa đăng nhập | 401 |
| Header web | CSP (`frame-ancestors 'none'`, `object-src 'none'`), HSTS 2 năm + preload, `nosniff`, Referrer-Policy, Permissions-Policy |
| Header API (Helmet 9) | CSP, HSTS, `nosniff`, `X-Frame-Options`, CORP/COOP |
| CORS với origin lạ | Không trả `Access-Control-Allow-Origin` |
| `robots.txt`, `sitemap.xml` | 404 trước PR #35; sau PR #35 có test tự động trong `e2e/tests/seo.spec.ts` |
| `npm audit` (registry npmjs) | 0 lỗ hổng sau PR #34 |
| gitleaks trên toàn bộ file ở HEAD | không phát hiện secret |

Kiểm tra lại sau khi deploy v1.1.0 (commit `5ea5f71`, CI #88 xanh):

| Kiểm tra | Kết quả |
|---|---|
| API `GET /templates` (trực tiếp và qua `/api/templates`) | 200, trả danh sách mẫu đang hiện |
| API `GET /auth/providers` | 200, `{"github":true,"google":false}`: nút Google ẩn vì chưa cấu hình |
| Trang `/`, `/login`, `/register`, `/workspace/overview`, `robots.txt`, `sitemap.xml` | 200 |
| Chạy lại toàn bộ trên máy: build, typecheck, lint, 266 unit, 34 API e2e, 10 browser e2e, `npm audit` | Tất cả đạt, 0 lỗ hổng |

## 9. Cách chạy lại

```bash
cd devhub
npm ci
npx turbo run typecheck lint test build

# Tích hợp API: cần một PostgreSQL dùng riêng cho kiểm thử, không phải production
TEST_DATABASE_URL=<url-db-test> npm run test:e2e -w @devhub/api

# E2E trình duyệt (AI luôn ở chế độ mock, không dùng key thật)
npx playwright install chromium
E2E_DATABASE_URL=<url-db-test> npm run test:browser -w @devhub/e2e
```

## 10. Hạn chế đã biết

- Luồng onboarding (chọn mục tiêu, kết nối GitHub, hồ sơ) chưa có kiểm thử tự động ở giao diện, mới kiểm thủ công.
- Xuất PDF dùng chức năng in của trình duyệt; kiểm thử tự động chỉ xác nhận API ghi nhận lần xuất, không so sánh nội dung PDF.
- Độ phủ unit toàn API ở mức 41%; phần còn lại dựa vào kiểm thử tích hợp với DB thật.
