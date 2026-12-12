# Rà soát bảo mật DevHub

**Phạm vi:** toàn bộ mã trong `devhub/` (API NestJS, web Next.js, `shared-types`), cấu hình CI và deploy.
**Ngày rà soát:** 10/12/2026, ở giai đoạn 7, sau khi đã xong toàn bộ tính năng (6a–6c).
**Chuẩn đối chiếu:** OWASP Top 10 (2021) và OWASP Top 10 cho ứng dụng LLM (2025).
**Cách làm:** đọc mã từng luồng, chạy lại các bộ test bảo mật tự động và thử tấn công tay trên server chạy local. Mỗi mục dưới đây ghi rõ biện pháp nằm ở file nào và test nào chứng minh nó.

## 1. Tóm tắt

| Mức | Số phát hiện | Trạng thái |
|---|---|---|
| Cao | 1 | Đã sửa |
| Trung bình | 2 | Đã sửa |
| Thấp / chấp nhận rủi ro | 4 | Ghi nhận, có lý do ở mục 4 |

Không còn lỗ hổng mức cao hoặc trung bình nào chưa xử lý.

## 2. OWASP Top 10 (2021)

| Mã | Rủi ro | Biện pháp trong DevHub | Bằng chứng |
|---|---|---|---|
| A01 | Kiểm soát truy cập | Mọi truy vấn lọc theo `userId` của token, nên truy cập tài nguyên của người khác nhận 404 chứ không phải 403 (không lộ sự tồn tại). Trang admin có hai lớp: `JwtAuthGuard` kiểm tra role trong token, rồi `AdminGuard` kiểm tra lại role trong database ở **mỗi request**, nên admin bị hạ quyền mất quyền ngay. Admin không khóa được chính mình hay admin khác. | `admin/admin.guard.ts`; test `admin.e2e-spec.ts` (token cũ bị từ chối ngay sau khi hạ quyền); `portfolio`, `cv`, `share.e2e-spec.ts` (người dùng B nhận 404) |
| A02 | Lỗi mã hóa | Mật khẩu băm bcrypt (cost 12). Token GitHub mã hóa AES-256-GCM. Token một lần và refresh token chỉ lưu SHA-256. JWT ghim thuật toán HS256. Secret dài ít nhất 32 ký tự, ứng dụng từ chối khởi động nếu thiếu. | `common/crypto.ts`, `config/env.ts`, `auth/token.service.ts` |
| A03 | Injection | Chỉ truy vấn qua Prisma (có tham số hóa). Toàn bộ mã không có `$queryRawUnsafe`/`$executeRawUnsafe`, không `eval`, không `dangerouslySetInnerHTML`. Mọi body và query đi qua schema zod dùng chung (`parseBody`). URL người dùng nhập chỉ nhận `http(s)`, nên `javascript:` bị chặn. | `common/validate.ts`; test `portfolio.spec.ts` (chặn `javascript:`, `data:`) |
| A04 | Thiết kế không an toàn | Có giới hạn số portfolio/CV mỗi người, hạn mức AI theo người và theo ngày, giới hạn dung lượng upload. Trang công khai chỉ đọc snapshot lúc xuất bản. Khi xóa tài khoản: gỡ mọi trang công khai ngay, xóa vĩnh viễn sau 30 ngày. | `portfolio.service.ts`, `ai.service.ts`, `account.service.ts` |
| A05 | Cấu hình sai | `helmet` cho API. CSP chặt cho web (`frame-ancestors 'none'`, `object-src 'none'`, `img-src` chỉ GitHub và Cloudinary). CORS chỉ cho phép origin trong `FRONTEND_URL`. Bộ lọc lỗi giấu chi tiết lỗi 5xx. Endpoint revalidate yêu cầu secret, so sánh bằng hàm hằng thời gian. | `configure-app.ts`, `apps/web/next.config.ts`, `common/all-exceptions.filter.ts`, `app/api/revalidate/route.ts` |
| A06 | Thành phần có lỗ hổng | `npm audit --audit-level=high` trong CI. Dependabot (npm hằng tuần, Actions hằng tháng). CodeQL `security-extended` cho mỗi PR và chạy hằng tuần. | `.github/workflows/ci.yml`, `.github/dependabot.yml`, `.github/workflows/codeql.yml` |
| A07 | Xác thực | Khóa 15 phút sau 5 lần đăng nhập sai. Rate limit 20 request/phút cho các route auth. Thông báo lỗi đăng nhập dùng chung một câu, và vẫn chạy bcrypt khi email không tồn tại (chống dò email qua thời gian phản hồi). Refresh token xoay vòng; dùng lại token cũ thì cả họ token bị thu hồi. Cookie `httpOnly; SameSite=Strict; Secure` (trên production). OAuth (GitHub, Google) có `state`. Đăng nhập Google chỉ nhận email Google đã xác thực; khi liên kết vào tài khoản chưa xác thực thì xóa mật khẩu cũ (chống chiếm tài khoản đăng ký trước); không lưu access token của Google. Tài khoản bị admin khóa không đăng nhập được bằng mật khẩu, GitHub lẫn Google, và đặt lại mật khẩu cũng không mở khóa được. | `auth.service.ts`; test `auth.e2e-spec.ts`, `admin.e2e-spec.ts` |
| A08 | Toàn vẹn dữ liệu/phần mềm | CI chạy gitleaks, typecheck, lint, test, e2e và quét bundle web tìm key trước khi deploy. `main` được bảo vệ, chỉ merge qua PR. Lockfile được commit. | `ci.yml`, `scripts/scan-secrets.mjs` |
| A09 | Ghi log và giám sát | Có log cho đăng nhập (kể cả khóa do sai mật khẩu), xuất bản, xóa tài khoản, thao tác admin (bảng `moderation_logs`, có lý do) và mọi lệnh gọi AI (bảng `ai_generations`). Log chỉ ghi id, không ghi mật khẩu, token, key hay email. | `admin.service.ts`, `account.service.ts`, `ai.service.ts` |
| A10 | SSRF | Backend chỉ gọi danh sách host cố định: GitHub, Gemini, Groq, Resend, Cloudinary, và `FRONTEND_URL` để revalidate. Không bao giờ gọi URL do người dùng nhập. Ảnh upload qua backend, có kiểm tra magic bytes. | `upload/cloudinary.ts`, `github/*`, `ai/providers/*` |

