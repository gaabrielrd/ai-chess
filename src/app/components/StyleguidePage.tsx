import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Dialog,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  Select,
} from '@/shared/ui';
import { CustomizationTrigger } from '@/features/customization';
import styles from './StyleguidePage.module.css';

export function StyleguidePage() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.page}>
      <PageHeader title="Styleguide" description="AI Chess · interface escura e compacta" />
      <section className={styles.intro}>
        <h3>Uma mesa de jogo. Menos distrações.</h3>
        <p>
          Grafite, vidro discreto e verde-água. O contraste organiza a informação; o tabuleiro fica
          em primeiro plano.
        </p>
      </section>
      <Card title="Personalização">
        <p>
          Três conjuntos de peças, três temas do site e quatro paletas do tabuleiro, com prévias
          antes de aplicar.
        </p>
        <CustomizationTrigger />
      </Card>
      <Card title="Cores e superfícies">
        <div className={styles.swatches}>
          {[
            'paper',
            'paper-2',
            'surface-raised',
            'accent',
            'danger',
            'board-light',
            'board-dark',
          ].map((token) => (
            <div key={token}>
              <span style={{ background: `var(--${token})` }} />
              <code>--{token}</code>
            </div>
          ))}
        </div>
      </Card>
      <div className={styles.columns}>
        <Card title="Ações">
          <div className={styles.stack}>
            <div className={styles.row}>
              <Button>Ação primária</Button>
              <Button variant="secondary">Secundária</Button>
              <Button variant="danger">Ação destrutiva</Button>
              <Button disabled>Indisponível</Button>
            </div>
            <Button variant="secondary" onClick={() => setOpen(true)}>
              Abrir diálogo
            </Button>
          </div>
        </Card>
        <Card title="Campos">
          <div className={styles.stack}>
            <Input label="Nome da partida" placeholder="Uma nova partida" />
            <Select
              label="Sua cor"
              options={[
                { value: 'w', label: 'Brancas' },
                { value: 'b', label: 'Pretas' },
              ]}
            />
            <Input
              label="E-mail"
              type="email"
              defaultValue="email"
              error="Informe um e-mail válido"
            />
          </div>
        </Card>
        <Card title="Mensagens">
          <div className={styles.stack}>
            <Alert title="Modo local">
              Motor local com três dificuldades. Dados salvos neste navegador.
            </Alert>
            <Alert variant="danger" title="Falha ao salvar">
              Sua posição foi preservada. Tente novamente.
            </Alert>
            <LoadingState label="Restaurando posição" />
          </div>
        </Card>
        <Card title="Estados">
          <div className={styles.stack}>
            <EmptyState
              title="Nenhuma partida"
              description="Comece uma partida para ver seus movimentos aqui."
            />
            <ErrorState
              description="Não foi possível carregar as partidas."
              action={<Button variant="secondary">Tentar novamente</Button>}
            />
          </div>
        </Card>
      </div>
      <Dialog
        open={open}
        title="Encerrar partida?"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => setOpen(false)}>
              Confirmar
            </Button>
          </>
        }
      >
        <p>
          Ações destrutivas pedem confirmação. Esc fecha o diálogo e o foco retorna ao controle de
          origem.
        </p>
        <Select
          label="Cor no diálogo"
          options={[
            { value: 'w', label: 'Brancas' },
            { value: 'b', label: 'Pretas' },
          ]}
        />
      </Dialog>
    </div>
  );
}
