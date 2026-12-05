// Kiểm tra file .env đã điền đủ chưa.
// Chỉ in TÊN biến và trạng thái, không bao giờ in giá trị.
// Chạy: node scripts/check-env.mjs   (trong thư mục devhub/)
import { readFileSync, existsSync } from 'node:fs';

const file = new URL('../.env', import.meta.url);
if (!existsSync(file)) {
  console.error('Không tìm thấy devhub/.env');
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, '')];
    }),
);

// [tên biến, cần từ giai đoạn, kiểm tra định dạng (không lộ giá trị)]
const checks = [
  ['DATABASE_URL', 2, (v) => /^postgres(ql)?:\/\/.+-pooler\./.test(v) || 'phải là chuỗi Neon có "-pooler"'],
  ['DIRECT_URL', 2, (v) => (/^postgres(ql)?:\/\//.test(v) && !v.includes('-pooler.')) || 'phải là chuỗi Neon KHÔNG có "-pooler"'],
  ['JWT_SECRET', 4, (v) => v.length >= 32 || 'quá ngắn'],
  ['JWT_REFRESH_SECRET', 4, (v) => v.length >= 32 || 'quá ngắn'],
  ['TOKEN_ENCRYPTION_KEY', 4, (v) => Buffer.from(v, 'base64').length === 32 || 'phải là 32 byte base64'],
  ['REVALIDATE_SECRET', 4, (v) => v.length >= 32 || 'quá ngắn'],
  ['GITHUB_CLIENT_ID', 4, (v) => /^(Ov23|Iv1\.)?[A-Za-z0-9.]{16,}$/.test(v) || 'định dạng lạ'],
  ['GITHUB_CLIENT_SECRET', 4, (v) => /^[a-f0-9]{40}$/.test(v) || 'phải là 40 ký tự hex'],
  ['GEMINI_API_KEY', 4, (v) => /^(AIza|AQ\.)/.test(v) || 'thường bắt đầu bằng "AIza" hoặc "AQ."'],
  ['GEMINI_MODEL', 4, (v) => /^gemini-/.test(v) || 'thường bắt đầu bằng "gemini-"'],
  ['GROQ_API_KEY', 4, (v) => v.startsWith('gsk_') || 'thường bắt đầu bằng "gsk_"'],
  ['GROQ_MODEL', 4, () => true],
  ['RESEND_API_KEY', 4, (v) => v.startsWith('re_') || 'thường bắt đầu bằng "re_"'],
  ['CLOUDINARY_URL', 6, (v) => v.startsWith('cloudinary://') || 'phải bắt đầu bằng "cloudinary://"'],
];

let missing = 0;
for (const [name, phase, check] of checks) {
  const v = env[name] ?? '';
  if (!v) {
    console.log(`[ TRỐNG ] ${name.padEnd(22)} cần từ giai đoạn ${phase}`);
    missing++;
    continue;
  }
  const ok = check(v);
  console.log(ok === true ? `[  OK   ] ${name}` : `[ XEM LẠI ] ${name.padEnd(22)} ${ok}`);
}
console.log(missing ? `\nCòn ${missing} biến trống.` : '\nĐã điền đủ.');
