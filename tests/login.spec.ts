import { expect, test } from '@playwright/test';

// Always run login verification starting from a completely unauthenticated browser state.
test.use({ storageState: { cookies: [], origins: [] } });

for (const vp of [
  { width: 1366, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`Gates the game behind the War Room login screen and signs out at ${vp.width}px`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize(vp);
    await page.goto('/');

    // Game map & HUD must not mount before authentication.
    await expect(page.locator('battle-login')).toBeVisible();
    await expect(page.locator('battle-campaign')).toHaveCount(0);
    await expect(page.locator('.clock')).toHaveCount(0);

    // Reject missing and invalid credentials.
    await page.getByRole('button', { name: 'Enter War Room' }).click();
    await expect(page.getByRole('alert')).toContainText('Enter both username and password');

    await page.getByLabel('Username').fill('admin123');
    await page.getByLabel('Password', { exact: true }).fill('wrongpass');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await page.getByRole('button', { name: 'Enter War Room' }).click();
    await expect(page.getByRole('alert')).toContainText('Access denied');
    await expect(page.locator('battle-campaign')).toHaveCount(0);

    // The matching password alone must not grant access to a different username.
    await page.getByLabel('Username').fill('other-commander');
    await page.getByLabel('Password', { exact: true }).fill('admin123');
    await page.getByRole('button', { name: 'Enter War Room' }).click();
    await expect(page.getByRole('alert')).toContainText('Access denied');
    await expect(page.locator('battle-campaign')).toHaveCount(0);

    // Restore the configured username and verify the War Room boots.
    await page.getByLabel('Username').fill('admin123');
    await page.getByLabel('Password', { exact: true }).press('Enter');
    await expect(page.locator('battle-login')).toHaveCount(0);
    await expect(page.locator('.clock strong')).toHaveText(/01 Sep(t)? 1939/i);

    // Reloading remains signed in while "Keep me signed in" is checked.
    await page.reload();
    await expect(page.locator('.clock strong')).toHaveText(/01 Sep(t)? 1939/i);

    // Sign out from the Campaign menu locks the War Room immediately.
    await page.getByRole('button', { name: 'Campaign menu' }).click();
    await page.getByRole('button', { name: 'Sign out of War Room' }).click();
    await expect(page.locator('battle-login')).toBeVisible();
    await expect(page.locator('battle-campaign')).toHaveCount(0);

    expect(errors).toEqual([]);
  });
}
