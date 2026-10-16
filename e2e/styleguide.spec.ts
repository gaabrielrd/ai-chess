import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('usa o sistema visual escuro em campos, ações, erros e diálogos', async ({ page }) => {
  await page.goto('/styleguide');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(12, 16, 23)');
  await expect(page.getByRole('button', { name: 'Ação primária' })).toHaveCSS(
    'background-color',
    'rgb(125, 226, 206)',
  );
  await expect(page.getByText('Informe um e-mail válido')).toHaveCSS('color', 'rgb(255, 171, 178)');
  const trigger = page.getByRole('button', { name: 'Abrir diálogo' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Encerrar partida?' });
  await expect(dialog).toBeVisible();
  // Tab permanece no modal; não alcança os links do cabeçalho.
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await page.screenshot({ path: '/private/tmp/ai-chess-dark-styleguide.png', fullPage: true });
});

test('mantém a referência visual da nova interface', async ({ page }) => {
  const snapshot = 'interface-escura.png';
  test.skip(
    !existsSync(join('e2e', '__screenshots__', process.platform, snapshot)) &&
      test.info().config.updateSnapshots === 'missing',
    'Gere a referência da plataforma com npm run test:e2e:update',
  );
  await page.goto('/styleguide');
  await expect(page).toHaveScreenshot(snapshot, { fullPage: true });
});
