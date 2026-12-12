# Hướng dẫn lấy key và biến môi trường cho DevHub

Mọi dịch vụ dưới đây đều miễn phí và không cần thẻ tín dụng. Giao diện các trang có thể thay đổi so với mô tả, nhưng tên mục thường giữ nguyên.

---

## 0. Quy tắc an toàn (đọc trước)

1. **Chỉ dán key vào file `devhub/.env`** trên máy bạn. File này đã nằm trong `.gitignore`.
2. **Không dán key vào:** chat nhóm, Zalo/Messenger, khung chat với AI, issue/PR trên GitHub, ảnh chụp màn hình, slide, video demo.
3. **Không tạo file kiểu `.env.dev`, `.env.backup`**: các tên này chưa được `.gitignore` chặn. Chỉ dùng đúng tên `.env`.
4. **Dev và production dùng key khác nhau.** Key trong `.env` trên máy chỉ dùng cho dev.
5. Nhiều key **chỉ hiện một lần** lúc tạo. Copy ngay vào `.env`, đồng thời lưu vào trình quản lý mật khẩu (Bitwarden miễn phí).
6. Nghi bị lộ key thì **thu hồi ngay** trên trang của nhà cung cấp rồi tạo key mới.

Sau mỗi bước, kiểm tra bằng lệnh (chỉ in tên biến, không in giá trị):

```bash
cd devhub
node scripts/check-env.mjs
```

4 biến `JWT_SECRET`, `JWT_REFRESH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `REVALIDATE_SECRET` đã được sinh ngẫu nhiên sẵn trong `.env`, bạn không cần làm gì.

---

## Thứ tự làm

| Bước | Dịch vụ | Biến | Cần từ giai đoạn |
|---|---|---|---|
| 1 | Neon | `DATABASE_URL`, `DIRECT_URL` | 2 |
| 2 | GitHub OAuth App | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | 4 |
| 3 | Google AI Studio | `GEMINI_API_KEY`, `GEMINI_MODEL` | 4 |
| 4 | Groq | `GROQ_API_KEY`, `GROQ_MODEL` | 4 |
| 5 | Resend | `RESEND_API_KEY` | 4 (chỉ khi làm đăng ký bằng email) |
| 6 | Cloudinary | `CLOUDINARY_URL` | 6 |
| 7 | Render, Vercel, UptimeRobot, GitHub Settings | Cấu hình production | 2 trở đi |

---

## Bước 1 — Neon (database)

1. Vào **neon.com** → **Sign up** → đăng nhập bằng GitHub.
2. Tạo project:
   - **Project name:** `devhub`
   - **Postgres version:** để mặc định
   - **Region:** chọn **AWS Asia Pacific (Singapore)** (gần Việt Nam nhất, và trùng region với Render ở bước 7)
3. Tạo nhánh riêng cho dev: menu **Branches** → **New branch** → tên `dev`, tách từ `main`.
   - Nhánh `main` dành cho production, nhánh `dev` dành cho máy bạn. Hai nhánh có dữ liệu tách biệt.
4. Ở trang **Dashboard**, bấm **Connect**:
   - Chọn **Branch:** `dev`, **Database:** `neondb`, **Role:** mặc định.
   - **Bật** "Connection pooling" → copy chuỗi (trong host có chữ `-pooler`) → dán vào `DATABASE_URL`.
   - **Tắt** "Connection pooling" → copy chuỗi (không có `-pooler`) → dán vào `DIRECT_URL`.
5. Chuỗi có dạng `postgresql://neondb_owner:PASSWORD@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require`. Phần thay cho `PASSWORD` chính là bí mật, đừng để lộ.

---

## Bước 2 — GitHub OAuth App (đăng nhập bằng GitHub)

Mỗi OAuth App chỉ có **một** callback URL, nên cần tạo 2 app: một cho dev, một cho production.

### App cho dev (làm ngay)

1. Vào **github.com** → ảnh đại diện → **Settings** → **Developer settings** (cuối menu trái) → **OAuth Apps** → **New OAuth App**.
2. Điền:
   - **Application name:** `DevHub (dev)`
   - **Homepage URL:** `http://localhost:3000`
   - **Authorization callback URL:** `http://localhost:3000/api/auth/github/callback`
   - **Enable Device Flow:** không tích
3. Bấm **Register application**.
4. Copy **Client ID** → dán vào `GITHUB_CLIENT_ID`.
5. Bấm **Generate a new client secret** → copy ngay (chỉ hiện một lần) → dán vào `GITHUB_CLIENT_SECRET`.

