import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true });

async function noOverflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width + 1,
  );
}
async function createLocal(page: Page, human = 'w') {
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).tap();
  await page.getByLabel('Sua cor').selectOption(human);
  await page.getByLabel('Controle de tempo').selectOption('3+2');
  await page.getByRole('button', { name: 'Começar jogo local' }).tap();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
}

for (const viewport of [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
]) {
  test(`jornada por toque e geometria em ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const external: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url());
    });
    await page.goto('/');
    await noOverflow(page);
    await page.getByRole('main').getByRole('link', { name: 'Jogar localmente', exact: true }).tap();
    await createLocal(page);
    await noOverflow(page);
    const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
    const bounds = (await board.boundingBox())!;
    expect(Math.abs(bounds.width - bounds.height)).toBeLessThan(1);
    expect(bounds.width).toBeGreaterThanOrEqual(250);
    const meter = (await page.getByRole('meter').boundingBox())!;
    expect(Math.abs(meter.height - bounds.height)).toBeLessThan(1);
    expect(await board.locator('button').count()).toBe(64);
    const depth = (await page.getByText(/^Prof\. /).boundingBox())!;
    const ownClock = (await page.getByRole('timer').last().boundingBox())!;
    expect(depth.y + depth.height).toBeLessThanOrEqual(ownClock.y);
    const panel = (await page.getByRole('complementary').boundingBox())!;
    expect(panel.y).toBeGreaterThan(bounds.y + bounds.height);
    await page.locator('#square-e2').tap();
    await page.locator('#square-e4').tap();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    const url = page.url();
    await page.reload();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await page.setViewportSize({ width: viewport.height, height: viewport.width });
    await noOverflow(page);
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await page.setViewportSize(viewport);
    await page.getByRole('button', { name: 'Desistir', exact: true }).tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await noOverflow(page);
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).tap();
    await expect(dialog).not.toBeVisible();
    await page.getByRole('complementary').getByRole('link').tap();
    await noOverflow(page);
    await page.getByRole('link', { name: /Partida de/ }).tap();
    await expect(page).toHaveURL(url);
    await page.screenshot({ path: test.info().outputPath('mobile-partida.png'), fullPage: true });
    expect(external).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('personalização mantém ações visíveis, prévia, cancelamento e foco em viewport curto', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Personalização', exact: true });
  await trigger.tap();
  const dialog = page.getByRole('dialog', { name: 'Personalização' });
  await dialog.getByRole('button', { name: 'Oceano', exact: true }).tap();
  await dialog.getByRole('button', { name: 'Clube', exact: true }).tap();
  await dialog.getByRole('button', { name: 'Areia', exact: true }).tap();
  await noOverflow(page);
  await expect(dialog.getByRole('button', { name: 'Aplicar', exact: true })).toBeInViewport();
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).tap();
  await expect(trigger).toBeFocused();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await trigger.tap();
  await dialog.getByRole('button', { name: 'Oceano', exact: true }).tap();
  await dialog.getByRole('button', { name: 'Aplicar', exact: true }).tap();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ocean');
});

test('Gemini recebe toques, justificativa e pré-movimentos sem duplicação', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/e2e/fixtures/game.html?clock=1+0');
  await noOverflow(page);
  await page.getByRole('button', { name: /IA — justificativa/ }).tap();
  await expect(page.getByRole('tooltip')).toContainText('Contesta o centro');
  await page.locator('#square-g1').tap();
  await page.locator('#square-f3').tap();
  await expect(page.locator('aside [data-ply]')).toHaveCount(3);
  await page.locator('#square-d2').tap();
  await page.locator('#square-d4').tap();
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('1 na fila');
  await page.getByRole('button', { name: 'Limpar fila (Esc)' }).tap();
  await expect(page.locator('#square-d2')).toHaveAccessibleName('d2 peão branco');
  await expect(page.locator('aside [data-ply]')).toHaveCount(3);
});

test('pré-movimentos com pretas são consumidos um por turno por toque', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/e2e/fixtures/game.html?scenario=thinking');
  for (const square of ['b8', 'c6', 'c6', 'b4']) await page.locator(`#square-${square}`).tap();
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('2 na fila');
  await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('game:opponent', { detail: { from: 'e4', to: 'e5' } })),
  );
  await expect(page.locator('aside [data-ply]')).toHaveCount(4);
  await expect(page.locator('#square-b4')).toHaveAccessibleName('b4 cavalo preto');
});