## 3. OWASP Top 10 cho ứng dụng LLM (2025)

| Mã | Rủi ro | Biện pháp | Bằng chứng |
|---|---|---|---|
| LLM01 | Prompt injection | Tách dữ liệu khỏi chỉ dẫn bằng thẻ bao. README được làm sạch và cắt ngắn trước khi gửi. Có chuỗi canary. Đầu ra bắt buộc qua schema. | `docs/ai-redteam-report.md`: chặn được 15/15 kịch bản tấn công |
| LLM02 | Lộ thông tin nhạy cảm | Chỉ gửi dữ liệu GitHub công khai. Bỏ email, số điện thoại và chuỗi trông giống key trước khi gửi. Key chỉ nằm ở backend; bundle web được quét tìm key trong CI. | `ai/guards/sanitize-input.ts`, `scan-secrets.mjs` |
| LLM03 | Chuỗi cung ứng | Không dùng SDK AI, gọi thẳng REST bằng `fetch`. Có Dependabot và `npm audit`. | `ai/providers/*` |
| LLM04 | Đầu độc dữ liệu/model | Không áp dụng: không huấn luyện, không tinh chỉnh model. | n/a |
| LLM05 | Xử lý đầu ra không an toàn | Đầu ra phải qua schema zod: loại bỏ HTML/URL và cắt theo độ dài tối đa. React tự escape khi hiển thị, cộng thêm CSP. Người dùng duyệt trước khi lưu. | `ai/guards/validate-output.ts`, `contract.spec.ts`, `guards.spec.ts` |
| LLM06 | Trao quyền quá mức | Model không có tool, không tự hành động. Mọi nội dung AI chỉ là bản nháp chờ người dùng duyệt. | `ai-draft.tsx` |
| LLM07 | Lộ system prompt | System prompt không chứa bí mật. Đầu ra chứa chuỗi canary thì bị loại. | `ai.service.ts` |
| LLM08 | Điểm yếu vector/embedding | Không áp dụng: không dùng RAG hay embedding. | n/a |
| LLM09 | Thông tin sai lệch | Prompt chống bịa (chỉ dùng dữ kiện có trong input). Có nhãn "có hỗ trợ AI" và nút quay về bản gốc. | `docs/ai-eval-report.md` |
| LLM10 | Tiêu thụ không giới hạn | Hạn mức theo người dùng (`AI_DAILY_LIMIT_PER_USER`) và ngân sách ngày (`AI_GLOBAL_DAILY_BUDGET`). Kết quả được cache theo hash input. Có timeout và giới hạn token đầu ra. Rate limit 10 request/phút. | `ai.service.ts`, `ai.controller.ts` |

## 4. Phát hiện trong đợt rà soát