### App cho production (làm ở giai đoạn 2, khi đã có domain Vercel)

Lặp lại các bước trên với:
- **Application name:** `DevHub`
- **Homepage URL:** `https://<tên-app>.vercel.app`
- **Authorization callback URL:** `https://<tên-app>.vercel.app/api/auth/github/callback`

Client ID và secret của app này **không** điền vào `.env` trên máy, mà điền vào Render ở bước 7.

### Google (đăng nhập bằng Google, không bắt buộc)

Nút "Đăng nhập với Google" chỉ hiện khi đặt đủ cả `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET`. Không đặt thì hệ thống vẫn chạy bình thường với email và GitHub.

1. Vào **console.cloud.google.com** → tạo project (ví dụ `DevHub`).
2. **APIs & Services** → **OAuth consent screen** → chọn **External** → điền tên app, email hỗ trợ → scope chỉ cần `openid`, `email`, `profile` → thêm email của nhóm vào **Test users** (khi app còn ở chế độ Testing).
3. **APIs & Services** → **Credentials** → **Create credentials** → **OAuth client ID** → loại **Web application**.
4. **Authorized redirect URIs**: thêm cả hai
   - `http://localhost:3000/api/auth/google/callback` (dev)
   - `https://<tên-app>.vercel.app/api/auth/google/callback` (production)
5. Copy **Client ID** → `GOOGLE_CLIENT_ID`, **Client secret** → `GOOGLE_CLIENT_SECRET`. Trên máy dán vào `.env`; production dán vào Render ở bước 7. Nên tạo hai client riêng cho dev và production.

---

## Bước 3 — Google AI Studio (Gemini)

1. Vào **aistudio.google.com** → đăng nhập bằng tài khoản Google.
2. Bấm **Get API key** → **Create API key**. Nếu được hỏi, chọn tạo trong một project Google Cloud mới.
3. Copy key (bắt đầu bằng `AIza`) → dán vào `GEMINI_API_KEY`.
4. **Không bật billing** (không gắn thẻ) cho project này. Có billing thì project chuyển sang gói trả phí và bị tính tiền theo lượt dùng.
5. **Giới hạn key** (khuyến nghị, để key bị lộ cũng chỉ dùng được cho Gemini):
   - Vào **console.cloud.google.com** → chọn đúng project → **APIs & Services** → **Credentials**.
   - Bấm vào key vừa tạo → **API restrictions** → **Restrict key** → chỉ chọn **Generative Language API** → **Save**.
6. Chọn model:
   - Trong AI Studio, mở danh sách model ở khung bên phải.
   - Chọn một model **Flash** đang có gói miễn phí → copy **mã model** (dạng `gemini-...-flash`) → dán vào `GEMINI_MODEL`.
   - Xem giới hạn miễn phí của model đó ở mục **Rate limits** trong AI Studio.

---

## Bước 4 — Groq (AI dự phòng và chấm điểm)

1. Vào **console.groq.com** → đăng nhập bằng Google hoặc GitHub.
2. Menu **API Keys** → **Create API Key** → đặt tên `devhub-dev` → copy ngay (chỉ hiện một lần, bắt đầu bằng `gsk_`) → dán vào `GROQ_API_KEY`.
3. Menu **Models** (hoặc **Docs → Models**): chọn một model Llama loại lớn đang có → copy mã model → dán vào `GROQ_MODEL`.
4. Xem giới hạn miễn phí của tài khoản ở menu **Settings → Limits**.

---

## Bước 5 — Resend (gửi email)

Chỉ cần khi nhóm làm đăng ký bằng email/mật khẩu. Nếu chỉ đăng nhập bằng GitHub, bỏ qua bước này.

1. Vào **resend.com** → **Sign up**.
2. Menu **API Keys** → **Create API Key**:
   - **Name:** `devhub-dev`
   - **Permission:** **Sending access** (không chọn Full access)
3. Copy key (bắt đầu bằng `re_`, chỉ hiện một lần) → dán vào `RESEND_API_KEY`.

**Giới hạn cần biết:** khi chưa xác minh tên miền riêng, Resend chỉ gửi được từ địa chỉ `onboarding@resend.dev` và **chỉ tới chính email bạn đã đăng ký Resend**. Như vậy đủ để demo luồng xác thực email bằng tài khoản của bạn. Muốn gửi cho người dùng bất kỳ thì phải mua tên miền, nên kế hoạch xếp đăng ký bằng email vào mức "Mở rộng".

---

