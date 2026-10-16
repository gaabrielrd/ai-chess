import { expect, test } from '@playwright/test';

test('joga localmente, retoma e encerra sem acessar serviços externos', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (!new URL(request.url()).hostname.match(/^(127\.0\.0\.1|localhost)$/))
      external.push(request.url());
  });
  // Aleatoriedade estável: oponente não oferece empate e recusa propostas.
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Jogar localmente' }).click();
  await expect(page.getByText('Nenhum jogo local')).toBeVisible();
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
  await page.getByRole('button', { name: /e4 vazia destino legal/ }).click();
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  const evaluation = page.getByRole('meter', { name: 'Vantagem das brancas' });
  await expect(evaluation).toHaveAttribute('aria-busy', 'false');
  const score = await evaluation.getAttribute('aria-valuenow');
  await page.reload();
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
  await expect(evaluation).toHaveAttribute('aria-busy', 'false');
  await expect(evaluation).toHaveAttribute('aria-valuenow', score!);
  await page.getByRole('button', { name: 'Oferecer empate' }).click();
  await page.getByRole('button', { name: 'Enviar oferta' }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
  await expect(page.getByRole('button', { name: 'Oferecer empate' })).toBeEnabled();
  await page.getByRole('button', { name: 'Desistir', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Desistência',
  );
  await page.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
  await expect(page.getByRole('link', { name: /Partida de/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Excluir partida/ }).click();
  await page.getByRole('button', { name: 'Confirmar', exact: true }).click();
  await expect(page.getByText('Nenhum jogo local')).toBeVisible();
  expect(external).toEqual([]);
});

test('pretas aguardam o primeiro lance e tabuleiro funciona por teclado', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByLabel('Sua cor').selectOption('b');
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.locator('aside [data-ply]')).toHaveCount(1);
  await expect(page.getByRole('meter')).toHaveAttribute('data-white-at', 'top');
  await page.getByRole('button', { name: 'e7 peão preto', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(page.locator('aside [data-ply]')).toHaveCount(3);
  await page.goto('/rota-que-nao-existe');
  await expect(page.getByRole('heading', { name: /pagina nao encontrada/i })).toBeVisible();
});

test('sincroniza a posição entre abas sem duplicar resposta do computador', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Math.random = () => 0.8;
  });
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toBeVisible();
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.getByRole('status', { name: 'Estado da partida' })).toContainText('Sua vez');
  await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
  await page.getByRole('button', { name: 'e4 vazia destino legal', exact: true }).click();
  await expect(page.locator('aside [data-ply]')).toHaveCount(2);
  await expect(other.locator('aside [data-ply]')).toHaveCount(2);
  // As duas abas podem iniciar o turno do computador; somente uma revisão é aceita.
  await other.reload();
  await expect(other.locator('aside [data-ply]')).toHaveCount(2);
  await other.close();
});

test('escolhe promoção sem rede e preserva a escolha ao retomar', async ({ page, context }) => {
  await page.goto('/local');
  await page.evaluate(() => {
    const now = new Date().toISOString();
    localStorage.setItem(
      'ai-chess:local:v1',
      JSON.stringify({
        version: 1,
        games: [
          {
            id: 'promocao',
            human: 'w',
            revision: 0,
            moves: [],
            initialFen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1',
            createdAt: now,
            updatedAt: now,
            lastMoveAt: now,
            outcome: null,
            drawOffer: null,
            computerOfferedAt: null,
            message: 'Posição de teste de promoção',
          },
        ],
      }),
    );
  });
  await page.goto('/local/promocao');
  await context.setOffline(true);
  await page.getByRole('button', { name: 'a7 peão branco', exact: true }).click();
  await page.getByRole('button', { name: 'a8 vazia destino legal', exact: true }).click();
  await page.getByRole('button', { name: 'cavalo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'a8 cavalo branco', exact: true })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Material insuficiente',
  );
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole('button', { name: 'a8 cavalo branco', exact: true })).toBeVisible();
});

for (const [level, label] of [
  ['easy', 'Fácil'],
  ['medium', 'Médio'],
  ['hard', 'Difícil'],
]) {
  test(`motor ${label} joga offline e preserva dificuldade ao retomar`, async ({
    page,
    context,
  }) => {
    const external: string[] = [];
    page.on('request', (request) => {
      if (!['127.0.0.1', 'localhost'].includes(new URL(request.url()).hostname))
        external.push(request.url());
    });
    await page.addInitScript(() => {
      Math.random = () => 0.8;
    });
    await page.goto('/local');
    await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
    await page.getByLabel('Dificuldade').selectOption(level);
    await page.getByRole('button', { name: 'Começar jogo local' }).click();
    await expect(page.getByText(`Motor · ${label}`, { exact: true })).toBeVisible();
    await context.setOffline(true);
    await page.getByRole('button', { name: 'e2 peão branco', exact: true }).click();
    await page.getByRole('button', { name: 'e4 vazia destino legal', exact: true }).click();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await page.getByRole('link', { name: 'Voltar aos jogos locais' }).click();
    await page.getByRole('link', { name: new RegExp(`Partida de.*${label}`) }).click();
    await expect(page.getByText(`Motor · ${label}`, { exact: true })).toBeVisible();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    await context.setOffline(false);
    await page.reload();
    await expect(page.getByText(`Motor · ${label}`, { exact: true })).toBeVisible();
    await expect(page.locator('aside [data-ply]')).toHaveCount(2);
    expect(external).toEqual([]);
  });
}

test('oferta local recebida pode ser reaberta e exclusão pelo painel volta à biblioteca', async ({
  page,
}) => {
  await page.goto('/local');
  await page.getByRole('button', { name: 'Nova partida', exact: true }).click();
  await page.getByRole('button', { name: 'Começar jogo local' }).click();
  await expect(page.getByRole('group', { name: 'Tabuleiro de xadrez' })).toBeVisible();
  await page.evaluate(() => {
    const key = 'ai-chess:local:v1';
    const data = JSON.parse(localStorage.getItem(key)!) as { games: Record<string, unknown>[] };
    Object.assign(data.games[0], { human: 'b', drawOffer: 'computer', computerOfferedAt: 0 });
    localStorage.setItem(key, JSON.stringify(data));
  });
  await page.reload();
  const dialog = page.getByRole('dialog', { name: 'O computador propôs empate' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  const reopen = page.getByRole('button', { name: 'Ver oferta de empate' });
  await reopen.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(reopen).toBeFocused();
  await reopen.click();
  await dialog.getByRole('button', { name: 'Aceitar empate' }).click();
  await expect(page.getByRole('status', { name: 'Estado da partida' })).toContainText(
    'Empate acordado',
  );
  await page.getByRole('button', { name: 'Excluir', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Excluir partida local?' })
    .getByRole('button', { name: 'Confirmar' })
    .click();
  await expect(page.getByText('Nenhum jogo local')).toBeVisible();
});