| # | Mức | Phát hiện | Xử lý |
|---|---|---|---|
| 1 | Cao | **Đặt lại mật khẩu gỡ được khóa của admin.** `resetPassword` gán thẳng `status: 'active'`, nên người bị khóa chỉ cần bấm "Quên mật khẩu" là tự mở khóa được. | Đã sửa ở stage 6c: chỉ chuyển `unverified → active`, trạng thái `locked` được giữ nguyên. Có test trong `admin.e2e-spec.ts`. |
| 2 | Trung bình | **Truy vấn SQL thô bỏ qua `?schema=`** của chuỗi kết nối, nên test và production có thể đọc nhầm schema. | Đã sửa ở stage 6b: bỏ `$queryRaw`, gom dữ liệu bằng Prisma. Không còn truy vấn thô nào trong mã. |
| 3 | Trung bình | **Thiếu Dependabot và CodeQL** dù kế hoạch (mục 13.5) yêu cầu. | Đã thêm `.github/dependabot.yml` và `.github/workflows/codeql.yml`. |
| 4 | Thấp (chấp nhận) | Access token (15 phút) vẫn dùng được trong thời gian còn lại sau khi tài khoản bị khóa hoặc xóa. | Refresh token bị thu hồi ngay, nên phiên tự hết hạn trong tối đa 15 phút. Các thao tác nhạy cảm (admin, export, xóa tài khoản) đều kiểm tra lại database. Không kiểm tra database ở mọi request để tiết kiệm Neon free tier. |
| 5 | Thấp (chấp nhận) | Lượt xem có thể bị đếm khống bằng cách gọi beacon nhiều lần. | Rate limit 30 request/phút theo IP, lọc bot. Lượt xem chỉ là số liệu tham khảo, không ảnh hưởng quyền hay tiền. Để không thu thập dữ liệu cá nhân (NĐ 13/2023), hệ thống không lưu IP để chống trùng. |
| 6 | Thấp (chấp nhận) | Không kiểm tra header `Origin` (kế hoạch mục 13.5 có đề cập). | Không cần thiết: API xác thực bằng header `Authorization: Bearer` (trình duyệt không tự gửi), còn cookie refresh đặt `SameSite=Strict` và chỉ gửi tới `/api/auth`. Vì vậy request giả mạo từ trang khác (CSRF) không có quyền. |
| 7 | Thấp (chấp nhận) | Ở môi trường dev không có `RESEND_API_KEY`, nội dung email (kèm link xác thực) được in ra log. | Chỉ xảy ra khi `NODE_ENV ≠ production`. Trên production, thiếu key thì báo lỗi và không in nội dung email. |

### 4.1. Cảnh báo CodeQL (security-extended) và cách xử lý

Lần quét đầu tiên trên `main` (12/12/2026) mở 11 cảnh báo. Không cảnh báo nào được tắt bằng cấu hình: lỗi thật được sửa kèm test, báo nhầm được đóng trên GitHub với lý do ghi dưới đây.

| Cảnh báo | Vị trí | Kết luận | Xử lý |
|---|---|---|---|
| #9 Incomplete multi-character sanitization (High) | `github/readme.ts` | Lỗi thật: xóa `<!--…-->` một lần có thể để lại chuỗi comment/thẻ mới (`<!<!---->--`). Văn bản này được gửi cho AI. | Xóa lặp tới khi không còn thay đổi, rồi bỏ mọi `<` `>` còn sót. Test trong `readme.spec.ts`. |
| #1 Polynomial regular expression (High) | `shared-types/src/slug.ts` | Lỗi thật: `-+$` chạy bậc hai với chuỗi dài nhiều dấu `-` (ReDoS). | Thay bằng hàm cắt `-` tuyến tính. Test hiệu năng trong `slug.spec.ts`. |
| #2–#5 Cookie không Secure / lộ cho client (Medium) | `auth.controller.ts` | Cần siết: cookie `state` và vé liên kết của OAuth chỉ Secure ở production. | Hai cookie này luôn `HttpOnly; Secure; SameSite=Lax`, sống 10 phút (trình duyệt vẫn nhận cookie Secure trên `http://localhost`). |
| #7 DOM text reinterpreted as HTML (High) | `AI-Design/page8…/code.html` | Lỗi thật trong bản mẫu thiết kế (không phải code sản phẩm): tên kỹ năng người dùng gõ được đưa vào `innerHTML`. | Dựng phần tử bằng DOM API và `textContent`. |
| #6 Password hash with insufficient effort (High) | `upload/cloudinary.ts` | Báo nhầm: đây không phải băm mật khẩu mà là chữ ký request gửi Cloudinary (SHA-1 của tham số + API secret). Mật khẩu người dùng băm bằng bcrypt (cost 12). | Đóng: *False positive*, ghi lý do. |
| #8 Broken or weak cryptographic algorithm (High) | `upload/cloudinary.ts` | Chấp nhận rủi ro: SHA-1 là thuật toán ký mặc định của API Cloudinary; chữ ký chỉ xác thực một lần upload, không lưu trữ. Chuyển sang SHA-256 cần bật cấu hình phía tài khoản Cloudinary. | Đóng: *Won't fix*, ghi lý do; việc cần làm khi đổi key Cloudinary. |
| #10, #11 User-controlled bypass of security check (High) | `auth.controller.ts` | Báo nhầm: `link` có mặt hay không chỉ chọn giữa "đăng nhập" và "liên kết GitHub"; vé liên kết luôn được xác minh chữ ký và hạn. `error` từ GitHub chỉ dẫn tới nhánh từ chối. Không nhánh nào cấp quyền khi bỏ qua kiểm tra. `state` luôn được so khớp bằng `safeEqual`. | Đóng: *False positive*, ghi lý do. |

