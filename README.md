# DevHub: Portfolio và CV cho lập trình viên

[![CI](https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/actions/workflows/ci.yml) [![CodeQL](https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/devhub-team-cd4/DevHub-create-portfolio-CV-for-developer/actions/workflows/codeql.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE) ![Node](https://img.shields.io/badge/node-24-339933?logo=node.js&logoColor=white)

DevHub giúp lập trình viên tạo trang **portfolio công khai** và **CV chuẩn ATS** từ dữ liệu GitHub. Nội dung giới thiệu, mô tả dự án và gợi ý kỹ năng được AI soạn nháp; người dùng duyệt từng bản nháp trước khi lưu.

**Bản chạy thật:** web <https://devhub-web-delta.vercel.app> · API <https://devhub-api-u5m8.onrender.com/health> (gói miễn phí, lần gọi đầu có thể chậm 30–60 giây).

**Dùng thử nhanh:**

1. Mở trang web, bấm **Đăng nhập với GitHub** (hoặc đăng ký bằng email rồi bấm link xác thực trong thư).
2. Vào **Dự án GitHub**, bấm **Đồng bộ GitHub** và đánh dấu vài dự án nổi bật.
3. Vào **Portfolio Web** → **Tạo portfolio**: dữ liệu được điền sẵn, bấm **Gợi ý bằng AI** để có bản nháp giới thiệu, chọn mẫu giao diện rồi **Xuất bản**.
4. Mở link `/{slug}` ở cửa sổ ẩn danh, tạo **link rút gọn và mã QR**, xem **Thống kê lượt xem**.
5. Vào **Quản lý CV / Resume** → **Tạo CV** từ portfolio, xem gợi ý ATS và bấm **Tải PDF**.

- **Web:** Next.js 16 (React 19, Tailwind 4), deploy trên Vercel.
- **API:** NestJS 12 + Prisma 6 + PostgreSQL (Neon), deploy trên Render.
- **AI:** Gemini → Groq → bộ quy tắc (tự chuyển sang lớp sau khi lớp trước lỗi). Key AI chỉ nằm ở backend.
- **Dịch vụ ngoài:** Resend (email), Cloudinary (ảnh), GitHub OAuth và Google (đăng nhập; Google là tùy chọn).

## Tính năng

| Nhóm | Tính năng |
|---|---|
| Tài khoản | Đăng ký/đăng nhập bằng email, GitHub hoặc Google (nút Google chỉ hiện khi đã cấu hình). Xác thực email. Quên mật khẩu. Khóa 15 phút sau 5 lần đăng nhập sai. Email chào mừng. |
| GitHub | Đồng bộ hồ sơ và repo, chọn dự án nổi bật. |
| Portfolio | Mỗi tài khoản tối đa 5 portfolio. 7 mục nội dung, 4 mẫu giao diện có bộ lọc theo nhóm, nhập dữ liệu từ CV cũ hoặc LinkedIn (chỉ điền ô trống, không ghi đè), tự lưu và cảnh báo khi hai tab sửa cùng lúc. AI viết phần giới thiệu, mô tả dự án và gợi ý kỹ năng. Xuất bản ra `/{slug}`, bật/tắt công khai. |
| CV | Nhiều phiên bản CV. Đồng bộ dữ liệu từ portfolio. Gợi ý từ khóa ATS theo lĩnh vực. Xuất PDF khổ A4. |
| Chia sẻ | Link rút gọn `/s/{mã}` kèm mã QR, đếm lượt mở. Upload ảnh đại diện và ảnh dự án. |
| Thống kê | Biểu đồ lượt xem theo ngày và nguồn truy cập (không tính lượt xem của chính chủ). |
| Dữ liệu cá nhân | Tải toàn bộ dữ liệu (JSON). Xóa tài khoản: gỡ mọi trang công khai ngay, xóa vĩnh viễn sau 30 ngày (Nghị định 13/2023). |
| Quản trị | Số liệu tổng quan. Khóa/mở khóa người dùng, ẩn/bỏ ẩn portfolio (bắt buộc ghi lý do). Quản lý mẫu giao diện: đổi tên, mô tả, nhóm, thứ tự, ẩn/hiện. Nhật ký kiểm duyệt. |
| Thông báo | Chuông thông báo trong ứng dụng, kèm email qua Resend. |

## Cấu trúc thư mục

```
devhub/                  monorepo Turborepo
  apps/api/              NestJS API (prisma/, src/<module>/, test/ e2e)
  apps/web/              Next.js (app/, components/, lib/)
  packages/shared-types/ schema zod và kiểu dữ liệu dùng chung cho API và web
  e2e/                   test trình duyệt (Playwright) cho luồng chính
  scripts/               quét key trong bundle web
docs/                    kiến trúc, API, báo cáo kiểm thử, AI, bảo mật, hướng dẫn lấy key
AI-SDLC/                 tài liệu từng giai đoạn SDLC có AI hỗ trợ (yêu cầu → triển khai)
AI-Design/               bản thiết kế giao diện ban đầu (ảnh, HTML, DESIGN.md)
.agents/skills/          quy ước code và quy tắc nghiệp vụ dùng khi lập trình cùng AI
.github/                 CI (test, gitleaks, audit, e2e, deploy), CodeQL, Dependabot, mẫu issue/PR
render.yaml              cấu hình Render cho API
```

## Chạy trên máy

Cần Node.js 22 trở lên (CI và production dùng Node 24, xem `.nvmrc`) và một database PostgreSQL. Có thể dùng branch dev miễn phí trên Neon.

```bash
cd devhub
npm ci
cp .env.example .env        # điền giá trị theo mục "Biến môi trường" bên dưới
npm run build -w @devhub/shared-types
npm run db:generate -w @devhub/api
npm run db:deploy -w @devhub/api     # chạy migration
npm run dev                          # API ở :4000, web ở :3000
```

**Một số lưu ý:**

- Ở môi trường dev, nếu không có `RESEND_API_KEY` thì email (kèm link xác thực) được in ra log của API.
- Nếu chưa có key AI, đặt `AI_PROVIDER=mock` để AI trả về nội dung mẫu, hoặc `AI_PROVIDER=rules` để chỉ dùng bộ quy tắc.
- Không cấu hình Cloudinary thì chức năng upload ảnh báo "chưa cấu hình"; các phần khác vẫn chạy bình thường.

**Cấp quyền admin** (cố ý không có API cho việc này):

```bash
npm run admin:grant -w @devhub/api -- email@example.com
npm run admin:revoke -w @devhub/api -- email@example.com
```

Người được cấp quyền cần đăng xuất rồi đăng nhập lại. Mục "Quản trị" sẽ hiện trong menu.

## Biến môi trường

Mẫu đầy đủ nằm ở `devhub/.env.example`. File `.env` đã có trong `.gitignore`. **Không bao giờ commit key**, không dán key vào chat hay ảnh chụp màn hình, và không đặt tiền tố `NEXT_PUBLIC_` cho secret.

| Biến | Bắt buộc | Lấy ở đâu |
|---|---|---|
| `DATABASE_URL`, `DIRECT_URL` | Có | Neon → Connection string. Bản pooled (có `-pooler`) cho `DATABASE_URL`, bản direct cho `DIRECT_URL`. |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `REVALIDATE_SECRET` | Có | Tự sinh: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `TOKEN_ENCRYPTION_KEY` | Có | Tự sinh 32 byte: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Có | GitHub → Settings → Developer settings → OAuth Apps. Callback: `<web>/api/auth/github/callback`. Dev và production dùng hai app riêng. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Không | Google Cloud Console → APIs & Services → Credentials → OAuth client ID (Web). Redirect: `<web>/api/auth/google/callback`. Đặt cả hai hoặc không đặt; xem `docs/HUONG-DAN-LAY-KEY.md`. |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Không | Google AI Studio → Get API key. Model khuyên dùng: `gemini-3.5-flash-lite`. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Không | console.groq.com → API Keys. Model: `openai/gpt-oss-120b`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Có trên production | resend.com → API Keys. Cần xác minh domain gửi thư. |
| `CLOUDINARY_URL` | Không | Cloudinary → Dashboard → API environment variable (dạng `cloudinary://…`). |
| `FRONTEND_URL` | Có | Địa chỉ web, ví dụ `https://<tên>.vercel.app`. |
| `SITE_URL` | Không | Địa chỉ công khai của web cho `sitemap.xml`, `robots.txt` và Open Graph. Trên Vercel tự lấy domain production nếu để trống. |
| `AI_PROVIDER` | Không | `auto` (mặc định), `mock` hoặc `rules`. |
| `AI_DAILY_LIMIT_PER_USER`, `AI_GLOBAL_DAILY_BUDGET` | Không | Hạn mức AI, mặc định 10 lượt/người/ngày và 200 lượt/ngày. |
| `MAX_PORTFOLIOS_PER_USER`, `MAX_CVS_PER_USER` | Không | Mặc định 5 và 10. |
| `ACCOUNT_RETENTION_DAYS`, `VIEW_LOG_RETENTION_DAYS` | Không | Mặc định 30 và 365 ngày. |

Dev và production phải dùng **key khác nhau**. Key production chỉ dán thẳng vào Render/Vercel.

## Kiểm thử

```bash
cd devhub
npx turbo run typecheck lint test build                                  # unit test
TEST_DATABASE_URL=postgresql://... npm run test:e2e -w @devhub/api       # API e2e (cần DB riêng để test)
E2E_DATABASE_URL=postgresql://... npm run test:browser -w @devhub/e2e    # luồng chính trên trình duyệt, AI mock
```

Lần đầu chạy test trình duyệt, cài trình duyệt bằng `npx playwright install chromium` (trong `devhub/e2e`). Nếu muốn dùng Chrome đã có sẵn trên máy, đặt `PW_CHANNEL=chrome`. Hai bộ e2e **xóa và seed lại dữ liệu**, nên chỉ trỏ vào database dành riêng cho test, không bao giờ trỏ vào production.

Kết quả gần nhất: **266 unit test, 34 test API e2e, 10 test trình duyệt đều đạt**, `npm audit` 0 lỗ hổng, kèm kiểm thử thủ công từng tính năng. Chi tiết, độ phủ mã và ma trận FR → test ở [`docs/test-report.md`](docs/test-report.md).

CI (`.github/workflows/ci.yml`) chạy cho mỗi PR: gitleaks, `npm audit`, typecheck, lint, unit test, API e2e, test trình duyệt, build và quét bundle web tìm key. Đánh giá AI và bộ tấn công prompt injection chạy riêng, xem `docs/ai-eval-report.md` và `docs/ai-redteam-report.md`.

## Deploy

1. **Database (Neon):** tạo project, dùng branch `main` cho production. Migration tự chạy trong bước build của Render (`db:deploy`).
2. **API (Render):** tạo Blueprint từ `render.yaml` rồi điền các biến có `sync: false` trong Render → Environment. Auto-deploy đang tắt; deploy chạy qua deploy hook của CI.
3. **Web (Vercel):** import repo với root directory `devhub/apps/web`. Đặt `API_INTERNAL_URL=<url Render>` và `REVALIDATE_SECRET` (cùng giá trị với Render).
4. **GitHub:**
   - Thêm các secret `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `RENDER_DEPLOY_HOOK_URL`.
   - Tạo environment `production` (bắt buộc duyệt trước khi deploy).
   - Bảo vệ nhánh `main`.
5. Mỗi lần merge vào `main`, CI chạy toàn bộ kiểm tra rồi deploy web lên Vercel và gọi deploy hook của Render.
6. **Sau khi deploy:** kiểm tra `GET <api>/health`, đăng nhập bằng GitHub, xuất bản thử một portfolio rồi mở trang `/{slug}` bằng cửa sổ ẩn danh.

## Bảo mật

- Báo cáo rà soát theo OWASP Top 10 và OWASP LLM Top 10: [`docs/security-review.md`](docs/security-review.md).
- Quy trình đổi key khi bị lộ hoặc đến hạn nằm ở mục 6 của báo cáo đó.
- Phát hiện lỗ hổng: làm theo [`SECURITY.md`](SECURITY.md), không mở issue công khai.

## Tài liệu và bằng chứng

| Tài liệu | Nội dung |
|---|---|
| `docs/architecture.md` | Kiến trúc hệ thống, sơ đồ module, ER, luồng chính (Mermaid) |
| `docs/api.md` | Danh sách endpoint REST và quyền truy cập |
| `docs/test-report.md` | Báo cáo kiểm thử, độ phủ mã, ma trận truy vết FR → test |
| `CHANGELOG.md` | Lịch sử thay đổi theo từng giai đoạn |
| `SECURITY.md` | Chính sách báo cáo lỗ hổng |
| `CONTRIBUTING.md` | Quy trình nhánh, commit, PR, review và quy ước code |
| `CODE_OF_CONDUCT.md` | Bộ quy tắc ứng xử (Contributor Covenant 2.1) |
| `LICENSE` | Giấy phép MIT |
| `docs/ai-eval-report.md` | Kết quả đánh giá chất lượng AI theo từng phiên bản prompt |
| `docs/ai-redteam-report.md` | Kết quả bộ tấn công prompt injection |
| `docs/security-review.md` | Đối chiếu OWASP, các phát hiện và cách xử lý, quy trình đổi key |
| `docs/HUONG-DAN-LAY-KEY.md` | Hướng dẫn tạo từng key/dịch vụ ngoài |
| `AI-SDLC/`, `AI-Design/`, `chapter3_devhub.md` | Tài liệu quy trình SDLC có AI, thiết kế giao diện, bài phân tích sản phẩm |
| `implementation_plan_v2.md`, `devhub/tasks/prd-devhub.md` | Kế hoạch triển khai và PRD |
| `SRS_DevHub_PortfolioCV.docx`, `PRD_DevHub_Portfolio_CV.docx` | Đặc tả yêu cầu |
| Tab Actions trên GitHub | Lịch sử CI cho từng PR |

## Giới hạn đã biết

- Đăng nhập bằng Google chỉ hiện khi đã tạo OAuth client của Google và đặt `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`; khi app Google còn ở chế độ Testing, chỉ email trong danh sách Test users đăng nhập được.
- Admin quản lý được danh mục mẫu (tên, mô tả, nhóm, thứ tự, ẩn/hiện), nhưng bố cục của một mẫu mới vẫn phải viết bằng code và phát hành.
- Gói miễn phí của Render ngủ sau 15 phút không có request, nên lần gọi đầu có thể chậm khoảng 30–60 giây. Dùng UptimeRobot ping `/health` để giữ API thức.
- Xuất PDF dùng hộp thoại in của trình duyệt (`window.print()`), nên kết quả hiển thị đúng nhất trên Chrome và Edge.
- Access token còn hiệu lực tối đa 15 phút sau khi tài khoản bị khóa hoặc xóa; refresh token bị thu hồi ngay (xem mục 4 của báo cáo bảo mật).
