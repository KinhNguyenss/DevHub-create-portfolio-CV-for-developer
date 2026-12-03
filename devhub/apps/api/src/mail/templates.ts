import type { MailMessage } from './mail.service.js';

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function layout(name: string, intro: string, cta: string, link: string, outro: string): Pick<MailMessage, 'text' | 'html'> {
  const n = escapeHtml(name);
  return {
    text: `Xin chào ${name},\n\n${intro}\n\n${link}\n\n${outro}\n\n— DevHub`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#0f172a">
<p>Xin chào ${n},</p><p>${escapeHtml(intro)}</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#2563eb;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${escapeHtml(cta)}</a></p>
<p style="color:#64748b;font-size:13px">${escapeHtml(outro)}</p><p>— DevHub</p></div>`,
  };
}

export function verifyEmailMail(to: string, name: string, link: string): MailMessage {
  return {
    to,
    subject: 'Xác thực email DevHub',
    ...layout(name, 'Bấm vào nút bên dưới để xác thực email và kích hoạt tài khoản DevHub.', 'Xác thực email', link, 'Liên kết có hiệu lực 24 giờ. Nếu bạn không đăng ký DevHub, hãy bỏ qua email này.'),
  };
}

export function resetPasswordMail(to: string, name: string, link: string): MailMessage {
  return {
    to,
    subject: 'Đặt lại mật khẩu DevHub',
    ...layout(name, 'Có yêu cầu đặt lại mật khẩu cho tài khoản DevHub của bạn.', 'Đặt lại mật khẩu', link, 'Liên kết dùng được một lần trong 1 giờ. Nếu không phải bạn yêu cầu, hãy bỏ qua email này; mật khẩu sẽ không đổi.'),
  };
}

export function welcomeMail(to: string, name: string, link: string): MailMessage {
  return {
    to,
    subject: 'Chào mừng bạn đến với DevHub',
    ...layout(
      name,
      'Tài khoản DevHub của bạn đã sẵn sàng. Kết nối GitHub, để AI soạn nội dung, rồi xuất bản portfolio và tạo CV chuẩn ATS chỉ trong vài phút.',
      'Bắt đầu tạo portfolio',
      link,
      'Bạn nhận email này vì vừa tạo tài khoản DevHub.',
    ),
  };
}
