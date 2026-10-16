import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from 'chess.js';
import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`prioriza tabuleiro sem rolagem em ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => {
      Math.random = () => 0.8;
    });
    await page.goto('/local');
    await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
    await page.getByRole('button', { name: 'Começar jogo local' }).click();
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    await expect(board).toBeVisible();
    const bounds = (await board.boundingBox())!;
    expect(bounds.width).toBeGreaterThan(viewport.height * 0.74);
    expect(bounds.height).toBeCloseTo(bounds.width, 0);
    expect(bounds.y + bounds.height).toBeLessThan(viewport.height - 32);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
    await expect(page.getByRole('button', { name: 'Desistir', exact: true })).toBeInViewport();
    await expect(
      page.getByRole('button', { name: 'Oferecer empate', exact: true }),
    ).toBeInViewport();
    await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
    await page.getByRole('button', { name: 'e4 vazia destino legal', exact: true }).click();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    const evaluation = page.getByRole('meter', { name: 'Vantagem das brancas' });
    await expect(evaluation).toHaveAttribute('aria-busy', 'false');
    await expect(evaluation).toBeInViewport();
    const visibleDepth = page.getByText(/^Prof\. \d+$/);
    await expect(visibleDepth).toBeInViewport();
    expect((await visibleDepth.boundingBox())!.y).toBeGreaterThan(bounds.y + bounds.height);
    const barBounds = (await evaluation.boundingBox())!;
    expect(barBounds.height).toBeCloseTo(bounds.height, 0);
    expect(barBounds.x + barBounds.width).toBeLessThan(bounds.x);
    await page.screenshot({ path: `/private/tmp/ai-chess-dark-${viewport.width}.png` });
    const snapshot = `partida-escura-${viewport.width}.png`;
    if (
      existsSync(join('e2e', '__screenshots__', process.platform, snapshot)) ||
      test.info().config.updateSnapshots !== 'missing'
    ) {
      await expect(page).toHaveScreenshot(snapshot);
    }
    await page.getByRole('button', { name: 'Desistir', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Desistir da partida?' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Desistir', exact: true })).toBeFocused();
  });
}

test('mantém foco nas bordas e status junto ao tabuleiro', async ({ page }) => {
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  const corner = page.getByRole('button', { name: 'a8 torre preto', exact: true });
  await corner.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(corner).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(corner).toBeFocused();
  await expect(page.getByText('Teclado e modo local', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toBeInViewport();
  await expect(page.getByRole('status', { name: 'Salvamento' })).toContainText('Salvo');
  await expect(
    page.locator('aside').getByRole('status', { name: 'Estado da partida' }),
  ).toHaveCount(0);
});

test('histórico longo tem rolagem própria e mantém o último lance visível', async ({ page }) => {
  const chess = new Chess();
  const moves = [];
  const at = '2026-10-16T12:00:00.000Z';
  for (let index = 0; index < 80; index++) {
    const candidates = chess.moves({ verbose: true });
    for (let step = 0; step < candidates.length; step++) {
      const candidate = candidates[(index * 7 + step) % candidates.length];
      const move = chess.move(candidate);
      if (chess.isGameOver()) {
        chess.undo();
        continue;
      }
      moves.push({
        from: move.from,
        to: move.to,
        san: move.san,
        ...(move.promotion ? { promotion: move.promotion } : {}),
        source: move.color === 'w' ? 'human' : 'random',
        at,
      });
      break;
    }
  }
  expect(moves).toHaveLength(80);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/local');
  await page.evaluate(
    ({ moves, at }) => {
      localStorage.setItem(
        'ai-chess:local:v1',
        JSON.stringify({
          version: 1,
          games: [
            {
              id: 'historico',
              human: 'w',
              moves,
              revision: 80,
              createdAt: at,
              updatedAt: at,
              lastMoveAt: at,
              outcome: { winner: 'b', reason: 'Desistência' },
              drawOffer: null,
              computerOfferedAt: null,
              message: 'Partida encerrada por desistência.',
            },
          ],
        }),
      );
    },
    { moves, at },
  );
  await page.goto('/local/historico');
  await expect(page.locator('[data-ply]')).toHaveCount(80);
  await expect(page.locator('[data-ply="79"]')).toBeInViewport();
  const history = page.getByRole('region', { name: 'Lista de movimentos' });
  expect(await history.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
    true,
  );
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(720);
  await history.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('[data-ply="0"]')).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Desistir', exact: true })).toBeDisabled();
});

test('biblioteca local usa linhas compactas e criação em modal no tema', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/local');
  await expect(page.getByRole('heading', { name: 'Partidas locais' })).toBeVisible();
  await expect(page.getByLabel('Dificuldade')).toHaveCount(0);
  const trigger = page.getByRole('button', { name: 'Nova partida', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Nova partida local' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Dificuldade').click();
  await expect(dialog.getByRole('option', { name: 'Difícil', exact: true })).toBeVisible();
  await expect
    .poll(() =>
      dialog
        .getByLabel('Dificuldade')
        .evaluate((element) => getComputedStyle(element, '::picker(select)').opacity),
    )
    .toBe('1');
  await page.screenshot({ path: '/private/tmp/ai-chess-local-modal.png' });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('button', { name: 'Começar jogo local' }).click();
  await page.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
  const row = page.getByRole('link', { name: /Partida de/ });
  await expect(row).toContainText('Você de brancas · Médio · 0 lances');
  await expect(row).toContainText('Em andamento');
  await expect(page.getByRole('button', { name: /Excluir partida/ })).toBeVisible();
  await page.screenshot({ path: '/private/tmp/ai-chess-local-library.png' });
});
