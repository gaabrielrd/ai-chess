import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`fila Gemini executa um lance por turno e preserva layout em ${viewport.width}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/e2e/fixtures/game.html?scenario=thinking');
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    const original = (await board.boundingBox())!;
    await page.getByRole('button', { name: 'b8 cavalo preto', exact: true }).click();
    await page
      .getByRole('button', { name: 'c6 vazia destino de pré-movimento', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'c6 cavalo preto pré-movimentos 1', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'b4 vazia destino de pré-movimento', exact: true })
      .click();
    const queue = page.getByRole('status', { name: 'Pré-movimentos', exact: true });
    await expect(queue).toContainText('2 na fila');
    await expect(page.locator('aside [data-ply]')).toHaveCount(0);
    expect((await board.boundingBox())!.width).toBe(original.width);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
    await expect(page.getByRole('button', { name: 'Desistir', exact: true })).toBeInViewport();
    await page.screenshot({ path: `/private/tmp/ai-chess-premoves-${viewport.width}.png` });
    await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await expect(queue).toContainText('1 na fila');
    await page.evaluate(() =>
      window.dispatchEvent(new CustomEvent('game:opponent', { detail: { from: 'e4', to: 'e5' } })),
    );
    await expect(page.locator('aside [data-ply]')).toHaveCount(4);
    await expect(page.getByRole('button', { name: 'b4 cavalo preto', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Limpar fila (Esc)' })).toHaveCount(0);
  });
}

test('Esc fora do tabuleiro e dentro do diálogo cancela toda a fila com retorno de foco', async ({
  page,
}) => {
  await page.goto('/e2e/fixtures/game.html?scenario=thinking');
  await page.getByRole('button', { name: 'e7 peão preto', exact: true }).click();
  await page
    .getByRole('button', { name: 'e5 vazia destino de pré-movimento', exact: true })
    .click();
  const trigger = page.getByRole('button', { name: /^Configurar IA:/ });
  await trigger.click();
  await expect(page.getByRole('dialog', { name: 'Configurar IA' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('dialog', { name: 'Configurar IA' })).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Limpar fila (Esc)' })).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
  await expect(page.locator('aside [data-ply]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'e7 peão preto', exact: true })).toBeVisible();
});

test('modo local enfileira por teclado, limpa por Esc e não salva projeções', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (!/^(127\.0\.0\.1|localhost)$/.test(new URL(request.url()).hostname))
      external.push(request.url());
  });
  await page.clock.install();
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Sua cor').selectOption('b');
  // Freeze the computer's 400ms scheduling window while selecting the queue.
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await page.getByRole('button', { name: 'b8 cavalo preto', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status', { name: 'Pré-movimentos', exact: true })).toContainText(
    '1 na fila',
  );
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Desistir', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Limpar fila (Esc)' })).toHaveCount(0);
  await page.clock.runFor(500);
  await expect(page.locator('aside [data-ply]')).toHaveCount(1);
  expect(external).toEqual([]);
});
