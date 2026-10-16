# Pré-movimentos locais e Gemini

- **Data**: 2026-10-16
- **Branch**: `codex/pre-movimentos`
- **Plano de origem**: [pré-movimentos](../tasks/pre-movimentos.md), aprovado na conversa.

## Objetivo

Antecipar recapturas e sequências de peças durante a vez do adversário, inclusive
movimentos ainda ilegais, executando somente intenções legais no turno correto.

## Funcionalidades entregues

- **Fila sequencial** — vários movimentos, inclusive da mesma peça a partir do
  destino projetado. Um item corresponde a um turno humano.
- **Entrada antecipada** — geometria permite caminhos bloqueados, casas ocupadas,
  captura diagonal de peão ainda sem alvo e casas atacadas para o rei.
- **Projeção identificada** — peças e números mostram a sequência; painel apresenta
  coordenadas, quantidade e ação Limpar fila. Histórico, avaliação e capturas usam
  a posição real. Promoção antecipada exige escolha explícita.
- **Execução confirmada** — valida identidade e legalidade, reserva antes do envio
  e usa os comandos normais de movimento. Gemini aguarda confirmação do servidor;
  repetições de listener e HTTP pendente não duplicam a jogada.
- **Cancelamento** — Esc limpa seleção e fila em qualquer foco, inclusive em modal,
  preservando fechamento e retorno de foco. Não desfaz um comando já enviado.
  Ilegalidade, divergência, falha, captura da peça prevista ou término cancelam a
  sequência. Diálogo, oferta e aba oculta suspendem consumo.
- **Isolamento** — fila em memória por partida/conta; recarregar ou sair descarta
  intenções. Sem dependências, alteração de backend ou publicação remota.

## Critérios de aceite

- [x] Recapturar antecipando captura adversária de uma peça própria.
- [x] Enfileirar vários movimentos da mesma peça a partir de destinos projetados.
- [x] Aceitar movimento de rei atualmente ilegal e executar somente após ficar legal.
- [x] Executar um item por turno humano, respeitando ordem e confirmação.
- [x] Cancelar toda a fila se o próximo item não puder ser jogado.
- [x] Esc impedir envios ainda não iniciados, sem desfazer lance em andamento.
- [x] Impedir duplicação com cache, listener repetido e resposta HTTP pendente.
- [x] Preservar relógios e validações de prazo, acesso, propriedade e revisão.
- [x] Não persistir projeções nem usá-las em avaliação, capturas ou histórico.
- [x] Preservar teclado, foco, temas e geometria nas três resoluções.

## Arquivos alterados

| Arquivo                                                 | Mudança                                            |
| ------------------------------------------------------- | -------------------------------------------------- |
| `src/features/chess/model/premove.ts`                   | Projeção, identidade e geometria.                  |
| `src/features/chess/index.ts`                           | API pública da projeção.                           |
| `src/features/chess/components/ChessBoard.tsx`          | Planejamento, promoção e seleção.                  |
| `src/features/chess/components/ChessBoard.module.css`   | Números nos destinos com tokens.                   |
| `src/features/games/hooks/usePremoves.ts`               | Fila e coordenação compartilhada.                  |
| `src/features/games/hooks/useRemoteGame.ts`             | Expõe estado salvo separado da posição provisória. |
| `src/features/games/components/PremoveQueue.tsx`        | Sequência acessível e limpeza.                     |
| `src/features/games/components/PremoveQueue.module.css` | Região compacta no painel.                         |
| `src/features/games/components/LocalGamesPage.tsx`      | Integra fila e gravação local.                     |
| `src/features/games/components/RemoteGamePage.tsx`      | Integra fila e confirmação remota.                 |
| `src/features/chess/tests/premove.test.ts`              | Projeção e geometria.                              |
| `src/features/chess/tests/ChessBoard.test.tsx`          | Entrada e promoção antecipadas.                    |
| `src/features/games/tests/usePremoves.test.tsx`         | Sequência, interrupções e confirmação.             |
| `src/features/games/tests/LocalGamesPage.test.tsx`      | Persistência da jogada, sem gravar a fila.         |
| `src/features/games/tests/RemoteGamePage.test.tsx`      | Cache, listener e HTTP pendente.                   |
| `e2e/premoves.spec.ts`                                  | Chromium, teclado, modal e geometria.              |
| `e2e/fixtures/game.tsx`                                 | Transporte simulado com movimentos legais.         |
| `README.md`                                             | Orientação de uso e limitações.                    |
| `docs/prd.md`                                           | Ampliação aprovada.                                |
| `docs/architecture.md`                                  | Separação entre projeção e estado legal.           |
| `docs/styleguide.md`                                    | Fila, teclado e destaque numerado.                 |
| `docs/testing.md`                                       | Redes de teste da funcionalidade.                  |
| `docs/tasks/pre-movimentos.md`                          | Plano aprovado.                                    |
| `docs/decisions/0027-pre-movimentos-em-memoria.md`      | Decisão e consequências.                           |

## Testes

O domínio verifica identidade em en passant, roque e promoção, geometria sem
legalidade atual e ausência de mutação do histórico. Componentes verificam entrada
por clique/teclado e escolha antecipada de promoção. A coordenação cobre recaptura,
fuga do rei, ordem por turnos, confirmação, captura da peça prevista, Esc durante
envio, diálogos, visibilidade, ofertas, erros e divergências.

As páginas verificam gravação local e confirmação remota com cache e HTTP pendente.
O Chromium verifica a fila nas três resoluções, consumo por turno, Esc em modal
com retorno de foco e modo local sem chamadas externas. As capturas de 1280 × 720,
1366 × 768 e 1440 × 900 foram inspecionadas visualmente.

