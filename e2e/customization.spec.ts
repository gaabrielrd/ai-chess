import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
const key = 'ai-chess:appearance:v1';
for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`prévia, teclado e aplicação sem alterar geometria em ${viewport.width}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const external: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url());
    });
    await page.goto('/local');
    await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
    await page.getByRole('button', { name: 'Começar jogo local' }).click();
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    const before = await board.boundingBox();
    const trigger = page.getByRole('banner').getByRole('button', { name: 'Personalização' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Personalização' });
    await dialog.getByRole('button', { name: 'Geométrico', exact: true }).click();
    await dialog.getByRole('button', { name: 'Oceano', exact: true }).click();
    await dialog.getByRole('button', { name: 'Madeira', exact: true }).click();
    const preview = dialog.getByRole('region', { name: 'Prévia combinada' });
    await expect(preview).toHaveAttribute('data-theme', 'ocean');
    await expect(preview.locator('svg[data-piece-set="geometric"]').first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(dialog.getByRole('button', { name: 'Aplicar' })).toBeInViewport();
    for (let i = 0; i < 18; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }
    await page.screenshot({ path: test.info().outputPath('personalizacao.png') });
    await dialog.getByRole('button', { name: 'Fechar diálogo' }).focus();
    await page.keyboard.press('Shift+Tab');
    await expect(dialog.getByRole('button', { name: 'Aplicar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await trigger.click();
    await dialog.getByRole('button', { name: 'Clube', exact: true }).click();
    await dialog.getByRole('button', { name: 'Ameixa', exact: true }).click();
    await dialog.getByRole('button', { name: 'Floresta', exact: true }).click();
    await dialog.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'plum');
    await expect(page.locator('html')).toHaveAttribute('data-board', 'forest');
    await expect(board.locator('svg').first()).toHaveAttribute('data-piece-set', 'club');
    expect(await board.boundingBox()).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
    const url = page.url();
    await page.reload();
    await expect(board.locator('svg').first()).toHaveAttribute('data-piece-set', 'club');
    await context.setOffline(true);
    await trigger.click();
    await dialog.getByRole('button', { name: 'Restaurar padrão' }).click();
    await dialog.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await context.setOffline(false);
    const second = await context.newPage();
    await second.goto(url);
    await second.getByRole('button', { name: 'Personalização' }).click();
    await second.getByRole('button', { name: 'Oceano', exact: true }).click();
    await second.getByRole('button', { name: 'Madeira', exact: true }).click();
    await second.getByRole('button', { name: 'Clube', exact: true }).click();
    await second.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
    await expect(page.locator('html')).toHaveAttribute('data-board', 'wood');
    await expect(board.locator('svg').first()).toHaveAttribute('data-piece-set', 'club');
    expect(external).toEqual([]);
    const snapshot = `personalizacao-partida-${viewport.width}.png`;
    if (
      existsSync(join('e2e', '__screenshots__', process.platform, snapshot)) ||
      test.info().config.updateSnapshots !== 'missing'
    ) {
      await expect(page).toHaveScreenshot(snapshot);
    }
  });
}

test('previews cobrem todas as combinações e conservam contraste de texto AA', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Personalização' }).click();
  const dialog = page.getByRole('dialog', { name: 'Personalização' });
  const preview = dialog.getByRole('region', { name: 'Prévia combinada' });
  for (const theme of ['Grafite', 'Oceano', 'Ameixa']) {
    await dialog.getByRole('button', { name: theme, exact: true }).click();
    const minimum = await preview.evaluate((element) => {
      const luminance = (rgb: string) => {
        const values = rgb
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map((value) => Number(value) / 255)
          .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
        return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
      };
      const ratio = (a: string, b: string) => {
        const x = luminance(a),
          y = luminance(b);
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const probe = document.createElement('span');
      element.append(probe);
      const color = (token: string) => {
        probe.style.color = `var(${token})`;
        return getComputedStyle(probe).color;
      };
      const result = Math.min(
        ...[
          ['--ink', '--paper'],
          ['--ink-soft', '--paper'],
          ['--ink-soft', '--paper-2'],
          ['--ink', '--field-bg'],
          ['--on-accent', '--accent'],
          ['--danger', '--danger-bg'],
        ].map(([fg, bg]) => ratio(color(fg), color(bg))),
      );
      probe.remove();
      return result;
    });
    expect(minimum).toBeGreaterThanOrEqual(4.5);
    for (const board of ['Ardósia', 'Madeira', 'Floresta', 'Areia']) {
      await dialog.getByRole('button', { name: board, exact: true }).click();
      for (const pieces of ['Original', 'Geométrico', 'Clube']) {
        await dialog.getByRole('button', { name: pieces, exact: true }).click();
        expect(await preview.locator('svg[data-piece-set]').count()).toBe(30);
      }
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(dialog.getByRole('button', { name: 'Aplicar' })).toHaveCSS(
    'transition-duration',
    '1e-05s',
  );
});

test('falha de persistência mantém modal e seleção anterior', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Quota', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Personalização' }).click();
  await page.getByRole('button', { name: 'Oceano', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível salvar');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBeNull();
});

test('menu autenticado navega por itens e devolve foco à conta ao fechar', async ({ page }) => {
  await page.goto('/e2e/fixtures/access-admin.html');
  const account = page.getByRole('button', { name: 'Conta de Admin' });
  await account.focus();
  await page.keyboard.press('ArrowDown');
  const item = page.getByRole('menuitem', { name: 'Personalização' });
  await expect(item).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(item).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Personalização' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();
});

test('personalização mantém relógio correndo e preserva posição', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-10-16T12:00:00Z') });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Controle de tempo').selectOption('1+0');
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await page.getByRole('button', { name: 'Personalização' }).click();
  await page.clock.fastForward(61000);
  await page.getByRole('button', { name: 'Clube', exact: true }).click();
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Tempo esgotado',
  );
  await expect(page.getByRole('button', { name: 'e2 peão branco', exact: true })).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await expect(page.locator('[data-ply]')).toHaveCount(0);
});
