import { expect, type Page, test } from '@playwright/test';
import { USER, WEB_URL } from '../env';

// One user walks the whole product, in order: sign in → portfolio with AI (mock)
// → publish → public page → views → CV → data export → delete account.
test.describe.configure({ mode: 'serial' });

let page: Page;
let slug = '';

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});

test.afterAll(async () => {
  await page.close();
});

async function signIn(password = USER.password) {
  await page.goto('/login');
  await page.getByLabel('Địa chỉ Email').fill(USER.email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

test('sign in: wrong password is refused, right password opens the workspace', async () => {
  await signIn('not-the-password');
  await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible();
  await signIn();
  await expect(page).toHaveURL(/\/workspace/);
  await expect(page.getByText(USER.name).first()).toBeVisible();
});

test('portfolio: prefilled from GitHub, AI draft (mock), publish', async () => {
  await page.goto('/workspace/portfolio');
  await page.getByRole('button', { name: 'Tạo portfolio đầu tiên' }).click();
  await expect(page).toHaveURL(/\/workspace\/portfolio\/[0-9a-f-]{36}$/);
  await expect(page.getByLabel('Họ tên *')).toHaveValue(USER.name);
  await expect(page.getByLabel('Tên dự án *').first()).toHaveValue(/task-api|shop-web/);

  await page.getByRole('button', { name: 'Gợi ý bằng AI' }).first().click();
  await page.getByRole('button', { name: 'Dùng bản này' }).click();
  await expect(page.getByLabel('Giới thiệu bản thân')).not.toHaveValue('');
  await expect(page.getByText('Đã lưu mọi thay đổi')).toBeVisible();

  // A new item stays open while its title is typed (it used to collapse after the first key).
  const projects = page.getByRole('region', { name: 'Dự án' });
  await projects.getByRole('button', { name: '+ Thêm dự án' }).click();
  const added = projects.locator('details').last();
  await added.getByLabel('Tên dự án *').pressSequentially('Blog cá nhân');
  await expect(added).toHaveJSProperty('open', true);
  await added.getByLabel('Công nghệ').fill('Astro');
  await expect(added.locator('summary')).toContainText('Blog cá nhân');

  // FR-PF-07: preview the saved draft on desktop and phone widths.
  await page.getByRole('button', { name: 'Xem trước' }).click();
  const preview = page.getByTestId('draft-preview');
  await expect(preview.getByRole('heading', { name: USER.name })).toBeVisible();
  await page.getByRole('radio', { name: 'Điện thoại' }).click();
  await expect.poll(async () => (await preview.boundingBox())?.width).toBeLessThanOrEqual(390);
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();

  // FR-INT-02: import from an old CV. Only selected sections, existing data kept.
  await page.getByRole('button', { name: 'Nhập từ CV / LinkedIn' }).click();
  await page.getByLabel('Nội dung CV').fill(
    ['Người Khác', 'Backend Developer', '', 'Kinh nghiệm', 'Công ty ABC - Backend Developer', '03/2021 - Hiện tại', '- Xây dựng API', '', 'Kỹ năng', 'Kubernetes, Terraform'].join('\n'),
  );
  await page.getByRole('button', { name: 'Phân tích' }).click();
  const importDialog = page.getByRole('dialog', { name: 'Nhập từ CV cũ hoặc LinkedIn' });
  await importDialog.getByRole('checkbox', { name: /Giới thiệu/ }).uncheck();
  await importDialog.getByRole('button', { name: 'Áp dụng 2 mục' }).click();
  await expect(page.getByText('Đã nhập dữ liệu từ CV')).toBeVisible();
  await expect(page.getByText('Kubernetes').first()).toBeVisible();
  await expect(page.getByLabel('Họ tên *')).toHaveValue(USER.name);

  await page.getByRole('button', { name: 'Xuất bản', exact: true }).click();
  await expect(page.getByText(/Đã xuất bản · Công khai/)).toBeVisible();
  const url = await page.getByText(new RegExp(`^${WEB_URL}/[a-z0-9-]+$`)).first().innerText();
  slug = url.slice(WEB_URL.length + 1);
  expect(slug).toMatch(/^[a-z0-9-]+$/);
});

test('public page: visible to anonymous visitors and counted once', async ({ browser }) => {
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  const beacon = v.waitForResponse((r) => r.url().endsWith(`/api/public/portfolios/${slug}/views`));
  await v.goto(`/${slug}`);
  await expect(v.getByRole('heading', { name: USER.name })).toBeVisible();
  expect((await beacon).status()).toBe(204);
  await v.goto('/khong-ton-tai-trang-nay');
  await expect(v.getByText(/Không tìm thấy|404/).first()).toBeVisible();
  await visitor.close();

  await page.reload();
  await page.getByText('Thống kê lượt xem').click();
  // Exactly one view: the visitor's. The owner's own visits are never counted.
  await expect(page.getByText('tổng từ trước tới nay').locator('xpath=..')).toHaveText(/^1\s*tổng từ trước tới nay$/);
});

test('CV: created from the portfolio, with ATS hints', async () => {
  await page.goto('/workspace/cv');
  const create = page.getByRole('button', { name: '+ Tạo CV' });
  await expect(create).toBeEnabled();
  await create.click();
  await expect(page).toHaveURL(/\/workspace\/cv\/[0-9a-f-]{36}$/);
  await expect(page.getByText(/Gợi ý ATS · \d+%/)).toBeVisible();
  await expect(page.getByText('task-api').first()).toBeVisible();

  // PDF export while an auto-save is running must not roll the editor back to the older copy.
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await page.getByRole('button', { name: 'Docker', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm 1 vào kỹ năng' }).click();
  await page.waitForTimeout(2050); // the 2 s debounce has just fired
  await page.getByRole('button', { name: '⬇ Tải PDF' }).click();
  await expect(page.getByText(/Xuất PDF lần cuối: \d/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Kỹ năng' }).getByRole('button', { name: 'Xóa Docker' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Kỹ năng' }).getByRole('button', { name: 'Xóa Docker' })).toBeVisible();
});

test('account: export data, then delete the account', async () => {
  await page.goto('/workspace/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Tải dữ liệu (JSON)' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^devhub-data-\d{4}-\d{2}-\d{2}\.json$/);

  await page.getByRole('button', { name: 'Xóa tài khoản…' }).click();
  await page.getByLabel('Email xác nhận').fill(USER.email);
  await page.getByLabel('Mật khẩu').fill(USER.password);
  await page.getByRole('button', { name: 'Xóa vĩnh viễn tài khoản' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/`);

  const res = await page.request.get(`/api/public/portfolios/${slug}`);
  expect(res.status()).toBe(404);
  await signIn();
  await expect(page.getByText('Email hoặc mật khẩu không đúng')).toBeVisible();
});
