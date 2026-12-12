import { expect, type Page, test } from '@playwright/test';
import { ADMIN } from '../env';

// FR-TPL-01: the gallery filters by category. FR-TPL-02: an admin hides a
// template and it disappears from the gallery, then shows it again.
test.describe.configure({ mode: 'serial' });

let page: Page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto('/login');
  await page.getByLabel('Địa chỉ Email').fill(ADMIN.email);
  await page.getByLabel('Mật khẩu').fill(ADMIN.password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(/\/workspace/);
});

test.afterAll(async () => {
  await page.close();
});

const card = (name: string) => page.getByRole('button', { name: new RegExp(name) });

test('gallery: every template is listed and the category filter works', async () => {
  await page.goto('/workspace/templates');
  for (const name of ['Developer Dark', 'Classic Terminal', 'Swiss Clean', 'Bento Grid']) await expect(card(name)).toBeVisible();

  await page.getByRole('tab', { name: 'Tối giản' }).click();
  await expect(card('Swiss Clean')).toBeVisible();
  await expect(card('Bento Grid')).toBeHidden();
  await expect(card('Classic Terminal')).toBeHidden();
});

test('admin hides a template, the gallery drops it, then it comes back', async () => {
  await page.goto('/workspace/admin');
  await page.getByRole('tab', { name: 'Mẫu giao diện' }).click();
  const bento = page.getByRole('region', { name: 'Mẫu Bento Grid' });
  await bento.getByRole('button', { name: 'Ẩn mẫu' }).click();
  await expect(page.getByText('Đã ẩn mẫu Bento Grid.')).toBeVisible();
  await expect(bento.getByText('Đã ẩn', { exact: true })).toBeVisible();

  // The default template cannot be hidden.
  await expect(page.getByRole('region', { name: 'Mẫu Developer Dark' }).getByRole('button', { name: 'Ẩn mẫu' })).toBeDisabled();

  await page.goto('/workspace/templates');
  await expect(card('Swiss Clean')).toBeVisible();
  await expect(card('Bento Grid')).toBeHidden();

  await page.goto('/workspace/admin');
  await page.getByRole('tab', { name: 'Mẫu giao diện' }).click();
  await page.getByRole('region', { name: 'Mẫu Bento Grid' }).getByRole('button', { name: 'Hiển thị lại' }).click();
  await expect(page.getByText('Đã hiển thị lại mẫu Bento Grid.')).toBeVisible();

  await page.getByRole('tab', { name: 'Nhật ký kiểm duyệt' }).click();
  await expect(page.getByText('mẫu bento').first()).toBeVisible();

  await page.goto('/workspace/templates');
  await expect(card('Bento Grid')).toBeVisible();
});
