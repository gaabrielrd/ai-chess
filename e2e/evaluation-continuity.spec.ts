import { expect, test } from '@playwright/test';

type ContinuityState = { removed: boolean; dimmed: boolean; animated: boolean };
type MeterWithState = HTMLElement & { continuity: ContinuityState };

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`avaliação permanece visível entre lances com movimento ${reducedMotion}`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => {
      Math.random = () => 0.8;
      const now = new Date().toISOString();
      localStorage.setItem(
        'ai-chess:local:v1',
        JSON.stringify({
          version: 2,
          games: [
            {
              id: 'continuous-evaluation',
              human: 'w',
              difficulty: 'easy',
              revision: 0,
              createdAt: now,
              updatedAt: now,
              lastMoveAt: now,
              moves: [],
              initialFen: 'r5k1/8/8/8/8/8/8/3Q2K1 w - - 0 1',
              outcome: null,
              drawOffer: null,
              computerOfferedAt: null,
              message: 'Posição de teste',
            },
          ],
        }),
      );
    });
    await page.goto('/local/continuous-evaluation');
    const meter = page.getByRole('meter', { name: 'Vantagem das brancas' });
    await expect(meter).toHaveAttribute('aria-busy', 'false');
    const original = await meter.elementHandle();
    await meter.evaluate((element) => {
      const state: ContinuityState = { removed: false, dimmed: false, animated: false };
      Object.assign(element, { continuity: state });
      const observer = new MutationObserver(() => {
        if (!element.isConnected) state.removed = true;
        if (getComputedStyle(element).opacity !== '1') state.dimmed = true;
      });
      observer.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['style', 'class', 'aria-busy'],
      });
      element.firstElementChild!.addEventListener('transitionrun', (event) => {
        if ((event as TransitionEvent).propertyName === 'height') state.animated = true;
      });
    });
    await page.getByRole('button', { name: /^d1 / }).click();
    await page.getByRole('button', { name: /^a4 .*destino legal/ }).click();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await expect(meter).toHaveAttribute('aria-busy', 'false');
    expect(await meter.evaluate((element, before) => element === before, original)).toBe(true);
    expect(await meter.evaluate((element) => (element as MeterWithState).continuity.removed)).toBe(
      false,
    );
    expect(await meter.evaluate((element) => (element as MeterWithState).continuity.dimmed)).toBe(
      false,
    );
    if (reducedMotion === 'reduce') {
      expect(
        await meter.evaluate(
          (element) => getComputedStyle(element.firstElementChild!).transitionProperty,
        ),
      ).toBe('none');
      expect(
        await meter.evaluate((element) => (element as MeterWithState).continuity.animated),
      ).toBe(false);
    } else {
      await expect
        .poll(() => meter.evaluate((element) => (element as MeterWithState).continuity.animated))
        .toBe(true);
    }
  });
}
