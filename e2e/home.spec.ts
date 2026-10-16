import { expect, test } from '@playwright/test';
for (const width of [1280, 1366, 1440]) {
  test(`home apresenta os dois modos em ${width}px sem inicializar Firebase`, async ({ page }) => {
    await page.setViewportSize({
      width,
      height: width === 1440 ? 900 : width === 1366 ? 768 : 720,
    });
    const external: string[] = [];
    page.on('request', (request) => {
      if (!['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname))
        external.push(request.url());
    });
    await page.goto('/');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'AI Chess', level: 1 })).toBeVisible();
    const local = main.getByRole('link', { name: 'Jogar localmente', exact: true });
    const gemini = main.getByRole('link', { name: 'Jogar com Gemini', exact: true });
    await expect(local).toBeVisible();
    await expect(gemini).toBeVisible();
    await expect(main.getByText(/solicite acesso/)).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight),
    ).toBe(true);
    await local.focus();
    await page.keyboard.press('Tab');
    await expect(gemini).toBeFocused();
    expect(external).toEqual([]);
    if (width === 1280)
      await page.screenshot({ path: test.info().outputPath('home-ai-chess.png') });
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/local$/);
  });
}
