import { expect, test } from '@playwright/test';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test(`relógios locais e Gemini preservam tabuleiro e controles em ${viewport.width} × ${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.clock.install({ time: new Date('2026-10-16T12:00:00Z') });
    await page.goto('/local');
    await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
    await expect(page.getByLabel('Controle de tempo')).toHaveValue('none');
    await page.getByLabel('Controle de tempo').selectOption('3+2');
    await page.getByRole('button', { name: 'Começar jogo local' }).click();
    const clocks = page.getByRole('timer');
    await expect(clocks).toHaveCount(2);
    for (const clock of await clocks.all()) await expect(clock).toBeInViewport();
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    const bounds = (await board.boundingBox())!;
    expect(bounds.width).toBeGreaterThan(viewport.height * 0.74);
    expect(bounds.height).toBeCloseTo(bounds.width, 0);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      viewport.height,
    );
    await expect(page.getByRole('button', { name: 'Desistir', exact: true })).toBeInViewport();
    await page.screenshot({ path: `/private/tmp/ai-chess-clock-${viewport.width}.png` });
    await page.goto('/e2e/fixtures/game.html?clock=1%2B0');
    await expect(page.getByRole('timer')).toHaveCount(2);
    for (const clock of await page.getByRole('timer').all()) await expect(clock).toBeInViewport();
    const remoteBoard = (await page
      .getByRole('group', { name: 'Tabuleiro de xadrez' })
      .boundingBox())!;
    expect(remoteBoard.width).toBe(bounds.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      viewport.width,
    );
    await expect(page.getByRole('status', { name: 'Estado da partida' })).toBeInViewport();
    await page.screenshot({ path: `/private/tmp/ai-chess-gemini-clock-${viewport.width}.png` });
    await page.clock.fastForward(61000);
    await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
      'Tempo esgotado',
    );
  });
}

test('sair, fechar aba e retomar não pausa; expiração bloqueia novos lances', async ({
  page,
  context,
}) => {
  await page.clock.install({ time: new Date('2026-10-16T12:00:00Z') });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Controle de tempo').selectOption('1+0');
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.getByRole('timer')).toHaveCount(2);
  const url = page.url();
  await page.clock.fastForward(30000);
  await page.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
  const stored = await page.evaluate(
    () =>
      (
        JSON.parse(localStorage.getItem('ai-chess:local:v1')!) as {
          games: { clock: { active: string } }[];
        }
      ).games[0],
  );
  expect(stored.clock.active).toBe('w');
  await page.close();
  const resumed = await context.newPage();
  await resumed.clock.install({ time: new Date('2026-10-16T12:02:00Z') });
  await resumed.goto(url);
  await expect(resumed.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Tempo esgotado',
  );
  await expect(resumed.getByRole('timer', { name: 'Tempo das brancas: 0:00' })).toBeVisible();
  await expect(
    resumed.getByRole('button', { name: 'e2 peão branco', exact: true }),
  ).toHaveAttribute('aria-disabled', 'true');
  await resumed.reload();
  await expect(resumed.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Tempo esgotado',
  );
  await resumed.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
  await resumed.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await expect(resumed.getByLabel('Controle de tempo')).toHaveValue('none');
});

test('confirmar desistência não pausa relógio e não substitui derrota por tempo', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-10-16T12:00:00Z') });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Controle de tempo').selectOption('1+0');
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await page.getByRole('button', { name: 'Desistir', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Desistir da partida?' });
  await expect(dialog).toBeVisible();
  await page.clock.fastForward(61000);
  await expect(dialog.getByRole('button', { name: 'Confirmar', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Tempo esgotado',
  );
});

test('duas abas expiram a mesma partida local com um único resultado persistido', async ({
  page,
  context,
}) => {
  const time = new Date('2026-10-16T12:00:00Z');
  await page.clock.install({ time });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Controle de tempo').selectOption('1+0');
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.getByRole('timer')).toHaveCount(2);
  const other = await context.newPage();
  await other.clock.install({ time });
  await other.goto(page.url());
  await expect(other.getByRole('timer')).toHaveCount(2);
  await Promise.all([page.clock.fastForward(61000), other.clock.fastForward(61000)]);
  for (const tab of [page, other]) {
    await expect(tab.getByRole('status', { name: 'Estado da partida' })).toContainText(
      'Tempo esgotado',
    );
    await expect(tab.locator('aside [data-ply]')).toHaveCount(0);
  }
  const revision = await page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('ai-chess:local:v1')!) as { games: { revision: number }[] })
        .games[0].revision,
  );
  expect(revision).toBe(1);
});
