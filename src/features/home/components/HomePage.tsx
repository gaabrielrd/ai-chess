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
      <Alert title="Integração Firebase ainda não conectada">
        Login Google e jogos contra modelos dependem da configuração e validação do projeto
        Firebase. O modo local não acessa esses serviços.
      </Alert>
    </>
  );
}
