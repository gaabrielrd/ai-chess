import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, Input, Select } from '../index';

describe('controles locais', () => {
  it('associa campos a rótulos, mensagens e opções', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Input label="Título" error="Preencha o título" />
        <Select label="Cor" placeholder="Escolha" options={[{ value: 'b', label: 'Pretas' }]} />
      </>,
    );
    expect(screen.getByLabelText('Título')).toHaveAccessibleDescription('Preencha o título');
    expect(screen.getByLabelText('Título')).toHaveAttribute('aria-invalid', 'true');
    await user.selectOptions(screen.getByLabelText('Cor'), 'b');
    expect(screen.getByLabelText('Cor')).toHaveValue('b');
  });
  it('abre e fecha diálogo com nome acessível e restaura o foco', async () => {
    const close = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(
      <>
        <button>Abrir</button>
        <Dialog open={false} title="Confirmação" onClose={close}>
          Conteúdo
        </Dialog>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Abrir' });
    trigger.focus();
    rerender(
      <>
        <button>Abrir</button>
        <Dialog open title="Confirmação" onClose={close}>
          Conteúdo
        </Dialog>
      </>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Confirmação' });
    fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));
    expect(close).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Fechar diálogo' }));
    expect(close).toHaveBeenCalledTimes(2);
    rerender(
      <>
        <button>Abrir</button>
        <Dialog open={false} title="Confirmação" onClose={close}>
          Conteúdo
        </Dialog>
      </>,
    );
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
