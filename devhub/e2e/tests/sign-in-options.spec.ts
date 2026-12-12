import { expect, test } from '@playwright/test';

// FR-AUTH-04: the browser run has no Google client configured, so the login
// page must not offer Google, while Google error codes still read clearly.
test('login page offers only configured providers and explains Google errors', async ({ page }) => {
  const providers = page.waitForResponse((r) => r.url().endsWith('/api/auth/providers'));
  await page.goto('/login?error=google_state');
  expect(await (await providers).json()).toEqual({ github: true, google: false });

  await expect(page.getByRole('link', { name: 'Đăng nhập với GitHub' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập với Google' })).toHaveCount(0);
  await expect(page.getByText('Phiên đăng nhập Google đã hết hạn. Vui lòng thử lại.')).toBeVisible();
});