test('promoção por toque exige escolha e cancelamento não salva lance', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/local');
  await page.evaluate(() => {
    const at = new Date().toISOString();
    localStorage.setItem(
      'ai-chess:local:v1',
      JSON.stringify({
        version: 1,
        games: [
          {
            id: 'mobile-promotion',
            human: 'w',
            revision: 0,
            moves: [],
            initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
            createdAt: at,
            updatedAt: at,
            lastMoveAt: at,
            outcome: null,
            drawOffer: null,
            computerOfferedAt: null,
            message: '',
          },
        ],
      }),
    );
  });
  await page.goto('/local/mobile-promotion');
  await page.locator('#square-a7').tap();
  await page.locator('#square-a8').tap();
  const dialog = page.getByRole('dialog', { name: 'Escolha a promoção' });
  await noOverflow(page);
  await dialog.getByRole('button', { name: 'Cancelar promoção' }).tap();
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await page.locator('#square-a7').tap();
  await page.locator('#square-a8').tap();
  await dialog.getByRole('button', { name: 'cavalo', exact: true }).tap();
  await expect(page.locator('#square-a8')).toHaveAccessibleName('a8 cavalo branco');
});

test('admin e conta continuam acessíveis por toque', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/e2e/fixtures/access-admin.html');
  await page.getByRole('button', { name: 'Conta de Admin' }).tap();
  await page.getByRole('menuitem', { name: 'Personalização' }).tap();
  await page.getByRole('button', { name: 'Fechar diálogo' }).tap();
  await page.getByRole('button', { name: 'Solicitar acesso', exact: true }).tap();
  await page.getByRole('button', { name: 'Ver administrador' }).tap();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Aprovar alice@example.com' }).tap();
  await page.getByRole('button', { name: 'Confirmar decisão' }).tap();
  await expect(page.getByRole('status')).toContainText('aprovado');
});

test('biblioteca Gemini mantém identificação, estado e acesso à partida em tela estreita', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/e2e/fixtures/access-admin.html?scenario=library');
  await expect(page.getByRole('heading', { name: 'Meus jogos' })).toBeVisible();
  const link = page.getByRole('link', { name: /Gemini 3.5/ });
  await expect(link).toContainText('12 lances');
  await expect(link).toContainText('Em andamento');
  await expect(link).toHaveAttribute('href', '/firebase/mobile-remote');
  await noOverflow(page);
});

test('rolagem nativa iniciada no tabuleiro não move peças', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 650 });
  await createLocal(page);
  const origin = (await page.locator('#square-e2').boundingBox())!;
  const x = origin.x + origin.width / 2;
  const y = origin.y + origin.height / 2;
  const session = await context.newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let distance = 20; distance <= 160; distance += 20)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: y - distance }],
    });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toHaveAttribute(
    'data-dragging',
    'false',
  );
  await session.detach();
});

test('diálogo acompanha redução da área visível e mantém ações alcançáveis', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).tap();
  await page.evaluate(() => {
    Object.defineProperties(window.visualViewport!, {
      height: { configurable: true, value: 350 },
      offsetTop: { configurable: true, value: 30 },
    });
    window.visualViewport!.dispatchEvent(new Event('resize'));
  });
  const dialog = page.getByRole('dialog');
  const bounds = (await dialog.boundingBox())!;
  expect(bounds.y).toBeGreaterThanOrEqual(30);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(380);
  await dialog.getByRole('button', { name: 'Começar jogo local' }).tap();
  await expect(dialog).not.toBeVisible();
});

test('arraste com mouse em janela estreita mantém peça sob o ponteiro', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await createLocal(page);
  const origin = (await page.locator('#square-e2').boundingBox())!;
  const target = (await page.locator('#square-e4').boundingBox())!;
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  await page.mouse.move(origin.x + origin.width / 2, origin.y + origin.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 5 });
  const floating = page
    .getByRole('group', { name: 'Tabuleiro de xadrez' })
    .locator('..')
    .locator(':scope > span[aria-hidden="true"]');
  const bounds = (await floating.boundingBox())!;
  expect(bounds.x + bounds.width / 2).toBeCloseTo(x, 0);
  expect(bounds.y + bounds.height / 2).toBeCloseTo(y, 0);
  await page.mouse.up();
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
});
