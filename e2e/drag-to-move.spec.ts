import { expect, test, type Page } from '@playwright/test';

async function center(page: Page, square: string) {
  const bounds = (await page.locator(`#square-${square}`).boundingBox())!;
  return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
}
async function drag(page: Page, from: string, to: string) {
  const origin = await center(page, from);
  const destination = await center(page, to);
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(destination.x, destination.y, { steps: 8 });
  await page.mouse.up();
}
async function local(page: Page, human = 'w') {
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Sua cor').selectOption(human);
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
}
async function seed(page: Page, fen: string) {
  await page.goto('/local');
  await page.evaluate((initialFen) => {
    const at = new Date().toISOString();
    localStorage.setItem(
      'ai-chess:local:v1',
      JSON.stringify({
        version: 1,
        games: [
          {
            id: 'drag',
            human: 'w',
            revision: 0,
            moves: [],
            initialFen,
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
  }, fen);
  await page.goto('/local/drag');
}

for (const human of ['w', 'b']) {
  test(`arrasta no modo local, orientação ${human}, e retoma sem duplicação`, async ({ page }) => {
    await local(page, human);
    const before = human === 'w' ? 0 : 1;
    await drag(page, human === 'w' ? 'e2' : 'e7', human === 'w' ? 'e4' : 'e5');
    await expect(page.locator('aside [data-ply]')).toHaveCount(before + 2);
    await page.reload();
    await expect(page.locator('aside [data-ply]')).toHaveCount(before + 2);
  });
}

test('cancela destino inválido, saída e Esc e continua aceitando cliques e teclado', async ({
  page,
}) => {
  await local(page);
  await drag(page, 'e2', 'e5');
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  const origin = await center(page, 'e2');
  for (const cancel of ['outside', 'escape']) {
    await page.mouse.move(origin.x, origin.y);
    await page.mouse.down();
    await page.mouse.move(origin.x, origin.y - 30, { steps: 3 });
    if (cancel === 'outside') await page.mouse.move(1, 1, { steps: 3 });
    else await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  }
  await page.locator('#square-e2').click();
  await page.locator('#square-e4').click();
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  await page.locator('#square-g1').focus();
  await page.keyboard.press('Enter');
  await page.locator('#square-f3').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('aside [data-ply]')).toHaveCount(4);
});

test('arrasta em Gemini pelo comando existente e enfileira durante a espera', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html');
  await drag(page, 'g1', 'f3');
  await expect(page.locator('#square-f3')).toHaveAccessibleName('f3 cavalo branco');
  await expect(page.locator('aside [data-ply]')).toHaveCount(3);
  await drag(page, 'd2', 'd4');
  await expect(page.locator('aside [data-ply]')).toHaveCount(3);
  await expect(page.locator('#square-d4')).toHaveAccessibleName('d4 peão branco pré-movimentos 1');
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('1 na fila');
});

test('arraste de promoção exige escolha e preserva foco do diálogo', async ({ page }) => {
  await seed(page, '4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  await drag(page, 'a7', 'a8');
  const dialog = page.getByRole('dialog', { name: 'Escolha a promoção' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('#square-a7')).toBeFocused();
  await drag(page, 'a7', 'a8');
  await dialog.getByRole('button', { name: 'cavalo', exact: true }).click();
  await expect(page.locator('#square-a8')).toHaveAccessibleName('a8 cavalo branco');
  await expect(page.locator('aside [data-ply]')).toHaveCount(1);
});

for (const [name, fen, from, to, san] of [
  ['captura', '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4', 'd5', 'exd5'],
  ['en passant', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5', 'd6', 'exd6'],
  ['roque', '4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1', 'g1', 'O-O'],
]) {
  test(`arrasta ${name} usando as regras existentes`, async ({ page }) => {
    await seed(page, fen);
    await drag(page, from, to);
    await expect(page.locator('aside [data-ply]').first()).toContainText(san);
  });
}

test('captura saída direta, restaura origem e preserva teclado após cancelamento', async ({
  page,
}) => {
  await local(page);
  const origin = await center(page, 'e2');
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.mouse.move(origin.x, origin.y - 50);
  await expect(page.locator('#square-e2 svg')).toBeVisible();
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await page.locator('#square-e2').focus();
  await page.keyboard.press('Enter');
  await page.locator('#square-e4').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
});

test('mostra peça flutuante e destinos sem mudar dimensões', async ({ page }) => {
  await local(page);
  const origin = await center(page, 'e2');
  const target = await center(page, 'e4');
  const board = page.getByRole('group', { name: 'Tabuleiro de xadrez' });
  const before = await board.boundingBox();
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(target.x + 10, target.y + 10, { steps: 5 });
  await expect(page.locator('#square-e2 svg')).toBeHidden();
  await expect(page.locator('#square-e4')).toHaveAccessibleName('e4 vazia destino legal');
  expect(await board.boundingBox()).toEqual(before);
  await page.screenshot({ path: '/private/tmp/ai-chess-drag-preview.png' });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.locator('#square-e2 svg')).toBeVisible();
});

test('arrasta pré-movimentos sucessivos em Gemini e executa um por turno', async ({ page }) => {
  await page.goto('/e2e/fixtures/game.html?scenario=thinking');
  await drag(page, 'b8', 'c6');
  await drag(page, 'c6', 'b4');
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('2 na fila');
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event('game:respond')));
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('1 na fila');
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent('game:opponent', { detail: { from: 'e4', to: 'e5' } })),
  );
  await expect(page.locator('aside [data-ply]')).toHaveCount(4);
  await expect(page.locator('#square-b4')).toHaveAccessibleName('b4 cavalo preto');
});

test('Esc durante arraste local limpa fila e gesto sem salvar intenções', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Sua cor').selectOption('b');
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await drag(page, 'b8', 'c6');
  await drag(page, 'c6', 'b4');
  await expect(page.getByRole('status', { name: 'Pré-movimentos' })).toContainText('2 na fila');
  const origin = await center(page, 'b4');
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(origin.x + 15, origin.y - 15, { steps: 3 });
  await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toHaveAttribute(
    'data-dragging',
    'true',
  );
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toHaveAttribute(
    'data-dragging',
    'false',
  );
  await expect(page.locator('#square-b8')).toHaveAccessibleName('b8 cavalo preto');
  await expect(page.getByRole('button', { name: 'Limpar fila (Esc)' })).toHaveCount(0);
  await expect(page.locator('aside [data-ply]')).toHaveCount(0);
  await page.clock.runFor(500);
  await expect(page.locator('aside [data-ply]')).toHaveCount(1);
});
