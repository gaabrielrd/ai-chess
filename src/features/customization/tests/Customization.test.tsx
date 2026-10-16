import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { CustomizationProvider, CustomizationTrigger } from '..';
import { ChessBoard, Piece, CapturedPieces, PieceAppearanceProvider } from '@/features/chess';
import { PREFERENCES_KEY, savePreferences } from '../services/preferencesRepository';
import { DEFAULT_PREFERENCES } from '../model/preferences';
import { AccessProvider, HeaderAccount } from '@/features/access';
import type { FirebaseAccess } from '@/features/access';
afterEach(() => {
  vi.restoreAllMocks();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.board;
});
function openUI() {
  const user = userEvent.setup();
  const view = render(
    <CustomizationProvider>
      <CustomizationTrigger />
      <div data-testid="live">
        <Piece type="k" color="w" />
      </div>
    </CustomizationProvider>,
  );
  return { user, ...view };
}
function dialog() {
  return within(screen.getByRole('dialog', { name: 'Personalização' }));
}
it('todas as opções têm prévias e a combinação permanece no rascunho até aplicar', async () => {
  const { user, unmount } = openUI();
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  expect(
    dialog().getByRole('group', { name: 'Peças' }).querySelectorAll('svg[data-piece-set]'),
  ).toHaveLength(36);
  expect(
    dialog().getByRole('group', { name: 'Cores do site' }).querySelectorAll('[data-theme]'),
  ).toHaveLength(3);
  expect(
    dialog().getByRole('group', { name: 'Cores do tabuleiro' }).querySelectorAll('[data-board]'),
  ).toHaveLength(4);
  await user.click(dialog().getByRole('button', { name: 'Clube' }));
  await user.click(dialog().getByRole('button', { name: 'Oceano' }));
  await user.click(dialog().getByRole('button', { name: 'Madeira' }));
  const preview = dialog().getByRole('region', { name: 'Prévia combinada' });
  expect(preview).toHaveAttribute('data-theme', 'ocean');
  expect(preview).toHaveAttribute('data-board', 'wood');
  expect(preview.querySelector('svg')).toHaveAttribute('data-piece-set', 'club');
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  expect(screen.getByTestId('live').querySelector('svg')).toHaveAttribute(
    'data-piece-set',
    'classic',
  );
  expect(localStorage.getItem(PREFERENCES_KEY)).toBeNull();
  await user.click(dialog().getByRole('button', { name: 'Aplicar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.documentElement).toHaveAttribute('data-theme', 'ocean');
  expect(document.documentElement).toHaveAttribute('data-board', 'wood');
  expect(screen.getByTestId('live').querySelector('svg')).toHaveAttribute('data-piece-set', 'club');
  unmount();
  openUI();
  expect(document.documentElement).toHaveAttribute('data-theme', 'ocean');
});
it('cancelar, fechar e Esc descartam o rascunho; restaurar só grava ao aplicar', async () => {
  savePreferences({ site: 'plum', board: 'forest', pieces: 'geometric' });
  const { user } = openUI();
  for (const close of ['Cancelar', 'Fechar diálogo', 'Escape']) {
    await user.click(screen.getByRole('button', { name: 'Personalização' }));
    await user.click(dialog().getByRole('button', { name: 'Restaurar padrão' }));
    expect(dialog().getByRole('button', { name: /Grafite/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    if (close === 'Escape')
      fireEvent(
        screen.getByRole('dialog'),
        new Event('cancel', { bubbles: true, cancelable: true }),
      );
    else await user.click(dialog().getByRole('button', { name: close }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'plum');
  }
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  await user.click(dialog().getByRole('button', { name: 'Restaurar padrão' }));
  await user.click(dialog().getByRole('button', { name: 'Aplicar' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
});
it('mantém o modal e o visual confirmado ao falhar, permitindo tentar novamente', async () => {
  const { user } = openUI();
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  await user.click(dialog().getByRole('button', { name: 'Ameixa' }));
  const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('quota');
  });
  await user.click(dialog().getByRole('button', { name: 'Aplicar' }));
  expect(dialog().getByRole('alert')).toHaveTextContent('Não foi possível salvar');
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  fail.mockRestore();
  await user.click(dialog().getByRole('button', { name: 'Aplicar' }));
  expect(document.documentElement).toHaveAttribute('data-theme', 'plum');
});
it('acompanha outra aba, mantém rascunho e rejeita dados externos inválidos', async () => {
  const { user } = openUI();
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  await user.click(dialog().getByRole('button', { name: 'Areia' }));
  act(() => {
    savePreferences({ site: 'ocean', board: 'wood', pieces: 'club' });
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_KEY, storageArea: localStorage }),
    );
  });
  expect(document.documentElement).toHaveAttribute('data-theme', 'ocean');
  expect(dialog().getByRole('button', { name: /Areia/ })).toHaveAttribute('aria-pressed', 'true');
  act(() => {
    localStorage.setItem(PREFERENCES_KEY, 'invalid');
    window.dispatchEvent(
      new StorageEvent('storage', { key: PREFERENCES_KEY, storageArea: localStorage }),
    );
  });
  expect(document.documentElement).toHaveAttribute('data-theme', 'ocean');
  expect(dialog().getByRole('alert')).toHaveTextContent(/dados salvos foram preservados/);
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }));
  act(() => {
    localStorage.removeItem(PREFERENCES_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
  });
  expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
});
it('mostra aviso recuperável para configuração inválida já no início', async () => {
  localStorage.setItem(PREFERENCES_KEY, '{}');
  const { user } = openUI();
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  expect(dialog().getByRole('alert')).toHaveTextContent(/visual padrão/);
  await user.click(dialog().getByRole('button', { name: 'Aplicar' }));
  expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY)!) as unknown).toEqual({
    version: 1,
    preferences: DEFAULT_PREFERENCES,
  });
});
it('oferece personalização sem ativar a conexão e integra o menu da conta por teclado', async () => {
  const user = userEvent.setup();
  const load = vi.fn();
  const view = render(
    <CustomizationProvider>
      <AccessProvider load={load}>
        <HeaderAccount />
      </AccessProvider>
    </CustomizationProvider>,
  );
  await user.click(screen.getByRole('button', { name: 'Personalização' }));
  expect(load).not.toHaveBeenCalled();
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }));
  view.unmount();
  const service: FirebaseAccess = {
    subscribe: (next) => {
      next({
        phase: 'denied',
        profile: { uid: 'one', email: 'one@example.com', name: 'Um', photoURL: null },
      });
      return () => {};
    },
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    watchGames: vi.fn(),
  };
  render(
    <CustomizationProvider>
      <AccessProvider enabled service={service}>
        <HeaderAccount />
      </AccessProvider>
    </CustomizationProvider>,
  );
  const trigger = await screen.findByRole('button', { name: 'Conta de Um' });
  trigger.focus();
  await user.keyboard('{ArrowDown}');
  const item = screen.getByRole('menuitem', { name: 'Personalização' });
  await vi.waitFor(() => expect(item).toHaveFocus());
  await user.keyboard('{End}');
  expect(screen.getByRole('menuitem', { name: 'Sair' })).toHaveFocus();
  await user.keyboard('{ArrowDown}');
  expect(item).toHaveFocus();
  await user.keyboard('{ArrowUp}');
  expect(screen.getByRole('menuitem', { name: 'Sair' })).toHaveFocus();
  await user.keyboard('{Home}{Enter}');
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  await user.click(dialog().getByRole('button', { name: 'Cancelar' }));
  expect(trigger).toHaveFocus();
});
it('usa o conjunto escolhido também em capturas e promoção sem alterar a jogada', async () => {
  const user = userEvent.setup();
  const onMove = vi.fn();
  render(
    <PieceAppearanceProvider value="geometric">
      <CapturedPieces pieces={['q']} by="w" player="Você" />
      <ChessBoard
        position={{ moves: [], initialFen: '7k/P7/8/8/8/8/8/7K w - - 0 1' }}
        human="w"
        disabled={false}
        onMove={onMove}
      />
    </PieceAppearanceProvider>,
  );
  expect(screen.getByRole('list').querySelector('svg')).toHaveAttribute(
    'data-piece-set',
    'geometric',
  );
  await user.click(screen.getByRole('button', { name: 'a7 peão branco' }));
  await user.click(screen.getByRole('button', { name: /a8 vazia destino legal/ }));
  const promotion = screen.getByRole('dialog', { name: 'Escolha a promoção' });
  expect(promotion.querySelectorAll('svg[data-piece-set="geometric"]')).toHaveLength(4);
  await user.click(within(promotion).getByRole('button', { name: 'dama' }));
  expect(onMove).toHaveBeenCalledWith({ from: 'a7', to: 'a8', promotion: 'q' });
});
