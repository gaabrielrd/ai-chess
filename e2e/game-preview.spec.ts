import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`prévia de partida em hover e teclado em ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    // This test exercises preview rendering, with no random draw offer interrupting the move.
    await page.addInitScript(() => {
      Math.random = () => 0.8;
    });
    await page.goto('/local');
    await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
    await page.getByRole('button', { name: 'Começar jogo local' }).click();
    await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
    await page.getByRole('button', { name: /e4 vazia destino legal/ }).click();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await page.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
    const before = await page.evaluate(() => localStorage.getItem('ai-chess:local:v1'));
    const link = page.getByRole('link', { name: /Partida de/ });
    await link.hover();
    const tooltip = page.getByRole('tooltip');
    await expect(tooltip.getByRole('img')).toHaveAccessibleName(/e4: peão branco/);
    const bounds = (await tooltip.boundingBox())!;
    expect(bounds.width).toBeGreaterThanOrEqual(350);
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);
    await tooltip.hover();
    await expect(tooltip).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('game-preview.png') });
    await page.keyboard.press('Escape');
    await expect(tooltip).not.toBeVisible();
    await page.mouse.move(0, 0);
    await link.focus();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(tooltip).not.toBeVisible();
    await expect(link).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('ai-chess:local:v1'))).toBe(before);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toBeVisible();
  });
}
