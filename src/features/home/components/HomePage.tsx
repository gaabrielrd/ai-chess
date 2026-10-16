import { Link } from 'react-router';
import { Alert, Card, PageHeader } from '@vitru/styleguide';

export function HomePage() {
  return (
    <>
      <PageHeader
        title="AI Chess"
        description="Xadrez clássico no computador, em português e sem relógio."
      />
      <Card title="Jogue localmente">
        <p>
          Escolha sua cor e enfrente um computador que sorteia movimentos legais. Seus jogos ficam
          neste navegador.
        </p>
        <Link to="/local">Jogar localmente</Link>
      </Card>
      <Alert title="Acesso conectado em validação">
        O acesso Google está preparado. Jogos contra modelos dependem da validação da integração.
        Você já pode jogar no modo local.
      </Alert>
      <Link to="/firebase">Acessar jogos Firebase</Link>
    </>
  );
}
