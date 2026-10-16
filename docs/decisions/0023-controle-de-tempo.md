# ADR 0023 — Controle de tempo opcional

- **Data:** 2026-10-16
- **Status:** Aceita

## Contexto

O usuário autorizou o plano docs/tasks/controle-de-tempo.md, ampliando o escopo que
antes excluía relógios. O controle deve funcionar nas partidas locais e Gemini,
sem pausa, com derrota por tempo inclusive para o computador.

## Decisão

Oferecer presets fixos de Bullet, Blitz, Rapid e Clássico com incremento Fischer,
e Sem controle de tempo como padrão em cada nova criação. A configuração fica
imutável. O relógio das brancas inicia na confirmação da criação e apenas o lado
ativo consome tempo. Incremento só é aplicado uma vez após lance legal confirmado.

Persistir preset, saldos, lado ativo e instante inicial do turno; calcular por
diferença de instantes, sem acumular ticks de UI. Promoção, ofertas de empate,
diálogos, erros, geração da IA e saída da página não suspendem o prazo. Ofertas e
respostas sem movimento preservam o lado ativo. Resultados congelam os relógios.

Ao atingir zero, o lado ativo perde. Essa decisão expressa do produto não aplica a
exceção de empate por impossibilidade de mate da
[FIDE 6.9](https://handbook.fide.com/chapter/E012023). Encerramentos legais já
confirmados antes do prazo permanecem definitivos.

No modo local, conferir prazo e revisão sob Web Lock. Migrar catálogo local para
versão 3, mantendo a chave anterior e convertendo jogos antigos para clock null.
Não gravar migração na leitura nem destruir dados incompatíveis.

No Firebase, saldos e instantes vêm exclusivamente do servidor; rejeitar payloads
com relógio arbitrário. Conferir expiração em cada ação e após geração, dentro da
transação, mantendo autorização e propriedade. O comando reconcile registra
expiração sem depender do turno ou iniciar IA. A resposta tardia é descartada.
Não adicionar scheduler: o prazo é definitivo, e a próxima reconciliação/ação
materializa o resultado se a página estiver fechada. Exclusão permanece possível.

Frontend e backend mantêm módulos próprios sem dependências adicionais, com teste
de contrato para impedir divergência de presets e transições.

## Consequências

- Não há pausa, tempo personalizado, correspondência, delay ou controles por etapas.
- Partidas legadas continuam sem relógio; o controle não muda em partidas existentes.
- O modo local depende do relógio/armazenamento do dispositivo. A exibição remota
  pode divergir com horário local incorreto, mas não altera a decisão do servidor.
- Não há execução contínua do motor/IA com o site fechado nem promessa de gravação
  remota no milissegundo do prazo sem cliente conectado.
- Publicação é separada e restrita à função aiChessGame do codebase ai-chess; esta
  entrega não modifica regras, índices ou configuração Firebase.
