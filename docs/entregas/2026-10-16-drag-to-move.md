# Arrastar peças para mover

- **Data**: 2026-10-16
- **Branch**: `codex/drag-to-move`
- **Plano de origem**: plano aprovado na conversa

## Objetivo

Permitir jogar arrastando uma peça própria até uma casa legal, sem seleção
prévia por clique, nas partidas locais e Gemini no computador.

## Funcionalidades entregues

- Arraste com mouse/trackpad, peça acompanhando o ponteiro e destinos legais destacados.
- Cliques e teclado preservados; um limiar de 5 px distingue clique de arraste.
- Solturas inválidas, na origem ou fora do tabuleiro não jogam; Esc, perda de foco,
  aba oculta, cancelamento do ponteiro e mudanças de posição/orientação/bloqueio
  interrompem o gesto.
- Captura do ponteiro na casa de origem acompanha inclusive saídas diretas do tabuleiro.
- Promoção mantém escolha explícita no diálogo, Esc e retorno de foco.
- O mesmo fluxo de movimentos valida captura, en passant e roque e encaminha
  a intenção para o salvamento local ou o comando remoto existente.
- A peça flutuante respeita os três conjuntos personalizados e é decorativa para
  leitores de tela; a geometria do tabuleiro e os relógios permanecem preservados.

## Critérios de aceite

- [x] Arrastar sem clique prévio solicita exatamente um movimento legal.
- [x] Orientações branca e preta e três conjuntos de peças preservados.
- [x] Soltura inválida e cancelamento não alteram posição ou histórico.
- [x] Bloqueios e mudança de posição descartam o gesto antigo.
- [x] Promoção, captura, en passant e roque seguem o fluxo existente.
- [x] Cliques, teclado, foco e dimensões nas três resoluções continuam funcionando.
- [x] Testes e validação completa verdes; documentação atualizada e diff revisado.

## Arquivos alterados

| Arquivo                                               | Mudança                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------- |
| `src/features/chess/components/ChessBoard.tsx`        | Tentativa comum de movimento, ponteiro, ajuda e peça flutuante. |
| `src/features/chess/components/usePieceDrag.ts`       | Gesto, captura, limiar, destino e cancelamentos.                |
| `src/features/chess/components/ChessBoard.module.css` | Origem oculta, cursor e peça flutuante sem alterar layout.      |
| `src/features/chess/tests/ChessBoard.drag.test.tsx`   | Comportamentos do arraste e conjuntos de peças.                 |
| `src/features/games/tests/RemoteGamePage.test.tsx`    | Espera de avaliação até 3 s, preservando asserções.             |
| `src/test/setup.ts`                                   | Simulação mínima de captura de ponteiro no jsdom.               |
| `e2e/drag-to-move.spec.ts`                            | Dez cenários com mouse real no Chromium.                        |
| `e2e/fixtures/game.tsx`                               | Aplica comandos humanos legais no serviço Gemini simulado.      |
| `README.md`                                           | Instrução de uso do arraste e cancelamento.                     |
| `docs/prd.md`                                         | Requisito e escopo do arraste.                                  |
| `docs/architecture.md`                                | Interação transitória e fluxo de movimento preservado.          |
| `docs/styleguide.md`                                  | Estados visuais e acessibilidade.                               |
| `docs/testing.md`                                     | Cobertura e limite da espera de avaliação.                      |

## Testes

| Teste                      | Tipo                 | O que cobre                                                                                                                                            |
| -------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ChessBoard.drag.test.tsx` | Componente           | Lance único, limiar, inválidos, cancelamentos, atualização, bloqueios, pretas, promoção, captura, en passant, roque e conjuntos.                       |
| `ChessBoard.test.tsx`      | Componente existente | Regressão de cliques, teclado, bloqueios e promoção.                                                                                                   |
| `RemoteGamePage.test.tsx`  | Integração simulada  | Avaliação da posição com espera compatível com o orçamento do analisador.                                                                              |
| `e2e/drag-to-move.spec.ts` | Chromium             | Persistência/retomada, duas orientações, teclado após cancelamento, Gemini, promoção/foco, regras especiais, saída direta e geometria durante o gesto. |
| Suíte E2E completa         | Chromium             | Layout nas três resoluções, personalização, relógios, acessibilidade, fluxos existentes e worker em desenvolvimento.                                   |

Saída real do recorte de componentes:

```text
 Test Files  2 passed (2)
      Tests  30 passed (30)
```

Saída real da suíte final com cobertura (execução com um worker):

```text
 Test Files  39 passed (39)
      Tests  302 passed (302)
   Duration  100.60s (transform 904ms, setup 3.84s, import 6.49s, tests 62.34s, environment 20.01s)
All files          |   95.55 |     93.8 |   95.54 |   96.62 |
```

Os percentuais são instruções, ramos, funções e linhas. Os limites existentes
foram preservados. Setup: 62 testes, 62 aprovações; backend: 38 testes, 38 aprovações.

## Validações executadas

Node 24.18.0 e npm 10.6.0, sem dependências novas.

| Comando                                                  | Resultado                                         |
| -------------------------------------------------------- | ------------------------------------------------- |
| `VITEST_MAX_WORKERS=1 npm run validate`                  | Verde, saída 0.                                   |
| `npm run test:e2e`                                       | 64 testes aprovados.                              |
| `npm run test:e2e -- e2e/drag-to-move.spec.ts -g Gemini` | 1 teste aprovado após ajuste de tipos da fixture. |
| `git diff --check`                                       | Sem problemas.                                    |

Trechos reais da validação completa:

```text
Verificação arquitetural OK.
Validação da documentação OK.
Verificação do styleguide OK.
All matched files use Prettier code style!
ℹ tests 62
ℹ pass 62
ℹ tests 38
ℹ pass 38
✓ built in 429ms
Smoke test do bundle OK.
```

Trechos reais dos testes Chromium:

```text
64 passed (2.1m)
1 passed (4.7s)
```

A captura durante o arraste foi inspecionada: origem oculta, peça flutuante e
destinos visíveis, sem mudança de dimensões. Nenhuma referência visual foi alterada.
A revisão corrigiu a supressão de clique para preservar teclado imediatamente
após cancelamento e a captura inicial para evitar gestos pendentes fora do board.

## Fora do escopo

Suporte mobile, arraste nas prévias, pré-movimentos, dependências novas, mudanças
em backend/Firebase, publicação e chamadas a serviços reais.

## Limitações e pendências conhecidas

- Gemini é exercitado com serviço injetado; não comprova acesso real ao provedor.
- A execução inicial concorrente teve falhas em testes com prazo real. A execução
  final usou um worker. A espera de avaliação do teste passou de 1 s para 3 s,
  pois o analisador já pode consumir 1,2 s; nenhuma asserção ou limite do motor mudou.
- A fixture precisou validar casas de texto contra movimentos legais para
  satisfazer os tipos; o cenário Gemini foi repetido após a correção.
- Vite manteve avisos de PostCSS e chunk maior que 500 kB; não impedem o build.
- CI remoto não foi executado; nenhum PR, push ou deploy foi solicitado.

## Como verificar manualmente

1. Abra uma partida local com brancas e arraste e2 até e4 sem clicar antes.
2. Confira o histórico e recarregue para comprovar a persistência.
3. Na sua vez, tente destino inválido, fora do tabuleiro e Esc: nada deve jogar.
4. Repita com pretas e com outro conjunto de peças; confirme cliques e teclado.
5. Em uma posição de promoção, arraste o peão e escolha a peça no diálogo.
6. Na fixture Gemini do E2E, arraste g1 até f3 e confira o bloqueio durante espera.