## Bước 6 — Cloudinary (upload ảnh, giai đoạn 6)

1. Vào **cloudinary.com** → **Sign up for free**.
2. Ở **Dashboard** (hoặc **Settings → API Keys**), tìm mục **API environment variable**.
3. Copy toàn bộ chuỗi dạng `cloudinary://<api_key>:<api_secret>@<cloud_name>` → dán vào `CLOUDINARY_URL`.

---

## Bước 7 — Cấu hình production (từ giai đoạn 2)

Các bước này **không điền vào `.env` trên máy**, mà điền trên trang quản trị của từng dịch vụ.

### 7.1. Sinh secret riêng cho production

Chạy lệnh sau **4 lần**, mỗi lần được một giá trị cho `JWT_SECRET`, `JWT_REFRESH_SECRET`, `TOKEN_ENCRYPTION_KEY`, `REVALIDATE_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Dán thẳng vào Render/Vercel, không lưu ra file. (Render có thể tự sinh `JWT_SECRET` và `JWT_REFRESH_SECRET`, nên thực tế bạn chỉ cần sinh 2 giá trị còn lại.)

### 7.2. Render (backend)

1. **render.com** → đăng nhập bằng GitHub → cấp quyền cho repo DevHub.
2. **New** → **Blueprint** → chọn repo → Render đọc file `render.yaml`.
3. Chọn **Region: Singapore**.
4. Render hỏi giá trị cho các biến `sync: false`. Điền:
   - `DATABASE_URL`, `DIRECT_URL`: chuỗi Neon của nhánh **`main`** (không phải `dev`).
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`: của OAuth App **production**.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (không bắt buộc): OAuth client **production** của Google ở bước 2.
   - `GEMINI_API_KEY`, `GROQ_API_KEY`, `RESEND_API_KEY`: nên tạo key **mới** riêng cho production (đặt tên `devhub-prod`).
   - `GEMINI_MODEL`, `GROQ_MODEL`: giống trên máy.
   - `TOKEN_ENCRYPTION_KEY`, `REVALIDATE_SECRET`: giá trị vừa sinh ở 7.1.
   - `FRONTEND_URL`: `https://<tên-app>.vercel.app`
5. Sau khi deploy xong, copy URL dạng `https://devhub-api-xxxx.onrender.com`.

### 7.3. Vercel (frontend)

1. **vercel.com** → đăng nhập bằng GitHub → **Add New → Project** → import repo.
2. **Root Directory:** `devhub/apps/web`.
3. **Environment Variables:**
   - `API_INTERNAL_URL` = URL Render ở bước 7.2
   - `REVALIDATE_SECRET` = **cùng giá trị** đã điền trên Render
4. **Không** thêm bất kỳ key AI, key GitHub hay chuỗi database nào vào Vercel. **Không** đặt tên biến bắt đầu bằng `NEXT_PUBLIC_` cho giá trị bí mật.

### 7.4. UptimeRobot (giữ backend thức)

1. **uptimerobot.com** → **Sign up**.
2. **New monitor** → loại **HTTP(s)** → URL: `<URL Render>/health` → **Interval: 5 minutes** → **Create**.

### 7.5. GitHub repo (cần quyền admin của repo)

Repo thuộc organization `devhub-team-cd4` (chuyển từ tài khoản `KinhNguyenss` ngày 12/12/2026). Thành viên có role Owner của organization làm các bước dưới đây.

1. **Settings → Code security** (hoặc **Advanced Security**): bật **Dependabot alerts**, **Secret scanning**, **Push protection**. Với repo private, một số mục có thể không có.
2. **Settings → Branches → Add rule** cho `main`: bật **Require status checks to pass** (chọn job CI khi đã có).
3. **Settings → Secrets and variables → Actions → New repository secret**, cho workflow đánh giá AI:
   - Secret `EVAL_GEMINI_API_KEY`, `EVAL_GROQ_API_KEY`: nên dùng key riêng, để chạy đánh giá không ăn vào quota của production.
   - Tab **Variables**: `EVAL_GEMINI_MODEL`, `EVAL_GROQ_MODEL` (tên model, không phải bí mật).
   - Chạy: **Actions → AI eval → Run workflow**.

---

## Kiểm tra cuối

```bash
cd devhub
node scripts/check-env.mjs
```

Tất cả biến cần cho giai đoạn đang làm đều phải là `OK`. Biến báo `XEM LẠI` thì kiểm tra lại xem có copy thiếu ký tự, dư khoảng trắng hay dán nhầm ô không.
