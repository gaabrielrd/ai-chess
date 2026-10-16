import { expect, test } from '@playwright/test';

for (const mode of ['local', 'Gemini'] as const) {
  test(`worker avalia e aprofunda no Vite de desenvolvimento em ${mode}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.addInitScript(() => {
      const NativeWorker = window.Worker;
      window.Worker = class extends NativeWorker {
        constructor(url: string | URL, options?: WorkerOptions) {
          super(url, options);
          this.addEventListener('error', (event) => console.error(`Worker: ${event.message}`));
        }
      };
    });
    if (mode === 'local') {
      await page.addInitScript(() => {
        Math.random = () => 0.8;
      });
      await page.goto('/local');
      await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
      await page.getByRole('button', { name: 'Começar jogo local' }).click();
    } else {
      // The real evaluation worker is shared; only authentication/game transport is injected.
      await page.goto('/e2e/fixtures/game.html?scenario=thinking');
    }
    const meter = page.getByRole('meter', { name: 'Vantagem das brancas' });
    await expect
      .poll(async () => Number(await meter.getAttribute('data-depth')), { timeout: 15000 })
      .toBeGreaterThanOrEqual(3);
    await expect(meter).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByText(/^Prof\. \d+$/)).toBeVisible();
    await expect(meter).toHaveAttribute('data-deepening', 'true');
    expect(await meter.getAttribute('aria-valuetext')).not.toContain('indisponível');
    const workers = page.workers();
    expect(workers).toHaveLength(1);
    const resources = await workers[0].evaluate(() =>
      performance.getEntriesByType('resource').map((entry) => entry.name),
    );
    expect(
      resources.some(
        (url) =>
          url.includes('/@vite/client') || url.includes('/components/') || url.includes('.css'),
      ),
    ).toBe(false);
    if (mode === 'local') {
      await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
      await page.getByRole('button', { name: /e4 vazia destino legal/ }).click();
      await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    } else {
      await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
    }
    await expect
      .poll(async () => Number(await meter.getAttribute('data-depth')), { timeout: 15000 })
      .toBeGreaterThanOrEqual(3);
    expect(errors).toEqual([]);
  });
}
