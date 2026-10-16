import { expect, test } from '@playwright/test';

test('configura pelo modelo, cancela rascunho e mantém foco no modal', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html');
  const trigger = page.getByRole('button', { name: /^Configurar IA:/ });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Configurar IA' });
  await expect(dialog).toBeVisible();
  await page.screenshot({ path: '/private/tmp/ai-chess-configure-modal.png' });
  await dialog.getByLabel('Modelo da IA').selectOption('gemini-4-argon');
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(dialog.getByLabel('Modelo da IA')).toHaveValue('gemini-3.5-flash-lite');
  await dialog.getByLabel('Modelo da IA').selectOption('gemini-4-argon');
  await dialog.getByLabel('Raciocínio da IA').selectOption('high');
  await dialog.getByRole('button', { name: 'Aplicar na próxima chamada' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toHaveAccessibleName(/Gemini 4 Argon/);
  await expect(trigger).toBeFocused();
});

test('justificativa fica no lance com hover, foco, Escape e fora do recorte', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html');
  const move = page.getByRole('button', { name: /2: e5, IA — justificativa/ });
  await expect(page.getByRole('tooltip')).not.toBeVisible();
  await move.hover();
  const tooltip = page.getByRole('tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText('Contesta o centro');
  await expect(tooltip).toContainText('Gemini 3.5 Flash-Lite');
  const bounds = await tooltip.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await tooltip.hover();
  await expect(tooltip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tooltip).not.toBeVisible();
  await move.focus();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveCSS('opacity', '1');
  await page.screenshot({ path: '/private/tmp/ai-chess-move-tooltip.png' });
  await page.keyboard.press('Escape');
  await expect(move).toBeFocused();
  await expect(tooltip).not.toBeVisible();
  await expect(page.getByText('Teclado e conexão')).toHaveCount(0);
});

test('processamento SVG encerra com a resposta e respeita movimento reduzido', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html?scenario=thinking');
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Gemini pensando',
  );
  const orbit = page.locator('svg g').first();
  await expect(orbit).toHaveCSS('animation-name', /orbit/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(orbit).toHaveCSS('animation-name', 'none');
  await page.screenshot({ path: '/private/tmp/ai-chess-processing.png' });
  await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
  await expect(page.locator('svg g')).toHaveCount(0);
  await expect(page.getByRole('status', { name: 'Salvamento' })).toContainText('Salvo');
});

test('ofertas usam modal, fechar preserva oferta e responder encerra a partida', async ({
  page,
}) => {
  await page.goto('/e2e/fixtures/game.html?scenario=draw');
  const received = page.getByRole('dialog', { name: 'A IA propôs empate' });
  await expect(received).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(received).not.toBeVisible();
  await page.getByRole('button', { name: 'Ver oferta de empate' }).click();
  await received.getByRole('button', { name: 'Aceitar empate' }).click();
  await expect(received).not.toBeVisible();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Empate');
  await page.goto('/e2e/fixtures/game.html');
  await page.getByRole('button', { name: 'Oferecer empate' }).click();
  const offered = page.getByRole('dialog', { name: 'Oferecer empate?' });
  await offered.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
  await page.getByRole('button', { name: 'Oferecer empate' }).click();
  await offered.getByRole('button', { name: 'Enviar oferta' }).click();
  await expect(offered).not.toBeVisible();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Aguardando resposta à oferta',
  );
});

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`partida Gemini preserva tabuleiro e controles em ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('/e2e/fixtures/game.html');
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    await expect(board).toBeVisible();
    const bounds = (await board.boundingBox())!;
    expect(bounds.width).toBe(viewport.height - 180);
    expect(bounds.height).toBeCloseTo(bounds.width, 0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
    await expect(page.getByRole('button', { name: /^Configurar IA:/ })).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Oferecer empate' })).toBeInViewport();
    await expect(page.getByRole('status', { name: 'Estado da partida' })).toBeInViewport();
    await expect(page.getByRole('status', { name: 'Salvamento' })).toBeInViewport();
    await page.screenshot({ path: `/private/tmp/ai-chess-gemini-${viewport.width}.png` });
  });
}

test('capturas ficam ao lado dos nomes sem diminuir o tabuleiro', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html?scenario=captures');
  const yours = page.getByRole('list', { name: 'Peças capturadas por Você' });
  const theirs = page.getByRole('list', { name: 'Peças capturadas por Gemini' });
  await expect(yours.getByRole('listitem', { name: 'peão preto' })).toBeVisible();
  await expect(theirs.getByRole('listitem', { name: 'peão branco' })).toBeVisible();
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(yours).toBeInViewport();
    await expect(theirs).toBeInViewport();
    const board = (await page.getByRole('group', { name: 'Tabuleiro de xadrez' }).boundingBox())!;
    expect(board.width).toBe(viewport.height - 180);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
  }
  await page.screenshot({ path: '/private/tmp/ai-chess-captured-pieces.png' });
  await page.reload();
  await expect(
    page
      .getByRole('list', { name: 'Peças capturadas por Você' })
      .getByRole('listitem', { name: 'peão preto' }),
  ).toBeVisible();
});
