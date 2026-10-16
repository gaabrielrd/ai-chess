import { expect, test } from '@playwright/test';

test('avalia níveis adicionais na mesma posição, suspende e retoma sem gravar movimentos', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const now = new Date().toISOString();
    localStorage.setItem(
      'ai-chess:local:v1',
      JSON.stringify({
        version: 3,
        games: [
          {
            id: 'progressive',
            human: 'w',
            difficulty: 'easy',
            revision: 0,
            createdAt: now,
            updatedAt: now,
            lastMoveAt: now,
            moves: [],
            initialFen: '8/8/8/8/8/4k3/7P/4K3 w - - 0 1',
            outcome: null,
            drawOffer: null,
            computerOfferedAt: null,
            message: 'Posição de teste',
            clock: null,
          },
        ],
      }),
    );
  });
  await page.goto('/local/progressive');
  const meter = page.getByRole('meter', { name: 'Vantagem das brancas' });
  await expect
    .poll(async () => Number(await meter.getAttribute('data-depth')))
    .toBeGreaterThanOrEqual(3);
  const original = await meter.elementHandle();
  const before = await page.evaluate(() => localStorage.getItem('ai-chess:local:v1'));
  const depth = Number(await meter.getAttribute('data-depth'));
  await expect
    .poll(async () => Number(await meter.getAttribute('data-depth')), { timeout: 15000 })
    .toBeGreaterThan(depth);
  await expect(meter).toHaveAttribute('aria-busy', 'false');
  await expect(meter).toHaveAttribute('data-deepening', 'true');
  expect(await meter.getAttribute('aria-valuetext')).toContain('profundidade');
  await expect(page.getByText(/^Prof\. \d+$/)).toBeVisible();
  expect(await meter.evaluate((element, previous) => element === previous, original)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('ai-chess:local:v1'))).toBe(before);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const paused = await meter.getAttribute('data-depth');
  await expect(page.getByText(`Prof. ${paused}`)).toBeVisible();
  // Allow a worker checkpoint to run: no further complete levels are published while hidden.
  await page.waitForTimeout(300);
  expect(await meter.getAttribute('data-depth')).toBe(paused);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect
    .poll(async () => Number(await meter.getAttribute('data-depth')), { timeout: 15000 })
    .toBeGreaterThan(Number(paused));
  await page.getByRole('button', { name: 'Desistir', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(meter).toHaveAttribute('data-deepening', 'false');
  await expect(meter).toHaveAttribute('aria-valuetext', /Desistência/);
  await expect(page.getByText(/^Prof\./)).toHaveCount(0);
  const result = await meter.getAttribute('aria-valuetext');
  await page.waitForTimeout(200);
  expect(await meter.getAttribute('aria-valuetext')).toBe(result);
});

test('partida Gemini usa worker local e troca de posição reinicia aprofundamento', async ({
  page,
}) => {
  const workers: string[] = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/e2e/fixtures/game.html?scenario=thinking');
  const meter = page.getByRole('meter', { name: 'Vantagem das brancas' });
  await expect
    .poll(async () => Number(await meter.getAttribute('data-depth')), { timeout: 15000 })
    .toBeGreaterThanOrEqual(3);
  const before = workers.length;
  await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
  await expect.poll(() => workers.length).toBeGreaterThan(before);
  await expect(meter).toHaveAttribute('aria-busy', 'false');
  expect(workers.every((url) => new URL(url).hostname === '127.0.0.1')).toBe(true);
});
