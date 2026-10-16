import { expect, test } from '@playwright/test';

test('solicitante acompanha aprovação e painel respeita modalidade, foco e revogação', async ({
  page,
}) => {
  await page.goto('/e2e/fixtures/access-admin.html');
  await page.getByRole('button', { name: 'Solicitar acesso', exact: true }).click();
  await expect(page.getByText('Solicitação pendente')).toBeVisible();
  await page.getByRole('button', { name: 'Ver administrador' }).click();
  const approve = page.getByRole('button', { name: 'Aprovar alice@example.com', exact: true });
  await approve.click();
  const dialog = page.getByRole('dialog', { name: 'Aprovar solicitação' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Tab');
  await expect
    .poll(() => dialog.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(approve).toBeFocused();
  await page
    .getByRole('main')
    .screenshot({ path: test.info().outputPath('painel-solicitacoes.png') });
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Confirmar decisão' }).click();
  await expect(page.getByRole('status')).toContainText('aprovado');
  await page.getByLabel('Situação').selectOption('approved');
  await expect(page.getByRole('listitem')).toContainText('alice@example.com');
  await expect(
    page.getByRole('button', { name: 'Aprovar alice@example.com', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Ver solicitante' }).click();
  await expect(page.getByText('Solicitação aprovada')).toBeVisible();
  await page.getByRole('button', { name: 'Ver administrador' }).click();
  await page.getByLabel('Situação').selectOption('approved');
  await expect(page.getByRole('list')).toBeVisible();
  await page.getByRole('button', { name: 'Remover role' }).click();
  await expect(page.getByText('Acesso administrativo negado')).toBeVisible();
  await expect(page.getByRole('list')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Administração' })).toHaveCount(0);
});

test('rejeição mantém solicitante bloqueado e impede reenvio', async ({ page }) => {
  await page.goto('/e2e/fixtures/access-admin.html');
  await page.getByRole('button', { name: 'Solicitar acesso', exact: true }).click();
  await page.getByRole('button', { name: 'Ver administrador' }).click();
  await page.getByRole('button', { name: 'Rejeitar alice@example.com', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar decisão' }).click();
  await expect(page.getByRole('status')).toContainText('rejeitado');
  await page.getByRole('button', { name: 'Ver solicitante' }).click();
  await expect(page.getByText('Solicitação rejeitada')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Solicitar acesso', exact: true })).toHaveCount(0);
});

test('rota administrativa real solicita autenticação', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByRole('list', { name: 'Solicitações de acesso' })).toHaveCount(0);
  // Without public Firebase configuration the real route reports configuration failure.
  await expect(
    page.getByText(/Configure os campos públicos|Entre com uma conta administradora/),
  ).toBeVisible();
});
