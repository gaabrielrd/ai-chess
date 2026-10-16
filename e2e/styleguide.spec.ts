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

test('dropdown personalizado usa o tema, teclado e camada superior dentro do modal', async ({
  page,
}) => {
  await page.goto('/styleguide');
  expect(await page.evaluate(() => CSS.supports('appearance', 'base-select'))).toBe(true);
  const select = page.getByLabel('Sua cor');
  await expect(select).toHaveCSS('appearance', 'base-select');
  expect(
    await select.evaluate(
      (element) => getComputedStyle(element, '::picker(select)').backgroundColor,
    ),
  ).toBe('rgb(21, 28, 39)');
  await select.click();
  await expect(page.getByRole('option', { name: 'Pretas', exact: true }).first()).toBeVisible();
  await expect
    .poll(() => select.evaluate((element) => getComputedStyle(element, '::picker(select)').opacity))
    .toBe('1');
  await page.screenshot({ path: '/private/tmp/ai-chess-themed-dropdown.png' });
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(select).toHaveValue('b');
  await page.getByRole('button', { name: 'Abrir diálogo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Encerrar partida?' });
  const modalSelect = dialog.getByLabel('Cor no diálogo');
  await modalSelect.click();
  await dialog.getByRole('option', { name: 'Pretas', exact: true }).click();
  await expect(modalSelect).toHaveValue('b');
  await modalSelect.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir diálogo' })).toBeFocused();
});

test('header mantém Gemini e login e preserva acesso direto ao styleguide', async ({ page }) => {
  await page.goto('/styleguide');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'Jogar com Gemini' })).toHaveAttribute(
    'href',
    '/firebase',
  );
  await expect(header.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Styleguide' })).toHaveCount(0);
  await expect(header.getByText('Acesso conectado')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Styleguide', exact: true })).toBeVisible();
});