Saída real da suíte:

```text
 Test Files  40 passed (40)
      Tests  296 passed (296)

Statements   : 95.7% ( 2096/2190 )
Branches     : 93.78% ( 2114/2254 )
Functions    : 95.68% ( 577/603 )
Lines        : 96.77% ( 1891/1954 )

ℹ tests 62
ℹ pass 62
ℹ fail 0

ℹ tests 38
ℹ pass 38
ℹ fail 0

  59 passed (1.7m)
```

## Validações executadas

| Comando                                 | Resultado                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| `VITEST_MAX_WORKERS=2 npm run validate` | Verde; código de saída 0.                                                      |
| `npm run test:e2e`                      | 59 testes aprovados, incluindo Chromium de produção e Vite de desenvolvimento. |
| `git diff --check`                      | Sem erros.                                                                     |

Node 24.18.0 e npm 10.6.0. O limite de dois workers evita contenção no computador,
sem alterar limites de cobertura, comportamento ou timeouts dos testes. Servidores
locais do Playwright e smoke executaram com permissão para abrir portas loopback.

Trechos reais dos portões:

```text
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
✓ built in 403ms
Smoke test do bundle OK.
```

O build mantém o aviso de chunks maiores que 500 kB e as ferramentas mantêm avisos
de configuração Vite/PostCSS; nenhum desses avisos impediu os portões.

## Fora do escopo

Variantes condicionais, edição individual da fila, persistência entre sessões,
novos gestos de arrastar, alteração de regras Firebase e publicação remota.

## Limitações e pendências conhecidas

- A geometria não garante legalidade futura; previsão inválida cancela a sequência.
- Envio em andamento não é reversível por Esc; segue reconciliação normal.
- Os relógios não recebem compensação por latência.
- Gemini usa transporte simulado nos testes; não houve chamada a modelo real.
- CI remoto depende de publicação e Pull Request; não foi executado nesta entrega local.

## Como verificar manualmente

1. Abra uma partida local ou Gemini durante o turno adversário.
2. Selecione uma peça e um destino; selecione-a novamente no destino projetado
   para acrescentar outro movimento. Confira números e fila no painel.
3. Aguarde a jogada adversária. Somente o primeiro item legal é executado;
   o seguinte aguarda outro turno. Se for ilegal, a fila é cancelada com motivo.
4. Enfileire novamente, abra um diálogo e pressione Esc. O diálogo fecha,
   o foco retorna e a fila desaparece sem gravar as intenções.
5. Recarregue a página: apenas movimentos confirmados permanecem.

## Integração com drag to move — 2026-10-16

Solicitação: enviar para master conciliando com o arraste já entregue em a4ecbf2
(documentação em 42b7e9a). A integração preserva os dois históricos e o commit
original de pré-movimentos a52111d.

### Comportamento conciliado

- Clique, teclado e arraste passam por attemptMove. Na vez humana, exige movimento
  legal; durante planejamento, enfileira pela geometria da peça projetada.
- Permite arrastar novamente a mesma peça a partir do destino futuro e antecipar
  recaptura sobre peça própria, com identidade preservada.
- A peça flutuante usa a projeção. A chave do gesto inclui a fila, cancelando
  arraste antigo ao limpar intenções. Esc limpa gesto e fila, inclusive no local.
- Promoção por arraste continua exigindo escolha explícita; no planejamento,
  adiciona a intenção em vez de enviar uma jogada imediata.
- Mantém limiar, captura do ponteiro, supressão do clique posterior, orientações,
  cancelamentos, persistência e confirmações remotas existentes.

### Arquivos da conciliação

ChessBoard.tsx e seu CSS Module conciliam interação e destaques. A fixture Gemini
preserva validação de movimentos legais e o evento de resposta adversária.
ChessBoard.drag.test.tsx acrescenta casos nas duas orientações, recaptura,
promoção e mudança de fila durante gesto. e2e/drag-to-move.spec.ts verifica fila
na espera, arrastes sucessivos com consumo por turno e Esc durante arraste local.
README, PRD, arquitetura, styleguide, testes, plano e ADR 0027 foram alinhados.
Não houve mudança de dependências, backend, regras Firebase ou deploy.

### Validação real da combinação

Node 24.18.0 e npm 10.6.0. Revisão final sem conflitos pendentes ou erros de diff.

| Comando                                             | Resultado            |
| --------------------------------------------------- | -------------------- |
| Recorte Vitest de tabuleiro/arraste e página remota | 62 testes aprovados. |
| `VITEST_MAX_WORKERS=1 npm run validate`             | Verde, saída 0.      |
| `npm run test:e2e`                                  | 71 testes aprovados. |
| `git diff --cached --check`                         | Sem problemas.       |

```text
 Test Files  41 passed (41)
      Tests  327 passed (327)
Statements   : 95.81% ( 2173/2268 )
Branches     : 93.82% ( 2174/2317 )
Functions    : 95.79% ( 592/618 )
Lines        : 96.83% ( 1956/2020 )
ℹ tests 62
ℹ pass 62
ℹ fail 0
ℹ tests 38
ℹ pass 38
ℹ fail 0
✓ built in 395ms
Smoke test do bundle OK.
71 passed (1.5m)
```

### CI anterior da master

A [execução anterior à integração](https://github.com/gaabrielrd/ai-chess/actions/runs/38973913769)
no commit 024e27a já falhou por auditoria de dependências (quatro ocorrências high),
espera da avaliação em teste React e caminhos /private/tmp inexistentes no Linux
para capturas E2E. A conciliação não altera dependências nem o ambiente do CI.
Os resultados acima são da validação local completa; a execução remota após o
push deve ser consultada separadamente.