Ngoài CodeQL, job `secrets` trong CI chuyển từ `gitleaks-action` (bắt buộc license key đăng ký tại gitleaks.io khi repo thuộc organization) sang gitleaks CLI 8.30.1, ghim phiên bản và SHA-256, quét các commit mới của PR hoặc lần push như trước. Quét toàn bộ lịch sử bằng gitleaks cho 1 kết quả: token mẫu `abc123…` trong badge CircleCI của README mặc định NestJS, ở commit khởi tạo `8402c68`. Đây là giá trị mẫu công khai của template, không phải key; README hiện tại không còn dòng này.

## 5. Bảo vệ dữ liệu cá nhân (NFR-05, Nghị định 13/2023)

- **Quyền truy cập dữ liệu:** người dùng tải được toàn bộ dữ liệu của mình (`GET /account/export`). File không chứa hash mật khẩu hay token; có test kiểm tra điều này.
- **Quyền xóa dữ liệu:** người dùng xóa được tài khoản (`DELETE /account`), phải nhập lại email và mật khẩu.
  - Ngay khi xóa: mọi trang công khai và link rút gọn bị gỡ, mọi phiên đăng nhập bị thu hồi.
  - Sau `ACCOUNT_RETENTION_DAYS` (mặc định 30 ngày): dữ liệu bị xóa vĩnh viễn.
- **Tối thiểu hóa dữ liệu:**
  - Lượt xem chỉ lưu tên miền nguồn truy cập, không lưu IP, user agent hay danh tính người xem. Dữ liệu cũ hơn 365 ngày tự bị xóa.
  - Nhật ký kiểm duyệt chỉ lưu id và slug, không lưu email.

## 6. Quy trình đổi key (diễn tập)

Khi một key bị lộ hoặc đến hạn đổi định kỳ, làm theo các bước sau:

1. **Thu hồi key cũ** tại nơi cấp: Google AI Studio, Groq, Resend, Cloudinary hoặc GitHub OAuth App.
2. **Tạo key mới** và dán thẳng vào Render → Environment. Không dán vào chat, file hay ảnh chụp màn hình.
3. Render tự khởi động lại API. Kiểm tra `GET /health` và thử một luồng có dùng key đó.
   - Nếu đổi key AI: trong lúc chờ, hệ thống vẫn chạy bằng provider dự phòng (Groq hoặc bộ quy tắc).
4. **Với secret nội bộ:**
   - `JWT_SECRET`, `JWT_REFRESH_SECRET`: mọi phiên đăng nhập hết hiệu lực, người dùng phải đăng nhập lại.
   - `REVALIDATE_SECRET`: phải đổi đồng thời trên Render và Vercel.
   - `TOKEN_ENCRYPTION_KEY`: token GitHub đã lưu không giải mã được nữa, người dùng phải kết nối lại GitHub.
5. Ghi lại ngày đổi và key nào đã đổi vào sổ vận hành.

Lần diễn tập trên production phải do chủ dự án thực hiện, vì chỉ chủ dự án có quyền vào Render và Vercel. Kết quả đo thời gian hệ thống chạy lại được ghi bổ sung vào đây.

## 7. Cách chạy lại các kiểm tra

```bash
cd devhub
npx turbo run typecheck lint test build             # unit test, có test contract và sanitize của AI
TEST_DATABASE_URL=... npm run test:e2e -w @devhub/api   # API e2e: quyền sở hữu, auth, admin, privacy
E2E_DATABASE_URL=... npm run test:browser -w @devhub/e2e   # luồng chính trên trình duyệt (AI mock)
node scripts/scan-secrets.mjs --dir apps/web/.next/static   # quét key trong bundle web
```
